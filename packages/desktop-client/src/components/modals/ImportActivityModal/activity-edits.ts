import { amountToInteger } from '@actual-app/core/shared/util';
import type {
  ActivityChange,
  ActivityRow,
} from '@actual-app/core/types/models';

import { parseExchangeRate } from '#exchange-rates';
import { formatSharePrice } from '#investments';

// What the user changed about a line. Text that was never typed in leaves the
// suggestion as it is.
export type ActivityEdit = {
  isSelected?: boolean;
  priceText?: string;
  costText?: string;
};

// By the id the line is imported with, so edits survive changes to the file
// settings that keep the line
export type ActivityEdits = Record<string, ActivityEdit>;

export function isActivitySelected(
  row: ActivityRow,
  edit: ActivityEdit | undefined,
): boolean {
  return row.change != null && (edit?.isSelected ?? row.isSuggested);
}

// Shares moved in or out are valued on the day, and shares added need what
// they cost, which a broker's activity often leaves out
function getTradeChange(row: ActivityRow) {
  return row.change?.action === 'trade' ? row.change : null;
}

export function needsPrice(row: ActivityRow): boolean {
  const change = getTradeChange(row);
  return change?.type === 'adjust-in' || change?.type === 'adjust-out';
}

export function needsCost(row: ActivityRow): boolean {
  return getTradeChange(row)?.type === 'adjust-in';
}

// Per share, typed in or suggested
function getPrice(row: ActivityRow, edit: ActivityEdit | undefined) {
  if (edit?.priceText != null) {
    return parseExchangeRate(edit.priceText);
  }
  return getTradeChange(row)?.price ?? null;
}

// Per share, typed in or suggested
function getCost(row: ActivityRow, edit: ActivityEdit | undefined) {
  const change = getTradeChange(row);
  if (edit?.costText != null) {
    const cost = Number(edit.costText.trim().replace(',', '.'));
    return edit.costText.trim() !== '' && Number.isFinite(cost) && cost >= 0
      ? cost
      : null;
  }
  return change?.amount != null && change.quantity > 0
    ? change.amount / 100 / change.quantity
    : null;
}

// What a line shows: whether it's ticked or left out, and the price and cost
// to fill in
export function getActivityRowView(
  row: ActivityRow,
  edit: ActivityEdit | undefined,
) {
  const isSelected = isActivitySelected(row, edit);
  const price = getPrice(row, edit);
  const cost = getCost(row, edit);
  return {
    isSelected,
    isSkipped: row.change == null,
    // Only a ticked line asks for them
    hasPrice: isSelected && needsPrice(row),
    hasCost: isSelected && needsCost(row),
    priceText:
      edit?.priceText ??
      (getTradeChange(row)?.price != null ? formatSharePrice(price ?? 0) : ''),
    costText: edit?.costText ?? (cost != null ? formatSharePrice(cost) : ''),
    isPriceMissing:
      isSelected && needsPrice(row) && !(price != null && price > 0),
    isCostMissing: isSelected && needsCost(row) && cost == null,
  };
}

// The changes of the ticked lines, or the first line still missing a price or
// cost
export function getActivityChanges(
  rows: ActivityRow[],
  edits: ActivityEdits,
):
  | { changes: ActivityChange[] }
  | { missing: { row: ActivityRow; field: 'price' | 'cost' } } {
  const changes: ActivityChange[] = [];
  for (const row of rows) {
    const edit = edits[row.importedId];
    const { change } = row;
    if (!change || !isActivitySelected(row, edit)) {
      continue;
    }
    if (change.action !== 'trade' || !needsPrice(row)) {
      changes.push(change);
      continue;
    }
    const price = getPrice(row, edit);
    if (!(price != null && price > 0)) {
      return { missing: { row, field: 'price' } };
    }
    if (change.type === 'adjust-in') {
      const cost = getCost(row, edit);
      if (cost == null) {
        return { missing: { row, field: 'cost' } };
      }
      changes.push({
        ...change,
        price,
        amount: amountToInteger(cost * change.quantity),
      });
    } else {
      changes.push({ ...change, price });
    }
  }
  return { changes };
}
