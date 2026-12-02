import { parsePositionSymbol } from '#shared/holdings-reconcile';
import { getShareChange, SHARE_EPSILON } from '#shared/investments';
import { differenceInCalendarDays, isValidYearMonthDay } from '#shared/months';
import { getOptionSymbol, parseOptionSymbol } from '#shared/option-symbols';
import type {
  ActivityChange,
  ActivityInstrument,
  ActivityKind,
  ActivityMatch,
  ActivityRow,
  ActivityTradeType,
  ImportActivity,
  SecurityExchange,
  TradeEntity,
} from '#types/models';

// How far apart in days a line and something in Actual can be and still
// match, as for imported transactions
export const MATCH_DAYS = 7;

// How close a line's quantity or cash must be to a trade's for the trade to
// be a likely match, as when a broker corrects a fee or restates its history
// for a split
const POSSIBLE_MATCH_RATIO = 0.01;

const ACTIVITY_KINDS: readonly ActivityKind[] = [
  'buy',
  'sell',
  'dividend',
  'reinvested-dividend',
  'return-of-capital',
  'interest',
  'fee',
  'deposit',
  'withdrawal',
  'shares-in',
  'shares-out',
];

const CASH_KINDS: readonly ActivityKind[] = [
  'interest',
  'fee',
  'deposit',
  'withdrawal',
];

// Kinds that move shares, which need a quantity
const SHARE_KINDS: readonly ActivityKind[] = [
  'buy',
  'sell',
  'reinvested-dividend',
  'shares-in',
  'shares-out',
];

export function isActivityKind(value: unknown): value is ActivityKind {
  return ACTIVITY_KINDS.includes(value as ActivityKind);
}

// A trade already in the account, with its cash
export type ExistingTrade = Pick<
  TradeEntity,
  'type' | 'date' | 'quantity' | 'price'
> & {
  symbol: string;
  // Its transaction, or null if that was deleted
  transaction: string | null;
  importedId: string | null;
  // Its transaction's amount, in cents
  amount: number;
  notes: string | null;
};

// A transaction in the account that isn't a trade's
export type ExistingCash = {
  transaction: string;
  date: string;
  amount: number;
  importedId: string | null;
  notes: string | null;
};

type ActivityContext = {
  exchange: SecurityExchange;
  currency: string;
  // Ids already used in the account, so their lines are skipped
  importedIds: ReadonlySet<string>;
  trades: readonly ExistingTrade[];
  cash: readonly ExistingCash[];
  // Shares of a symbol the account holds at the end of a day
  getHeld: (symbol: string, date: string) => number;
  // A stored close on or before a day, for valuing shares moved in or out
  getClose: (symbol: string, date: string) => number | null;
};

// The id a line is imported with: the broker's own, or one made from what
// identifies it. Lines that are the same in all of that are told apart by
// how many came before them, which holds when a later file has them all.
export function getImportedIds(
  activities: readonly ImportActivity[],
): string[] {
  const seen = new Map<string, number>();
  return activities.map(activity => {
    const id = activity.id?.trim();
    if (id) {
      return id;
    }
    const key = [
      'activity',
      activity.date,
      activity.kind,
      (activity.symbol ?? '').trim().toUpperCase().replace(/\s+/g, ' '),
      roundTo(Math.abs(activity.quantity ?? 0), 6),
      Math.round(Math.abs(activity.amount ?? 0)),
    ].join('|');
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    return `${key}#${count}`;
  });
}

// What a line is about, or why it can't be used
export function getInstrument(
  activity: ImportActivity,
  exchange: SecurityExchange,
): ActivityInstrument | { problem: string } {
  if (CASH_KINDS.includes(activity.kind)) {
    return { type: 'cash' };
  }
  const text = (activity.symbol ?? '').trim();
  if (!text) {
    return { problem: 'no symbol' };
  }
  const contract = parseOptionSymbol(text);
  if (contract) {
    return {
      type: 'option',
      symbol: getOptionSymbol(contract),
      contract,
    };
  }
  const parsed = parsePositionSymbol(text);
  return {
    type: 'security',
    symbol: parsed.symbol,
    exchange: activity.exchange ?? parsed.exchange ?? exchange,
  };
}

