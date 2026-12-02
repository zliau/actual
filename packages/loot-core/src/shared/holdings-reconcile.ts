import type {
  Holding,
  ReconcilePosition,
  ReconcileRow,
  SecurityEntity,
  SecurityExchange,
} from '#types/models';

import {
  getSecurityId,
  isValidSymbol,
  normalizeSymbol,
  SHARE_EPSILON,
} from './investments';
import { getContractSize, isOptionSymbol } from './option-symbols';
import { amountToInteger } from './util';

// Exchange suffixes brokers add after a colon, as in `XGRO:CA` or `AAPL:US`
const EXCHANGE_SUFFIXES: Record<string, SecurityExchange> = {
  US: 'US',
  CA: 'TSX',
  CN: 'TSX',
  TSX: 'TSX',
};

// Splits an exchange suffix off a symbol as a broker writes it: anything after
// a colon, and `.TO` for Toronto. Other dots are part of the symbol, as in
// `BRK.B`.
export function parsePositionSymbol(text: string): {
  symbol: string;
  exchange: SecurityExchange | null;
} {
  const symbol = normalizeSymbol(text);
  const colon = symbol.match(/^(.+):([A-Z]*)$/);
  if (colon) {
    return {
      symbol: colon[1],
      exchange: EXCHANGE_SUFFIXES[colon[2]] ?? null,
    };
  }
  const toronto = symbol.match(/^(.+)\.TO$/);
  if (toronto) {
    return { symbol: toronto[1], exchange: 'TSX' };
  }
  return { symbol, exchange: null };
}

type HeldSecurity = Pick<
  Holding,
  'security' | 'symbol' | 'name' | 'quantity' | 'averageCost'
>;

// Positions of one security added together
type PositionGroup = {
  positions: number[];
  symbol: string;
  name: string | null;
  quantity: number;
  // What the shares cost in all, in whole units, or null if some cost is
  // unknown
  cost: number | null;
  price: number | null;
};

// Compares a broker's positions with what an account holds on the day: a row
// for each security, and for each position that can't be used. Each row
// suggests the trade that brings the account in line. Shares the account is
// missing are added at the position's average cost, and shares it has too
// many of are taken out at its own average cost, so the cost of shares it
// already holds stays as Actual worked it out.
export function getReconcileRows({
  positions,
  holdings,
  closes,
  exchange,
  currency,
}: {
  positions: ReconcilePosition[];
  // What the account holds on the day
  holdings: HeldSecurity[];
  // The latest close on or before the day of each security
  closes: Map<SecurityEntity['id'], number>;
  // The exchange and currency of the account
  exchange: SecurityExchange;
  currency: string;
}): ReconcileRow[] {
  const rows: ReconcileRow[] = [];
  const groups = new Map<SecurityEntity['id'], PositionGroup>();

  positions.forEach((position, index) => {
    const { symbol, exchange: suffixExchange } = parsePositionSymbol(
      position.symbol,
    );
    const skipped = (
      status: 'other-currency' | 'invalid',
      problem?: ReconcileRow['problem'],
    ) =>
      rows.push({
        positions: [index],
        symbol,
        name: position.name ?? null,
        status,
        ...(problem && { problem }),
        held: 0,
        heldAverageCost: 0,
        imported: Number.isFinite(position.quantity) ? position.quantity : null,
        importedAverageCost: position.averageCost ?? null,
        price: null,
        change: null,
        isSuggested: false,
      });

    const positionExchange = position.exchange ?? suffixExchange;
    const positionCurrency = position.currency?.trim().toUpperCase();
    if (
      (positionCurrency && positionCurrency !== currency) ||
      (positionExchange && positionExchange !== exchange) ||
      // Options are listed in the US
      (isOptionSymbol(symbol) && exchange !== 'US')
    ) {
      skipped('other-currency');
      return;
    }
    if (!isValidSymbol(symbol)) {
      skipped('invalid', 'symbol');
      return;
    }
    if (!Number.isFinite(position.quantity)) {
      skipped('invalid', 'quantity');
      return;
    }
    // Brokers list a short position as negative shares
    if (position.quantity < 0) {
      skipped('invalid', 'short');
      return;
    }
    const { averageCost } = position;
    if (
      averageCost != null &&
      (!Number.isFinite(averageCost) || averageCost < 0)
    ) {
      skipped('invalid', 'average-cost');
      return;
    }

    // A broker lists contracts, which count as their shares
    const quantity = position.quantity * getContractSize(symbol);
    const id = getSecurityId(exchange, symbol);
    const group = groups.get(id) ?? {
      positions: [],
      symbol,
      name: null,
      quantity: 0,
      cost: 0,
      price: null,
    };
    group.positions.push(index);
    group.name ??= position.name ?? null;
    group.quantity += quantity;
    if (quantity > 0) {
      group.cost =
        group.cost != null && averageCost != null
          ? group.cost + averageCost * quantity
          : null;
    }
    group.price ??=
      position.price != null &&
      Number.isFinite(position.price) &&
      position.price > 0
        ? position.price
        : null;
    groups.set(id, group);
  });

  for (const [id, group] of groups) {
    const held = holdings.find(holding => holding.security === id);
    const heldQuantity = held?.quantity ?? 0;
    const heldAverageCost = held?.averageCost ?? 0;
    const importedAverageCost =
      group.cost != null && group.quantity > 0
        ? group.cost / group.quantity
        : null;
    const price =
      closes.get(id) ??
      group.price ??
      importedAverageCost ??
      (heldAverageCost > 0 ? heldAverageCost : null);
    const difference = group.quantity - heldQuantity;
    const row = {
      positions: group.positions,
      symbol: group.symbol,
      name: group.name ?? held?.name ?? null,
      held: heldQuantity,
      heldAverageCost,
      imported: group.quantity,
      importedAverageCost,
      price,
    };

    if (Math.abs(difference) < SHARE_EPSILON) {
      // Nothing held and nothing to hold isn't worth showing
      if (group.quantity >= SHARE_EPSILON) {
        rows.push({ ...row, status: 'same', change: null, isSuggested: false });
      }
    } else if (difference > 0) {
      rows.push({
        ...row,
        status: heldQuantity < SHARE_EPSILON ? 'new' : 'more',
        change: {
          symbol: group.symbol,
          name: row.name,
          type: 'adjust-in',
          quantity: difference,
          price,
          amount:
            importedAverageCost != null
              ? amountToInteger(importedAverageCost * difference)
              : null,
        },
        isSuggested: true,
      });
    } else {
      rows.push({
        ...row,
        status: 'fewer',
        change: {
          symbol: group.symbol,
          name: row.name,
          type: 'adjust-out',
          quantity: -difference,
          price,
        },
        isSuggested: true,
      });
    }
  }

  for (const held of holdings) {
    if (held.quantity < SHARE_EPSILON || groups.has(held.security)) {
      continue;
    }
    const price =
      closes.get(held.security) ??
      (held.averageCost > 0 ? held.averageCost : null);
    rows.push({
      positions: [],
      symbol: held.symbol,
      name: held.name,
      status: 'missing',
      held: held.quantity,
      heldAverageCost: held.averageCost,
      imported: null,
      importedAverageCost: null,
      price,
      change: {
        symbol: held.symbol,
        name: held.name,
        type: 'adjust-out',
        quantity: held.quantity,
        price,
      },
      isSuggested: false,
    });
  }

  // In the order of the positions, with holdings missing from them last
  const order = (row: ReconcileRow) => row.positions[0] ?? Infinity;
  return rows.sort((a, b) => order(a) - order(b));
}
