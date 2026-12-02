import type {
  ReconcilePosition,
  SecurityExchange,
} from '@actual-app/core/types/models';

// The columns of a holdings file that can be used, and the column each comes
// from: its header, or its index when the file has no header row
export type HoldingsColumnMappings = {
  symbol: string | null;
  quantity: string | null;
  averageCost: string | null;
  totalCost: string | null;
  price: string | null;
  currency: string | null;
  // The currency of the cost columns, when the file says
  costCurrency: string | null;
  exchange: string | null;
  // Long or short
  direction: string | null;
  name: string | null;
};

// How to read a CSV file, as for importing transactions
export type CsvFileSettings = {
  hasHeaderRow: boolean;
  delimiter: string;
  encoding: string;
  skipStartLines: number;
  skipEndLines: number;
};

export type HoldingsImportSettings = CsvFileSettings & {
  mappings: HoldingsColumnMappings | null;
  // What one unit of the currency costs are in is worth in the account's
  // currency, as typed, or '' when costs are in the account's currency
  costRate: string;
};

export const DEFAULT_HOLDINGS_IMPORT_SETTINGS: HoldingsImportSettings = {
  hasHeaderRow: true,
  delimiter: ',',
  encoding: 'auto',
  skipStartLines: 0,
  skipEndLines: 0,
  mappings: null,
  costRate: '',
};

export type HoldingsFileRow = Record<string, string> | string[];

// Each field's patterns, tried in order, so an exact name wins over one that
// only contains it
const COLUMN_GUESSES: Record<keyof HoldingsColumnMappings, RegExp[]> = {
  symbol: [/^(symbol|ticker)$/, /symbol|ticker/],
  quantity: [/^(quantity|shares|units|qty)$/, /quantity|shares|units|qty/],
  averageCost: [/(average|avg)\.? ?(cost|price)|cost per share|unit cost/],
  // A cost in the security's own currency is in the account's currency for
  // every row that isn't left out as another currency
  totalCost: [
    /(total cost|book (value|cost)|cost basis).*(market|local|native)/,
    /total cost|book (value|cost)|cost basis/,
  ],
  price: [/^(current |last |market )?price$/],
  currency: [
    /^currency$/,
    /(price|security|settlement|trading|market).*currency/,
    /currency/,
  ],
  costCurrency: [/(cost|book).*currency|currency.*(cost|book)/],
  exchange: [/^(exchange|listing exchange|market|mic)$/],
  direction: [/direction|long.?short|position side|^side$/],
  name: [/^(security |instrument )?(name|description)$/, /description|name/],
};

// Fields whose column holds a number, so never a currency code
const NUMBER_FIELDS = new Set<keyof HoldingsColumnMappings>([
  'quantity',
  'averageCost',
  'totalCost',
  'price',
]);

const EMPTY_MAPPINGS: HoldingsColumnMappings = {
  symbol: null,
  quantity: null,
  averageCost: null,
  totalCost: null,
  price: null,
  currency: null,
  costCurrency: null,
  exchange: null,
  direction: null,
  name: null,
};

// How brokers name the exchanges the app knows, as names or as market
// identifier codes
const EXCHANGE_NAMES: Record<string, SecurityExchange> = {
  US: 'US',
  NYSE: 'US',
  NASDAQ: 'US',
  ARCA: 'US',
  NYSEARCA: 'US',
  AMEX: 'US',
  NYSEAMERICAN: 'US',
  BATS: 'US',
  CBOE: 'US',
  XNYS: 'US',
  XNAS: 'US',
  ARCX: 'US',
  XASE: 'US',
  TSX: 'TSX',
  TSE: 'TSX',
  XTSE: 'TSX',
  TO: 'TSX',
  CA: 'TSX',
};

// Reads the settings saved for an account, falling back to the defaults for
// anything missing or unreadable
export function parseHoldingsImportSettings(
  saved: string | undefined,
): HoldingsImportSettings {
  if (!saved) {
    return DEFAULT_HOLDINGS_IMPORT_SETTINGS;
  }
  try {
    const parsed: unknown = JSON.parse(saved);
    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_HOLDINGS_IMPORT_SETTINGS;
    }
    const settings: HoldingsImportSettings = {
      ...DEFAULT_HOLDINGS_IMPORT_SETTINGS,
      ...parsed,
    };
    // Columns added since the mappings were saved
    return settings.mappings
      ? { ...settings, mappings: { ...EMPTY_MAPPINGS, ...settings.mappings } }
      : settings;
  } catch {
    return DEFAULT_HOLDINGS_IMPORT_SETTINGS;
  }
}