// A buy or sell's fee: the one given, or the difference between its cash and
// its shares at its price. Rounding by the broker can leave a fraction of a
// cent, and a negative difference means the amount already left the fee out.
export function getTradeFee({
  kind,
  quantity,
  price,
  amount,
  fee,
}: {
  kind: ActivityKind;
  quantity: number;
  price: number;
  amount: number | null;
  fee: number | null;
}): number {
  if (fee != null) {
    return Math.round(Math.abs(fee));
  }
  if (amount == null || (kind !== 'buy' && kind !== 'sell')) {
    return 0;
  }
  const gross = quantity * price * 100;
  const difference =
    kind === 'buy' ? Math.abs(amount) - gross : gross - Math.abs(amount);
  return difference >= 1 ? Math.round(difference) : 0;
}

// Compares a broker's activity with an account: a row for each line, saying
// whether it's already in Actual and what applying it would record
export function getActivityRows(
  activities: readonly ImportActivity[],
  context: ActivityContext,
): ActivityRow[] {
  const ids = getImportedIds(activities);
  const used = new Set<string>();
  // Shares the suggested rows add, so later moves compare with them too
  const added = new Map<string, Array<{ date: string; quantity: number }>>();
  const getHeld = (symbol: string, date: string) =>
    context.getHeld(symbol, date) +
    (added.get(symbol) ?? [])
      .filter(change => change.date <= date)
      .reduce((sum, change) => sum + change.quantity, 0);

  // In date order, so shares bought earlier count when later ones move
  const order = activities
    .map((activity, index) => ({ activity, index }))
    .sort((a, b) =>
      a.activity.date === b.activity.date
        ? a.index - b.index
        : a.activity.date < b.activity.date
          ? -1
          : 1,
    );

  const rows: ActivityRow[] = [];
  for (const { activity, index } of order) {
    const row = getActivityRow(activity, index, ids[index], {
      ...context,
      used,
      getHeld,
    });
    rows.push(row);
    // An adjustment can count the shares of many lines
    if (
      row.match &&
      (row.status === 'matched' || row.status === 'possible') &&
      row.reason !== 'adjusted'
    ) {
      used.add(row.match.transaction);
    }
    const change = row.change;
    if (row.isSuggested && change?.action === 'trade') {
      const shares = getShareChange(change.type) * change.quantity;
      if (shares !== 0) {
        added.set(change.symbol, [
          ...(added.get(change.symbol) ?? []),
          { date: change.date, quantity: shares },
        ]);
      }
    }
  }
  return rows.sort((a, b) => a.index - b.index);
}

type RowContext = Omit<ActivityContext, 'getHeld'> & {
  used: Set<string>;
  getHeld: (symbol: string, date: string) => number;
};

function getActivityRow(
  activity: ImportActivity,
  index: number,
  importedId: string,
  context: RowContext,
): ActivityRow {
  const kind = activity.kind;
  const quantity = Math.abs(activity.quantity ?? 0);
  const base = {
    index,
    importedId,
    date: activity.date,
    kind,
    quantity,
    amount: 0,
    match: null,
    change: null,
    isSuggested: false,
  };
  const leaveOut = (
    status: 'invalid' | 'other-currency' | 'unsupported',
    problem: string,
    instrument: ActivityInstrument = { type: 'cash' },
  ): ActivityRow => ({ ...base, instrument, status, problem });

  if (!isActivityKind(kind)) {
    return leaveOut('invalid', `unknown kind '${String(kind)}'`);
  }
  if (!isValidYearMonthDay(activity.date)) {
    return leaveOut('invalid', 'no valid date');
  }
  if (
    activity.currency &&
    activity.currency.trim().toUpperCase() !== context.currency
  ) {
    return leaveOut('other-currency', 'another currency');
  }
  const instrument = getInstrument(activity, context.exchange);
  if ('problem' in instrument) {
    return leaveOut('invalid', instrument.problem);
  }
  // Options are listed in the US
  const instrumentExchange =
    instrument.type === 'security'
      ? instrument.exchange
      : instrument.type === 'option'
        ? 'US'
        : context.exchange;
  if (instrumentExchange !== context.exchange) {
    return leaveOut('other-currency', 'another exchange', instrument);
  }
  if (
    SHARE_KINDS.includes(kind) &&
    !(Number.isFinite(quantity) && quantity > SHARE_EPSILON)
  ) {
    return leaveOut('invalid', 'no quantity', instrument);
  }
  const lineAmount =
    activity.amount != null && Number.isFinite(activity.amount)
      ? Math.round(Math.abs(activity.amount))
      : null;

  if (context.importedIds.has(importedId)) {
    return {
      ...base,
      instrument,
      amount: getSignedAmount(kind, lineAmount ?? 0),
      status: 'imported',
    };
  }

  if (instrument.type === 'option') {
    // Options count in shares, as the broker's contracts times their size
    if (!['buy', 'sell', 'shares-in', 'shares-out'].includes(kind)) {
      return leaveOut(
        'unsupported',
        'options are only bought, sold or moved',
        instrument,
      );
    }
    const size = instrument.contract.multiplier;
    return getSecurityRow(
      { ...activity, quantity: quantity * size },
      { ...base, quantity: quantity * size },
      instrument,
      lineAmount,
      context,
    );
  }

  if (instrument.type === 'cash') {
    if (lineAmount == null || lineAmount === 0) {
      return leaveOut('invalid', 'no amount');
    }
    const notes =
      activity.description?.trim() || CASH_NOTES[kind] || String(kind);
    return getCashRow(
      base,
      instrument,
      getSignedAmount(kind, lineAmount),
      notes,
      context,
    );
  }
  return getSecurityRow(activity, base, instrument, lineAmount, context);
}

