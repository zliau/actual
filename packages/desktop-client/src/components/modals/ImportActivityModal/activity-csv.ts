import type {
  ActivityKind,
  ImportActivity,
} from '@actual-app/core/types/models';

import {
  dateFormats,
  parseDate,
} from '#components/modals/ImportTransactionsModal/utils';
import type { DateFormat } from '#components/modals/ImportTransactionsModal/utils';
import { parseImportedNumber } from '#investments';
import type { CsvFileSettings, HoldingsFileRow } from '#investments';

// The columns of an activity file that can be used, and the column each comes
// from: its header, or its index when the file has no header row
export type ActivityColumnMappings = {
  date: string | null;
  action: string | null;
  symbol: string | null;
  quantity: string | null;
  price: string | null;
  amount: string | null;
  fee: string | null;
  currency: string | null;
  description: string | null;
  id: string | null;
};

// What a value of the action column means. A transfer is shares when the line
// has a symbol and a quantity, and cash otherwise, as brokers often use one
// word for both.
export type ActivityActionMeaning =
  | ActivityKind
  | 'transfer-in'
  | 'transfer-out'
  | 'ignore';

export type ActivityImportSettings = CsvFileSettings & {
  mappings: ActivityColumnMappings | null;
  // null to work it out from the file
  dateFormat: DateFormat | null;
  // What each value of the action column means, by its text in lower case
  actions: Record<string, ActivityActionMeaning>;
};

export const DEFAULT_ACTIVITY_IMPORT_SETTINGS: ActivityImportSettings = {
  hasHeaderRow: true,
  delimiter: ',',
  encoding: 'auto',
  skipStartLines: 0,
  skipEndLines: 0,
  mappings: null,
  dateFormat: null,
  actions: {},
};

