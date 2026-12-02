// The parts of the schema for account currencies and exchange rates, spread
// into the schema in index.ts
import type { SchemaConfig } from '#server/aql/compiler';

type ViewFields = (fields: Record<string, string>) => string;

function f(type: string, opts?: Record<string, unknown>) {
  return { type, ...opts };
}

const MAIN_CURRENCY_SQL = `(SELECT value FROM preferences WHERE id = 'defaultCurrencyCode')`;

export const transactionCurrencyFields = {
  converted_amount: f('integer'),
  // Only in the views: the converted amount, or the amount when the account
  // uses the main currency or no rate is known. Sum this for totals in the
  // main currency.
  main_amount: f('integer'),
};

export const accountCurrencyFields = {
  currency: f('string'),
  // Only in the views: the latest exchange rate from the account's currency
  // to the main currency: 1 when they match, and 0 when no rate is known,
  // since that balance can't be valued and doesn't count towards totals.
  // Multiply balances by this to value them in the main currency.
  latest_rate: f('float'),
};

export const exchangeRatesTable = {
  id: f('id'),
  date: f('date', { required: true }),
  from_currency: f('string', { required: true }),
  to_currency: f('string', { required: true }),
  rate: f('float', { required: true }),
  source: f('string'),
  tombstone: f('boolean'),
};

export function currencyTableDependencies(name: string): string[] {
  // The accounts view looks up exchange rates and the main currency
  if (name === 'accounts') {
    return ['exchange_rates', 'preferences'];
  }
  // Whether an amount counts towards totals depends on the account's
  // currency and the main currency
  if (name === 'transactions') {
    return ['accounts', 'preferences'];
  }
  return [];
}

export const accountViews: NonNullable<SchemaConfig['views']>[string] = {
  v_accounts: (internalFields: ViewFields) => {
    const mainCurrency = MAIN_CURRENCY_SQL;
    const fields = internalFields({
      // Prefer manual rates, then the direct pair, like getExchangeRate.
      // The ORDER BY must not refer to `_`: the SQLite of the browser
      // build fails on outer columns in a subquery's ORDER BY.
      latest_rate: `
        CASE
          WHEN _.currency IS NULL OR _.currency = ${mainCurrency}
            OR NULLIF(${mainCurrency}, '') IS NULL THEN 1
          ELSE IFNULL((
            SELECT CASE WHEN r.from_currency = _.currency THEN r.rate ELSE 1.0 / r.rate END
            FROM exchange_rates r
            WHERE r.tombstone = 0 AND (
              (r.from_currency = _.currency AND r.to_currency = ${mainCurrency}) OR
              (r.from_currency = ${mainCurrency} AND r.to_currency = _.currency)
            )
            ORDER BY r.date DESC, CASE r.source WHEN 'manual' THEN 0 ELSE 1 END,
              r.to_currency = ${mainCurrency} DESC, r.id
            LIMIT 1
          ), 0)
        END
      `,
    });
    return `SELECT ${fields} FROM accounts _`;
  },
};

// Each part of a split is rounded on its own, so a parent adds up its parts to
// always match them
const CONVERTED_AMOUNT_SQL = `
  CASE WHEN _.isParent = 1 THEN (
    SELECT SUM(c.converted_amount) FROM transactions c
    WHERE c.parent_id = _.id AND c.isChild = 1 AND c.tombstone = 0
  ) ELSE _.converted_amount END
`;

// Fields of v_transactions_internal. They need the account joined as `a`.
export const transactionCurrencyViewFields = {
  converted_amount: CONVERTED_AMOUNT_SQL,
  // Without an exchange rate an amount in another currency can't be valued in
  // the main one, so it doesn't count towards totals
  main_amount: `
    COALESCE(
      ${CONVERTED_AMOUNT_SQL},
      CASE WHEN a.currency != NULLIF(${MAIN_CURRENCY_SQL}, '') THEN 0 END,
      _.amount,
      0
    )
  `,
};