type RowBase = Omit<ActivityRow, 'instrument' | 'status'>;

const CASH_NOTES: Partial<Record<ActivityKind, string>> = {
  interest: 'Interest',
  fee: 'Fee',
  deposit: 'Deposit',
  withdrawal: 'Withdrawal',
};

// Cash into the account is positive
function getSignedAmount(kind: ActivityKind, amount: number): number {
  switch (kind) {
    case 'buy':
    case 'fee':
    case 'withdrawal':
      return -amount;
    case 'sell':
    case 'dividend':
    case 'return-of-capital':
    case 'interest':
    case 'deposit':
      return amount;
    default:
      return 0;
  }
}

// A line that only moves cash: matched to a transaction with the same amount
// near its date, or recorded. Deposits and withdrawals that match nothing may
// be cash moved between brokers, so they wait to be ticked.
function getCashRow(
  base: RowBase,
  instrument: ActivityInstrument,
  amount: number,
  notes: string,
  context: RowContext,
): ActivityRow {
  const near = context.cash
    .filter(
      cash =>
        !context.used.has(cash.transaction) &&
        cash.amount === amount &&
        getDayDistance(cash.date, base.date) <= MATCH_DAYS,
    )
    .sort(
      (a, b) =>
        getDayDistance(a.date, base.date) - getDayDistance(b.date, base.date),
    );
  const exact = near.find(cash => cash.importedId == null);
  const record: ActivityChange = {
    action: 'cash',
    importedId: base.importedId,
    date: base.date,
    amount,
    notes,
  };
  if (exact) {
    return {
      ...base,
      instrument,
      amount,
      status: 'matched',
      match: toMatch(exact),
      change: {
        action: 'link',
        importedId: base.importedId,
        transaction: exact.transaction,
      },
      isSuggested: true,
    };
  }
  if (near.length > 0) {
    return {
      ...base,
      instrument,
      amount,
      status: 'possible',
      match: toMatch(near[0]),
      change: record,
      isSuggested: false,
    };
  }
  const isTransfer = base.kind === 'deposit' || base.kind === 'withdrawal';
  return {
    ...base,
    instrument,
    amount,
    status: isTransfer ? 'deposit' : 'new',
    change: record,
    isSuggested: !isTransfer,
  };
}

const TRADE_TYPES: Partial<Record<ActivityKind, ActivityTradeType>> = {
  buy: 'buy',
  sell: 'sell',
  dividend: 'dividend',
  'reinvested-dividend': 'reinvested-dividend',
  'return-of-capital': 'return-of-capital',
};