// The columns of the file: its headers, or indexes without a header row
export function getColumns(rows: HoldingsFileRow[]): string[] {
  const widest = rows.reduce<HoldingsFileRow | undefined>(
    (best, row) =>
      best == null || Object.keys(row).length > Object.keys(best).length
        ? row
        : best,
    undefined,
  );
  if (widest == null) {
    return [];
  }
  // Unnamed columns hold nothing to choose
  return Object.keys(widest).filter(column => column.trim() !== '');
}

// Picks the column for each field from the header names. Account columns,
// like "Account Name", are never guessed.
export function guessMappings(columns: string[]): HoldingsColumnMappings {
  const names = columns.map(column => ({
    column,
    name: getColumnKey(column),
  }));
  const guess = (field: keyof HoldingsColumnMappings) => {
    const candidates = names.filter(
      ({ name }) =>
        !/^account\b/.test(name) &&
        !(NUMBER_FIELDS.has(field) && name.includes('currency')),
    );
    for (const pattern of COLUMN_GUESSES[field]) {
      const match = candidates.find(({ name }) => pattern.test(name));
      if (match) {
        return match.column;
      }
    }
    return null;
  };

  const mappings = { ...EMPTY_MAPPINGS };
  for (const field of Object.keys(EMPTY_MAPPINGS) as Array<
    keyof HoldingsColumnMappings
  >) {
    mappings[field] = guess(field);
  }
  // The currency column that goes with the cost column, as "Book Value
  // Currency (Market)" goes with "Book Value (Market)"
  const costColumn = mappings.totalCost ?? mappings.averageCost;
  if (costColumn) {
    const costName = getColumnKey(costColumn);
    const paired = names.find(
      ({ name }) =>
        name.includes('currency') &&
        getColumnKey(name.replace('currency', '')) === costName,
    );
    mappings.costCurrency = paired?.column ?? mappings.costCurrency;
  }
  if (mappings.costCurrency === mappings.currency) {
    mappings.costCurrency = null;
  }
  return mappings;
}

function getColumnKey(column: string): string {
  return column.trim().toLowerCase().replace(/\s+/g, ' ');
}

// Reads a number as brokers write it: with thousands separators, a currency
// sign or code, or in parentheses when negative. The last of `.` and `,` is the
// decimal mark when both appear. A lone comma followed by three digits groups
// thousands, as in `1,000`, and any other lone comma is a decimal mark.
export function parseImportedNumber(text: string | undefined): number | null {
  if (text == null) {
    return null;
  }
  let cleaned = text.trim().replace(/−/g, '-');
  const isNegative =
    (cleaned.startsWith('(') && cleaned.endsWith(')')) ||
    cleaned.startsWith('-') ||
    cleaned.endsWith('-');
  cleaned = cleaned.replace(/[^\d.,]/g, '');
  if (!/\d/.test(cleaned)) {
    return null;
  }

  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');
  let normalized: string;
  if (lastDot !== -1 && lastComma !== -1) {
    const decimal = lastDot > lastComma ? '.' : ',';
    const thousands = decimal === '.' ? ',' : '.';
    normalized = cleaned.replaceAll(thousands, '').replace(decimal, '.');
  } else if (lastComma !== -1) {
    const [whole, ...rest] = cleaned.split(',');
    const isThousands =
      rest.length > 1 || (rest[0].length === 3 && whole !== '0');
    normalized = isThousands
      ? cleaned.replaceAll(',', '')
      : `${whole}.${rest[0]}`;
  } else if (cleaned.split('.').length > 2) {
    normalized = cleaned.replaceAll('.', '');
  } else {
    normalized = cleaned;
  }

  const value = Number(normalized);
  if (!Number.isFinite(value)) {
    return null;
  }
  return isNegative ? -value : value;
}

export type HoldingsFile = {
  // With the index of the row each comes from
  positions: Array<ReconcilePosition & { row: number }>;
  // In whole units of the account's currency, from rows that hold cash, or
  // null when there are none
  cash: number | null;
  // Currencies of costs that aren't the account's, which the rate converts
  costCurrencies: string[];
  // The date the file says it is as of, as YYYY-MM-DD
  asOfDate: string | null;
};

