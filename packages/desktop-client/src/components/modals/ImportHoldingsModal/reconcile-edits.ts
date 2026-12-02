import { amountToInteger } from '@actual-app/core/shared/util';
import type {
  ReconcileChange,
  ReconcileRow,
} from '@actual-app/core/types/models';

import { parseExchangeRate } from '#exchange-rates';
import { formatSharePrice, parseImportedNumber } from '#investments';

// What the user changed about a row of the comparison. Text that was never
// typed in leaves the suggestion as it is.
export type RowEdit = {
  isSelected?: boolean;
  // How shares the account has too many of leave: as an adjustment, or sold
  removal?: 'adjust-out' | 'sell';
  priceText?: string;
  costText?: string;
};

export type RowEdits = Record<string, RowEdit>;

// Identifies a row across previews, so edits survive changes to the file
// settings that don't change the security
export function getRowKey(row: Pick<ReconcileRow, 'symbol' | 'status'>) {
  return `${row.symbol}/${row.status}`;
}

export function isRowSelected(row: ReconcileRow, edit: RowEdit | undefined) {
  return row.change != null && (edit?.isSelected ?? row.isSuggested);
}

export function getRowType(
  row: ReconcileRow,
  edit: RowEdit | undefined,
): ReconcileChange['type'] | null {
  if (row.change == null) {
    return null;
  }
  return row.change.type === 'adjust-in'
    ? 'adjust-in'
    : (edit?.removal ?? row.change.type);
}

// Per share, typed in or suggested
export function getRowPrice(
  row: ReconcileRow,
  edit: RowEdit | undefined,
): number | null {
  if (edit?.priceText != null) {
    return parseExchangeRate(edit.priceText);
  }
  return row.change?.price ?? null;
}

// Per share, typed in or suggested. Only shares added have a cost.
export function getRowCost(
  row: ReconcileRow,
  edit: RowEdit | undefined,
): number | null {
  const { change } = row;
  if (change?.type !== 'adjust-in') {
    return null;
  }
  if (edit?.costText != null) {
    const cost = parseImportedNumber(edit.costText);
    return cost != null && cost >= 0 ? cost : null;
  }
  return change.amount != null && change.quantity > 0
    ? change.amount / 100 / change.quantity
    : null;
}

export type ChangesResult =
  | { changes: ReconcileChange[] }
  | { missing: { symbol: string; field: 'price' | 'cost' } };

// The trades to record for the rows that are ticked, or the first row that
// still needs a price or cost
export function getChanges(
  rows: ReconcileRow[],
  edits: RowEdits,
): ChangesResult {
  const changes: ReconcileChange[] = [];
  for (const row of rows) {
    const edit = edits[getRowKey(row)];
    const type = getRowType(row, edit);
    if (!row.change || !type || !isRowSelected(row, edit)) {
      continue;
    }
    const price = getRowPrice(row, edit);
    if (price == null) {
      return { missing: { symbol: row.symbol, field: 'price' } };
    }
    const { symbol, name, quantity } = row.change;
    if (type === 'adjust-in') {
      const cost = getRowCost(row, edit);
      if (cost == null) {
        return { missing: { symbol, field: 'cost' } };
      }
      changes.push({
        symbol,
        name,
        type,
        quantity,
        price,
        amount: amountToInteger(cost * quantity),
      });
    } else {
      changes.push({ symbol, name, type, quantity, price });
    }
  }
  return { changes };
}

// What a row of the comparison shows: whether it is ticked, how its shares
// change, and its price and cost as text to edit
export function getRowView(row: ReconcileRow, edit: RowEdit | undefined) {
  const isSelected = isRowSelected(row, edit);
  const price = getRowPrice(row, edit);
  const cost = getRowCost(row, edit);
  return {
    type: getRowType(row, edit),
    isSelected,
    isSkipped: row.status === 'other-currency' || row.status === 'invalid',
    priceText:
      edit?.priceText ?? (price != null ? formatSharePrice(price) : ''),
    costText: edit?.costText ?? (cost != null ? formatSharePrice(cost) : ''),
    isPriceMissing: isSelected && price == null,
    isCostMissing: isSelected && cost == null,
  };
}