function getSecurityRow(
  activity: ImportActivity,
  base: RowBase,
  instrument: Extract<ActivityInstrument, { type: 'security' | 'option' }>,
  lineAmount: number | null,
  context: RowContext,
): ActivityRow {
  const { kind, date } = activity;
  const { symbol } = instrument;
  const name = activity.name?.trim() || null;
  const linePrice = getLinePrice(activity, instrument, lineAmount);
  const invalid = (problem: string): ActivityRow => ({
    ...base,
    instrument,
    status: 'invalid',
    problem,
  });

  if (kind === 'shares-in' || kind === 'shares-out') {
    return getMoveRow(base, instrument, name, linePrice, lineAmount, context);
  }

  const type = TRADE_TYPES[kind];
  if (!type) {
    return invalid(`unknown kind '${kind}'`);
  }
  let change: Extract<ActivityChange, { action: 'trade' }>;
  if (type === 'dividend' || type === 'return-of-capital') {
    if (!lineAmount) {
      return invalid('no amount');
    }
    change = {
      action: 'trade',
      importedId: base.importedId,
      date,
      symbol,
      name,
      type,
      quantity: 0,
      price: 0,
      fee: 0,
      amount: lineAmount,
    };
  } else {
    const fee =
      type === 'reinvested-dividend'
        ? 0
        : getTradeFee({
            kind,
            quantity: base.quantity,
            price: linePrice,
            amount: linePrice > 0 ? lineAmount : null,
            fee: activity.fee ?? null,
          });
    // Without a price, the cash less any fee gives it
    const price =
      linePrice > 0
        ? linePrice
        : lineAmount
          ? (type === 'buy' ? lineAmount - fee : lineAmount + fee) /
            100 /
            base.quantity
          : 0;
    if (!(price > 0)) {
      return invalid('no price or amount');
    }
    change = {
      action: 'trade',
      importedId: base.importedId,
      date,
      symbol,
      name,
      type,
      quantity: base.quantity,
      price: roundTo(price, 6),
      fee,
      amount: 0,
    };
  }
  const amount = getTradeAmount(change);
  return matchTrade({ ...base, amount }, instrument, change, context);
}

// The cash a trade moves, in cents, positive into the account
function getTradeAmount(
  change: Extract<ActivityChange, { action: 'trade' }>,
): number {
  const gross = Math.round(change.quantity * (change.price ?? 0) * 100);
  switch (change.type) {
    case 'buy':
      return -(gross + change.fee);
    case 'sell':
      return gross - change.fee;
    case 'dividend':
    case 'return-of-capital':
      return change.amount ?? 0;
    default:
      return 0;
  }
}

// Finds the line among the account's trades. One entered by hand with the
// same type, symbol and shares or cash near the date is the line, and gets its
// id. One that's only close, or that came from another import, is shown so
// the line isn't added twice without a look.
function matchTrade(
  base: RowBase,
  instrument: ActivityInstrument,
  change: Extract<ActivityChange, { action: 'trade' }>,
  context: RowContext,
): ActivityRow {
  const isCashTrade =
    change.type === 'dividend' || change.type === 'return-of-capital';
  const near = context.trades
    .filter(
      (trade): trade is ExistingTrade & { transaction: string } =>
        trade.transaction != null &&
        !context.used.has(trade.transaction) &&
        trade.symbol === change.symbol &&
        trade.type === change.type &&
        getDayDistance(trade.date, base.date) <= MATCH_DAYS,
    )
    .sort(
      (a, b) =>
        getDayDistance(a.date, base.date) - getDayDistance(b.date, base.date),
    );
  const isExact = (trade: ExistingTrade) =>
    isCashTrade
      ? trade.amount === base.amount
      : Math.abs(trade.quantity - change.quantity) < SHARE_EPSILON;
  const isClose = (trade: ExistingTrade) =>
    isNear(trade.amount, base.amount) ||
    (!isCashTrade && isNear(trade.quantity, change.quantity));

  const exact = near.find(trade => trade.importedId == null && isExact(trade));
  if (exact) {
    return {
      ...base,
      instrument,
      status: 'matched',
      match: toMatch({ ...exact, transaction: exact.transaction }),
      change: {
        action: 'link',
        importedId: base.importedId,
        transaction: exact.transaction,
      },
      isSuggested: true,
    };
  }
  const close = near.find(trade => isExact(trade) || isClose(trade));
  if (close) {
    return {
      ...base,
      instrument,
      status: 'possible',
      match: toMatch({ ...close, transaction: close.transaction }),
      change,
      isSuggested: false,
    };
  }

  // Shares an adjustment on or after the line's date set, as a holdings
  // import does, already count the line's
  if (getShareChange(change.type) !== 0) {
    const adjustment = context.trades
      .filter(
        (trade): trade is ExistingTrade & { transaction: string } =>
          trade.transaction != null &&
          trade.symbol === change.symbol &&
          (trade.type === 'adjust-in' || trade.type === 'adjust-out') &&
          trade.date >= base.date,
      )
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))[0];
    if (adjustment) {
      return {
        ...base,
        instrument,
        status: 'possible',
        reason: 'adjusted',
        match: toMatch(adjustment),
        change,
        isSuggested: false,
      };
    }
  }

  // The line's cash may already be in the account, as from importing the
  // broker's transactions as plain cash
  if (base.amount !== 0) {
    const cash = context.cash
      .filter(
        found =>
          !context.used.has(found.transaction) &&
          found.amount === base.amount &&
          getDayDistance(found.date, base.date) <= MATCH_DAYS,
      )
      .sort(
        (a, b) =>
          getDayDistance(a.date, base.date) - getDayDistance(b.date, base.date),
      )[0];
    if (cash) {
      return {
        ...base,
        instrument,
        status: 'possible',
        reason: 'cash-recorded',
        match: toMatch(cash),
        change,
        isSuggested: false,
      };
    }
  }

  // Selling shares the account doesn't hold can't be applied
  if (
    change.type === 'sell' &&
    context.getHeld(change.symbol, base.date) < change.quantity - SHARE_EPSILON
  ) {
    return {
      ...base,
      instrument,
      status: 'new',
      reason: 'more-than-held',
      change,
      isSuggested: false,
    };
  }
  return { ...base, instrument, status: 'new', change, isSuggested: true };
}

