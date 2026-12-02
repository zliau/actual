// Account currencies, exchange rates and the converted amounts stored on
// transactions in accounts that aren't in the main currency
import type * as sqlite from '#platform/server/sqlite';
import { fromDateRepr, toDateRepr } from '#server/models';
import { batchMessages } from '#server/sync';

import type {
  DbAccount,
  DbExchangeRate,
  DbPreference,
  DbTransaction,
} from './types';

import { all, firstSync, update } from './index';

// The fields of a transaction being inserted or updated that its converted
// amount depends on
type TransactionFields = {
  id?: DbTransaction['id'];
  account?: DbAccount['id'];
  amount?: number;
  date?: string;
  transfer_id?: DbTransaction['id'] | null;
  [field: string]: unknown;
};

function toSqlQueryParameters(params: unknown[]) {
  return params.map(() => '?').join(',');
}

// An account without a currency is in the main currency. Store it, so it
// stays in that currency when the main currency changes later.
export async function withAccountCurrency<
  T extends { currency?: string | null },
>(account: T): Promise<T> {
  const currency = account.currency ?? (await getMainCurrency());
  return currency ? { ...account, currency } : account;
}

// Gives accounts without a currency a currency, including closed and deleted
// accounts so reopening them doesn't change their currency. Returns how many
// accounts changed.
export async function setBlankAccountCurrencies(
  currency: string | null,
): Promise<number> {
  if (!currency) {
    return 0;
  }

  const blank = await all<Pick<DbAccount, 'id'>>(
    'SELECT id FROM accounts WHERE currency IS NULL',
  );
  if (blank.length === 0) {
    return 0;
  }

  await batchMessages(async () => {
    for (const { id } of blank) {
      await update('accounts', { id, currency });
    }
  });
  return blank.length;
}

// The budget's main currency, or null when none is chosen
export async function getMainCurrency(): Promise<string | null> {
  return getMainCurrencySync();
}

function getMainCurrencySync(): string | null {
  const row = firstSync<Pick<DbPreference, 'value'>>(
    'SELECT value FROM preferences WHERE id = ?',
    ['defaultCurrencyCode'],
  );
  return row?.value || null;
}

// Returns how many units of `toCurrency` one unit of `fromCurrency` is worth
// on `date`, using the latest rate stored on or before that day, or the
// earliest one after it when there is none before. A rate stored for the
// opposite direction is inverted. Returns null when no rate is known.
export async function getExchangeRate(
  fromCurrency: string,
  toCurrency: string,
  date: string,
): Promise<number | null> {
  return getExchangeRateSync(fromCurrency, toCurrency, date);
}

function getExchangeRateSync(
  fromCurrency: string,
  toCurrency: string,
  date: string,
): number | null {
  if (fromCurrency === toCurrency) {
    return 1;
  }

  const row = firstSync<Pick<DbExchangeRate, 'from_currency' | 'rate'>>(
    `SELECT from_currency, rate FROM exchange_rates
     WHERE tombstone = 0
       AND ((from_currency = ? AND to_currency = ?)
         OR (from_currency = ? AND to_currency = ?))
     ORDER BY date > ?,
       CASE WHEN date <= ? THEN -date ELSE date END,
       CASE source WHEN 'manual' THEN 0 ELSE 1 END,
       from_currency = ? DESC,
       id
     LIMIT 1`,
    [
      fromCurrency,
      toCurrency,
      toCurrency,
      fromCurrency,
      toDateRepr(date),
      toDateRepr(date),
      fromCurrency,
    ],
  );

  if (!row) {
    return null;
  }
  return row.from_currency === fromCurrency ? row.rate : 1 / row.rate;
}

type TransferSide = {
  amount: DbTransaction['amount'];
  currency: DbAccount['currency'];
};

// The amount of a transaction in the main currency, or null when its account
// already uses the main currency or no exchange rate is known. A transfer
// with an account in the main currency was converted at the amount the other
// side received, so it uses that instead of the rate and the two sides cancel
// out in totals.
function convertAmount({
  currency,
  amount,
  date,
  transfer,
  mainCurrency,
  getRate = getExchangeRateSync,
}: {
  currency: DbAccount['currency'];
  amount: number;
  date: string;
  transfer: TransferSide | null;
  mainCurrency: string | null;
  getRate?: typeof getExchangeRateSync;
}): number | null {
  if (!currency || !mainCurrency || currency === mainCurrency) {
    return null;
  }

  if (transfer && (transfer.currency ?? mainCurrency) === mainCurrency) {
    return -transfer.amount;
  }

  const rate = getRate(currency, mainCurrency, date);
  return rate == null ? null : Math.round(amount * rate);
}

function getConvertedAmount({
  account,
  amount,
  date,
  transferId,
}: {
  account: DbAccount['id'] | undefined;
  amount: number | undefined;
  date: string | undefined;
  transferId: DbTransaction['id'] | null | undefined;
}): number | null {
  if (account == null || amount == null || date == null) {
    return null;
  }

  const row = firstSync<Pick<DbAccount, 'currency'>>(
    'SELECT currency FROM accounts WHERE id = ?',
    [account],
  );
  const transfer = transferId
    ? firstSync<TransferSide>(
        `SELECT t.amount, a.currency FROM transactions t
         JOIN accounts a ON a.id = t.acct
         WHERE t.id = ? AND t.tombstone = 0`,
        [transferId],
      )
    : null;

  return convertAmount({
    currency: row?.currency ?? null,
    amount,
    date,
    transfer: transfer ?? null,
    mainCurrency: getMainCurrencySync(),
  });
}