// Each field's patterns, tried in order
const COLUMN_GUESSES: Array<[keyof ActivityColumnMappings, RegExp[]]> = [
  ['date', [/^(trade |transaction |activity |process )?date$|^date\b/]],
  ['action', [/action|activity|transaction type|^type$|^description$/]],
  ['symbol', [/symbol|ticker/]],
  ['quantity', [/quantity|shares|units|qty/]],
  ['price', [/^(unit |share |trade )?price$/, /price/]],
  ['amount', [/amount|net|total|value/]],
  ['fee', [/fee|commission/]],
  ['currency', [/(amount|total|net|settlement).*currency/, /currency/]],
  ['description', [/description|name|memo|details/]],
  ['id', [/^(transaction |trade |reference |ref\.? )?(id|number|no\.?|#)$/]],
];

// The meaning of common action words, checked in order, so that a
// reinvested dividend isn't taken for a dividend
const ACTION_GUESSES: Array<[RegExp, ActivityActionMeaning]> = [
  [/reinvest|drip/, 'reinvested-dividend'],
  [/return of capital|\broc\b/, 'return-of-capital'],
  [/div/, 'dividend'],
  [/interest|\bint\b/, 'interest'],
  [/fee|commission|charge/, 'fee'],
  [/transfer in|\btfr in|journal.*in\b|received/, 'transfer-in'],
  [/transfer out|\btfr out|journal.*out\b|delivered/, 'transfer-out'],
  [/deposit|contribution/, 'deposit'],
  [/withdraw/, 'withdrawal'],
  [/buy|bought|purchase/, 'buy'],
  [/sell|sold|sale/, 'sell'],
];

// Reads the settings saved for an account, falling back to the defaults for
// anything missing or unreadable
export function parseActivityImportSettings(
  saved: string | undefined,
): ActivityImportSettings {
  if (!saved) {
    return DEFAULT_ACTIVITY_IMPORT_SETTINGS;
  }
  try {
    const parsed: unknown = JSON.parse(saved);
    return typeof parsed === 'object' && parsed !== null
      ? { ...DEFAULT_ACTIVITY_IMPORT_SETTINGS, ...parsed }
      : DEFAULT_ACTIVITY_IMPORT_SETTINGS;
  } catch {
    return DEFAULT_ACTIVITY_IMPORT_SETTINGS;
  }
}

// Picks the column for each field from the header names. A column is used
// once, so the description isn't also taken as the action.
export function guessActivityMappings(
  columns: string[],
): ActivityColumnMappings {
  const used = new Set<string>();
  const mappings = Object.fromEntries(
    COLUMN_GUESSES.map(([field]) => [field, null]),
  ) as ActivityColumnMappings;
  for (const [field, patterns] of COLUMN_GUESSES) {
    const column = patterns
      .map(pattern =>
        columns.find(
          column =>
            !used.has(column) && pattern.test(column.trim().toLowerCase()),
        ),
      )
      .find(found => found != null);
    if (column != null) {
      mappings[field] = column;
      used.add(column);
    }
  }
  return mappings;
}

// The key an action's meaning is saved under
export function getActionKey(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

// The meaning of an action from its words, or null when it can't be told.
// Text without letters, like a row of dashes under the header, means nothing.
export function guessActionMeaning(text: string): ActivityActionMeaning | null {
  const key = getActionKey(text);
  if (!/[a-z]/.test(key)) {
    return 'ignore';
  }
  return ACTION_GUESSES.find(([pattern]) => pattern.test(key))?.[1] ?? null;
}

// The values of the action column, each once, with how many lines have it
export function getActionValues(
  rows: HoldingsFileRow[],
  column: string | null,
): Array<{ key: string; text: string; count: number }> {
  if (column == null) {
    return [];
  }
  const values = new Map<
    string,
    { key: string; text: string; count: number }
  >();
  for (const row of rows) {
    const text = getCell(row, column).trim();
    const key = getActionKey(text);
    const value = values.get(key);
    if (value) {
      value.count++;
    } else {
      values.set(key, { key, text, count: 1 });
    }
  }
  return [...values.values()];
}

// The meaning of each action: the one chosen, or else the one guessed
export function getActionMeanings(
  values: Array<{ key: string; text: string }>,
  chosen: Record<string, ActivityActionMeaning>,
): Record<string, ActivityActionMeaning | null> {
  return Object.fromEntries(
    values.map(({ key, text }) => [
      key,
      chosen[key] ?? guessActionMeaning(text),
    ]),
  );
}

// The date format the most dates of the file can be read in, the first of
// those on a tie. Lines that aren't activity, like a row of dashes, can't be
// read in any.
export function guessDateFormat(
  rows: HoldingsFileRow[],
  column: string | null,
): DateFormat {
  const dates =
    column == null
      ? []
      : rows.map(row => getCell(row, column).trim()).filter(Boolean);
  let best: { format: DateFormat; count: number } = {
    format: 'yyyy mm dd',
    count: 0,
  };
  for (const { format } of dateFormats) {
    const count = dates.filter(date => parseDate(date, format) != null).length;
    if (count > best.count) {
      best = { format, count };
    }
  }
  return best.format;
}

// Turns the file's lines into activity, each with the line it came from.
// Lines whose action means nothing or hasn't been chosen are left out. A date
// that can't be read is kept empty, so the comparison lists the line as one
// it couldn't read.
export function getActivities(
  rows: HoldingsFileRow[],
  mappings: ActivityColumnMappings,
  meanings: Record<string, ActivityActionMeaning | null>,
  dateFormat: DateFormat,
): Array<{ activity: ImportActivity; row: number }> {
  const read = (row: HoldingsFileRow, field: keyof ActivityColumnMappings) => {
    const column = mappings[field];
    return column == null ? '' : getCell(row, column).trim();
  };
  const readNumber = (
    row: HoldingsFileRow,
    field: keyof ActivityColumnMappings,
  ) => parseImportedNumber(read(row, field));
  const readCents = (
    row: HoldingsFileRow,
    field: keyof ActivityColumnMappings,
  ) => {
    const value = readNumber(row, field);
    return value == null ? null : Math.round(value * 100);
  };

  return rows.flatMap((row, index) => {
    const meaning = meanings[getActionKey(read(row, 'action'))];
    if (meaning == null || meaning === 'ignore') {
      return [];
    }
    const symbol = read(row, 'symbol');
    const quantity = readNumber(row, 'quantity');
    const kind: ActivityKind =
      meaning === 'transfer-in' || meaning === 'transfer-out'
        ? symbol && quantity
          ? meaning === 'transfer-in'
            ? 'shares-in'
            : 'shares-out'
          : meaning === 'transfer-in'
            ? 'deposit'
            : 'withdrawal'
        : meaning;
    const description = read(row, 'description');
    const activity: ImportActivity = {
      id: read(row, 'id') || null,
      date: parseDate(read(row, 'date'), dateFormat) ?? '',
      kind,
      symbol: symbol || null,
      name: description || null,
      quantity,
      price: readNumber(row, 'price'),
      amount: readCents(row, 'amount'),
      fee: mappings.fee == null ? null : readCents(row, 'fee'),
      currency: read(row, 'currency') || null,
      description: description || null,
    };
    return [{ activity, row: index }];
  });
}

function getCell(row: HoldingsFileRow, column: string): string {
  const value = (row as Record<string, unknown>)[column];
  return typeof value === 'string' ? value : value == null ? '' : String(value);
}