// A line's price per share. Option prices are usually per share, but some
// brokers give them per contract: when the line's cash agrees with that
// instead, the price is turned into one per share.
function getLinePrice(
  activity: ImportActivity,
  instrument: ActivityInstrument,
  lineAmount: number | null,
): number {
  const price =
    activity.price != null && Number.isFinite(activity.price)
      ? Math.abs(activity.price)
      : 0;
  if (instrument.type !== 'option' || !price || !lineAmount) {
    return price;
  }
  const shares = Math.abs(activity.quantity ?? 0);
  const size = instrument.contract.multiplier;
  const perShare = shares * price * 100;
  const perContract = perShare / size;
  return Math.abs(lineAmount - perContract) < Math.abs(lineAmount - perShare)
    ? price / size
    : price;
}

// Shares moved in or out. Within one account kept across brokers, shares that
// arrive are usually ones it already holds, so only shares it's missing are
// suggested, as an adjustment whose cost is to be filled in. Shares moving
// out usually stay with the account, so removing them waits to be ticked.
function getMoveRow(
  base: RowBase,
  instrument: Extract<ActivityInstrument, { type: 'security' | 'option' }>,
  name: string | null,
  linePrice: number,
  lineAmount: number | null,
  context: RowContext,
): ActivityRow {
  const { symbol } = instrument;
  const price = linePrice > 0 ? linePrice : context.getClose(symbol, base.date);
  const held = context.getHeld(symbol, base.date);
  if (base.kind === 'shares-out') {
    return {
      ...base,
      instrument,
      status: 'held',
      change: {
        action: 'trade',
        importedId: base.importedId,
        date: base.date,
        symbol,
        name,
        type: 'adjust-out',
        // No more than it holds, so ticking it can't take out too many
        quantity:
          held > SHARE_EPSILON ? Math.min(base.quantity, held) : base.quantity,
        price,
        fee: 0,
        amount: 0,
      },
      isSuggested: false,
    };
  }
  const missing = base.quantity - Math.max(held, 0);
  const isHeld = missing < SHARE_EPSILON;
  const quantity = isHeld ? base.quantity : roundTo(missing, 6);
  // A cost the line gives is for all its shares
  const cost =
    lineAmount && lineAmount > 0
      ? Math.round((lineAmount * quantity) / base.quantity)
      : null;
  return {
    ...base,
    instrument,
    status: isHeld ? 'held' : 'new',
    change: {
      action: 'trade',
      importedId: base.importedId,
      date: base.date,
      symbol,
      name,
      type: 'adjust-in',
      quantity,
      price,
      fee: 0,
      amount: cost,
    },
    isSuggested: !isHeld,
  };
}

function toMatch(found: {
  transaction: string;
  date: string;
  notes: string | null;
  amount: number;
}): ActivityMatch {
  return {
    transaction: found.transaction,
    date: found.date,
    notes: found.notes,
    amount: found.amount,
  };
}

function isNear(a: number, b: number): boolean {
  const larger = Math.max(Math.abs(a), Math.abs(b));
  return larger > 0 && Math.abs(a - b) <= larger * POSSIBLE_MATCH_RATIO;
}

function getDayDistance(a: string, b: string): number {
  return Math.abs(differenceInCalendarDays(a, b));
}

function roundTo(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}