// Reads the file's rows. Rows without a symbol, like blank or total lines, are
// left out. A row whose numbers can't be read is kept with them as NaN, so the
// comparison lists it as one it couldn't read. Rows that hold cash, like a
// "CAD" row with a price of 1, add up to the cash. Costs in another currency
// are converted at the rate given, or left for the user to enter.
export function readHoldingsFile(
  rows: HoldingsFileRow[],
  mappings: HoldingsColumnMappings,
  { currency, costRate }: { currency: string; costRate: number | null },
): HoldingsFile {
  const cell = (row: HoldingsFileRow, column: string | null) =>
    column == null
      ? undefined
      : (row as Record<string, string | undefined>)[column]?.trim();
  const accountCurrency = currency.toUpperCase();
  const positions: HoldingsFile['positions'] = [];
  const costCurrencies = new Set<string>();
  let cash: number | null = null;

  rows.forEach((row, index) => {
    const symbol = cell(row, mappings.symbol);
    // The line with the date is read for that alone
    if (!symbol || AS_OF_DATE.test(symbol)) {
      return;
    }
    let quantity = parseImportedNumber(cell(row, mappings.quantity));
    const priceText = cell(row, mappings.price);
    const price = priceText ? parseImportedNumber(priceText) : null;
    const rowCurrency = cell(row, mappings.currency)?.toUpperCase() || null;
    const isInAccountCurrency =
      rowCurrency == null || rowCurrency === accountCurrency;
    const totalCostText = cell(row, mappings.totalCost);

    if (isCashRow(symbol, rowCurrency, price, accountCurrency)) {
      const amount =
        quantity ?? parseImportedNumber(totalCostText) ?? Number.NaN;
      const cashCurrency = /^[A-Z]{3}$/i.test(symbol)
        ? symbol.toUpperCase()
        : rowCurrency;
      if (
        isInAccountCurrency &&
        (cashCurrency == null || cashCurrency === accountCurrency) &&
        Number.isFinite(amount)
      ) {
        cash = (cash ?? 0) + amount;
      }
      return;
    }

    if (
      quantity != null &&
      /short/i.test(cell(row, mappings.direction) ?? '')
    ) {
      quantity = -Math.abs(quantity);
    }

    const averageCostText = cell(row, mappings.averageCost);
    let averageCost: number | null = null;
    if (averageCostText) {
      averageCost = parseImportedNumber(averageCostText) ?? Number.NaN;
    } else if (totalCostText && quantity != null && quantity > 0) {
      const totalCost = parseImportedNumber(totalCostText);
      averageCost = totalCost != null ? totalCost / quantity : Number.NaN;
    }

    // Without a cost currency column, the rate applies to every cost
    const costCurrency = mappings.costCurrency
      ? cell(row, mappings.costCurrency)?.toUpperCase() || null
      : null;
    let rate: number | null = costRate ?? 1;
    if (mappings.costCurrency) {
      rate =
        costCurrency == null || costCurrency === accountCurrency ? 1 : costRate;
    }
    if (
      isInAccountCurrency &&
      costCurrency != null &&
      costCurrency !== accountCurrency
    ) {
      costCurrencies.add(costCurrency);
    }
    // Left for the user to enter
    if (rate == null) {
      averageCost = null;
    }

    const exchangeText = cell(row, mappings.exchange)?.toUpperCase();
    positions.push({
      row: index,
      symbol,
      ...(exchangeText &&
        EXCHANGE_NAMES[exchangeText] && {
          exchange: EXCHANGE_NAMES[exchangeText],
        }),
      quantity: quantity ?? Number.NaN,
      averageCost:
        averageCost != null && rate != null ? averageCost * rate : null,
      price,
      currency: rowCurrency,
      name: cell(row, mappings.name) || null,
    });
  });

  return {
    positions,
    cash,
    costCurrencies: [...costCurrencies],
    asOfDate: getAsOfDate(rows),
  };
}

// A row of cash rather than a security: "Cash", or a currency code like "CAD"
// in its own currency or the account's, at a price of 1 if it has one. A
// ticker that happens to be a currency code has a different price.
function isCashRow(
  symbol: string,
  rowCurrency: string | null,
  price: number | null,
  accountCurrency: string,
): boolean {
  const upper = symbol.toUpperCase();
  if (/^CASH\b/.test(upper)) {
    return true;
  }
  return (
    /^[A-Z]{3}$/.test(upper) &&
    (upper === rowCurrency || upper === accountCurrency) &&
    (price == null || price === 1)
  );
}

const AS_OF_DATE = /\bas (?:of|at)\b\D*?(\d{4})[-/](\d{2})[-/](\d{2})/i;

// A date the file gives for its holdings, as in "As of 2026-12-11 14:43"
function getAsOfDate(rows: HoldingsFileRow[]): string | null {
  for (const row of rows) {
    for (const value of Object.values(row)) {
      const match = typeof value === 'string' ? value.match(AS_OF_DATE) : null;
      if (match) {
        return `${match[1]}-${match[2]}-${match[3]}`;
      }
    }
  }
  return null;
}