// Recalculates the converted amount of one transaction, for example when the
// other side of its transfer changed
export async function refreshConvertedAmount(
  id: DbTransaction['id'],
): Promise<void> {
  const current = firstSync<
    Pick<
      DbTransaction,
      'acct' | 'amount' | 'date' | 'transferred_id' | 'converted_amount'
    >
  >(
    'SELECT acct, amount, date, transferred_id, converted_amount FROM transactions WHERE id = ?',
    [id],
  );
  if (!current) {
    return;
  }

  const convertedAmount = getConvertedAmount({
    account: current.acct,
    amount: current.amount,
    date: fromDateRepr(current.date),
    transferId: current.transferred_id,
  });
  if (convertedAmount !== (current.converted_amount ?? null)) {
    await update('transactions', { id, converted_amount: convertedAmount });
  }
}

// Recalculates the stored converted amounts of transactions in foreign
// currency accounts, for example after a rate or an account's currency
// changed. Limit it to accounts in `currencies` and to days from `start`.
// `accountIds` also covers transfers with those accounts, whose conversion
// depends on the other side.
export async function updateConvertedAmounts({
  accountIds,
  currencies,
  start,
}: {
  accountIds?: Array<DbAccount['id']>;
  currencies?: string[];
  start?: string;
} = {}): Promise<number> {
  const conditions = ['t.tombstone = 0'];
  const params: sqlite.SqlParam[] = [];
  if (accountIds) {
    const ids = toSqlQueryParameters(accountIds);
    conditions.push(`(t.acct IN (${ids}) OR c.acct IN (${ids}))`);
    params.push(...accountIds, ...accountIds);
  }
  if (currencies) {
    conditions.push(`a.currency IN (${toSqlQueryParameters(currencies)})`);
    params.push(...currencies);
  }
  if (start) {
    conditions.push('t.date >= ?');
    params.push(toDateRepr(start));
  }

  const transactions = await all<
    Pick<DbTransaction, 'id' | 'amount' | 'date' | 'converted_amount'> & {
      currency: DbAccount['currency'];
      transfer_amount: DbTransaction['amount'] | null;
      transfer_currency: DbAccount['currency'];
      has_transfer: number;
    }
  >(
    `SELECT t.id, t.amount, t.date, t.converted_amount, a.currency,
       c.amount AS transfer_amount, ca.currency AS transfer_currency,
       c.id IS NOT NULL AS has_transfer
     FROM transactions t
     JOIN accounts a ON a.id = t.acct
     LEFT JOIN transactions c ON c.id = t.transferred_id AND c.tombstone = 0
     LEFT JOIN accounts ca ON ca.id = c.acct
     WHERE ${conditions.join(' AND ')}`,
    params,
  );

  const mainCurrency = await getMainCurrency();
  let count = 0;

  // Many transactions share a currency and day, so look each rate up once
  const rates = new Map<string, number | null>();
  const lookUpRate = (from: string, to: string, date: string) => {
    const key = `${from}|${to}|${date}`;
    if (!rates.has(key)) {
      rates.set(key, getExchangeRateSync(from, to, date));
    }
    return rates.get(key) ?? null;
  };

  await batchMessages(async () => {
    for (const transaction of transactions) {
      const convertedAmount = convertAmount({
        currency: transaction.currency,
        amount: transaction.amount,
        date: fromDateRepr(transaction.date),
        transfer: transaction.has_transfer
          ? {
              amount: transaction.transfer_amount ?? 0,
              currency: transaction.transfer_currency,
            }
          : null,
        mainCurrency,
        getRate: lookUpRate,
      });

      if (convertedAmount !== (transaction.converted_amount ?? null)) {
        await update('transactions', {
          id: transaction.id,
          converted_amount: convertedAmount,
        });
        count++;
      }
    }
  });

  return count;
}

// The converted amount is always derived from the amount, date and account,
// so a copied transaction can't carry a stale one. It is looked up
// synchronously so the insert is queued immediately, like any other insert
// in a batch.
export function withConvertedAmount(transaction: TransactionFields) {
  const { main_amount: _mainAmount, ...fields } = transaction;
  return {
    ...fields,
    converted_amount: getConvertedAmount({
      account: transaction.account,
      amount: transaction.amount,
      date: transaction.date,
      transferId: transaction.transfer_id,
    }),
  };
}

// Recalculates the converted amount when an update changes what it depends on
export function withUpdatedConvertedAmount(
  transaction: TransactionFields & { id: DbTransaction['id'] },
): TransactionFields {
  const {
    converted_amount: _convertedAmount,
    main_amount: _mainAmount,
    ...fields
  } = transaction;
  if (
    fields.amount === undefined &&
    fields.date === undefined &&
    fields.account === undefined &&
    fields.transfer_id === undefined
  ) {
    return fields;
  }

  const current = firstSync<
    Pick<DbTransaction, 'acct' | 'amount' | 'date' | 'transferred_id'>
  >(
    'SELECT acct, amount, date, transferred_id FROM transactions WHERE id = ?',
    [fields.id],
  );
  return {
    ...fields,
    converted_amount: getConvertedAmount({
      account: fields.account ?? current?.acct,
      amount: fields.amount ?? current?.amount,
      date:
        fields.date ??
        (current?.date != null ? fromDateRepr(current.date) : undefined),
      transferId:
        fields.transfer_id !== undefined
          ? fields.transfer_id
          : current?.transferred_id,
    }),
  };
}
