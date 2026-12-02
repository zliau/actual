import { app as accountsApp } from '#server/accounts/app';
import * as db from '#server/db';
import { loadMappings } from '#server/db/mappings';
import { app } from '#server/investments/app';
import type { ActivityChange, ImportActivity } from '#types/models';

import { suggestDividend } from './dividends';

beforeEach(async () => {
  await global.emptyDatabase()();
  await loadMappings();
});

async function setUp() {
  const account = await accountsApp.handlers['account-create']({
    name: 'Brokerage',
    currency: 'USD',
    investment: true,
  });
  return account;
}

function preview(account: string, activities: ImportActivity[]) {
  return app.handlers['investment-activity-preview']({ account, activities });
}

// Applies the suggested change of each row
async function importLines(account: string, activities: ImportActivity[]) {
  const { rows } = await preview(account, activities);
  const changes = rows.flatMap(row =>
    row.isSuggested && row.change ? [row.change] : [],
  );
  return app.handlers['investment-activity-apply']({ account, changes });
}

async function getTransactions(account: string) {
  return db.all<{
    amount: number;
    notes: string | null;
    financial_id: string | null;
    investment_type: string | null;
  }>(
    `SELECT amount, notes, financial_id, investment_type FROM transactions
     WHERE acct = ? AND tombstone = 0 AND IFNULL(investment_type, '') != 'market-value'
     ORDER BY date, sort_order`,
    [account],
  );
}

const lines: ImportActivity[] = [
  { date: '2016-10-03', kind: 'deposit', amount: 500000 },
  {
    date: '2016-10-04',
    kind: 'buy',
    symbol: 'AAPL',
    name: 'Apple',
    quantity: 10,
    price: 100,
    amount: -100500,
  },
  { date: '2016-11-15', kind: 'dividend', symbol: 'AAPL', amount: 570 },
  { date: '2016-11-30', kind: 'interest', amount: 12 },
];

describe('importing activity', () => {
  it('records the lines as trades and cash, each with its id', async () => {
    const account = await setUp();
    const { rows } = await preview(account, lines);
    expect(rows.map(row => [row.status, row.isSuggested])).toEqual([
      ['deposit', false],
      ['new', true],
      ['new', true],
      ['new', true],
    ]);

    // The deposit is new cash here, so it's ticked
    const changes = rows.flatMap(row => (row.change ? [row.change] : []));
    const result = await app.handlers['investment-activity-apply']({
      account,
      changes,
    });
    expect(result.trades).toHaveLength(2);
    expect(result.transactions).toHaveLength(2);

    const holdings = await app.handlers['holdings-get']({ account });
    expect(holdings.holdings[0]).toMatchObject({
      symbol: 'AAPL',
      quantity: 10,
      costBasis: 100500,
    });
    const transactions = await getTransactions(account);
    expect(transactions.map(({ amount, notes }) => [amount, notes])).toEqual([
      [500000, 'Deposit'],
      [-100500, 'Buy 10 AAPL @ 100'],
      [570, 'Dividend AAPL'],
      [12, 'Interest'],
    ]);
    expect(transactions.every(row => row.financial_id != null)).toBe(true);
  });

  it('skips lines imported before', async () => {
    const account = await setUp();
    await importLines(account, lines);

    const { rows } = await preview(account, lines);
    expect(rows.map(row => row.status)).toEqual([
      // The deposit wasn't ticked, so it's still waiting
      'deposit',
      'imported',
      'imported',
      'imported',
    ]);
  });

  it('refuses to import a line twice', async () => {
    const account = await setUp();
    const { rows } = await preview(account, lines.slice(1, 2));
    const change = rows[0].change as ActivityChange;
    await app.handlers['investment-activity-apply']({
      account,
      changes: [change],
    });
    await expect(
      app.handlers['investment-activity-apply']({ account, changes: [change] }),
    ).rejects.toThrow('already imported');
  });

  it('gives a trade entered by hand the line id, once', async () => {
    const account = await setUp();
    const security = await app.handlers['security-create']({
      symbol: 'AAPL',
      exchange: 'US',
    });
    await app.handlers['trade-create']({
      account,
      security,
      date: '2016-10-06',
      type: 'buy',
      quantity: 10,
      price: 100,
      fee: 500,
    });

    const { rows } = await preview(account, lines.slice(1, 2));
    expect(rows[0]).toMatchObject({
      status: 'matched',
      change: { action: 'link' },
    });
    await importLines(account, lines.slice(1, 2));
    expect(
      (await getTransactions(account)).map(row => row.financial_id),
    ).toEqual([rows[0].importedId]);
    const again = await preview(account, lines.slice(1, 2));
    expect(again.rows[0].status).toBe('imported');
  });

  it('keeps deleted lines deleted unless the account reimports them', async () => {
    const account = await setUp();
    await importLines(account, lines.slice(3));
    const [interest] = await db.all<{ id: string }>(
      'SELECT id FROM transactions WHERE acct = ? AND tombstone = 0',
      [account],
    );
    await db.deleteTransaction({ id: interest.id });

    // Reimporting deleted transactions is the default, as for other imports
    expect((await preview(account, lines.slice(3))).rows[0].status).toBe('new');

    await db.insert('preferences', {
      id: `sync-reimport-deleted-${account}`,
      value: 'false',
    });
    expect((await preview(account, lines.slice(3))).rows[0].status).toBe(
      'imported',
    );
  });

  it('compares shares moved in with what the account held that day', async () => {
    const account = await setUp();
    await importLines(account, lines.slice(1, 2));
    const { rows } = await preview(account, [
      { date: '2016-10-10', kind: 'shares-in', symbol: 'AAPL', quantity: 10 },
      { date: '2016-10-10', kind: 'shares-in', symbol: 'MSFT', quantity: 3 },
      { date: '2016-10-01', kind: 'shares-in', symbol: 'AAPL', quantity: 10 },
    ]);
    expect(
      rows.map(row => [
        row.status,
        row.change?.action === 'trade' && row.change.quantity,
      ]),
    ).toEqual([
      ['held', 10],
      ['new', 3],
      // Before the buy, so the shares are missing then
      ['new', 10],
    ]);
  });

  it('needs a cost and a price for shares added', async () => {
    const account = await setUp();
    const { rows } = await preview(account, [
      { date: '2016-10-10', kind: 'shares-in', symbol: 'MSFT', quantity: 3 },
    ]);
    const change = rows[0].change as Extract<
      ActivityChange,
      { action: 'trade' }
    >;
    await expect(
      app.handlers['investment-activity-apply']({ account, changes: [change] }),
    ).rejects.toThrow('trade price must be a positive number');
    await expect(
      app.handlers['investment-activity-apply']({
        account,
        changes: [{ ...change, price: 50 }],
      }),
    ).rejects.toThrow('adjust-in amount');

    await app.handlers['investment-activity-apply']({
      account,
      changes: [{ ...change, price: 50, amount: 13500 }],
    });
    const holdings = await app.handlers['holdings-get']({ account });
    expect(holdings.holdings[0]).toMatchObject({
      symbol: 'MSFT',
      quantity: 3,
      costBasis: 13500,
    });
  });

  it('leaves a sell of shares not held unticked, and refuses it if ticked', async () => {
    const account = await setUp();
    const lines: ImportActivity[] = [
      { date: '2016-10-03', kind: 'interest', amount: 12 },
      {
        date: '2016-10-04',
        kind: 'sell',
        symbol: 'AAPL',
        quantity: 1,
        price: 100,
      },
    ];
    const { rows } = await preview(account, lines);
    expect(rows[1]).toMatchObject({
      status: 'new',
      reason: 'more-than-held',
      isSuggested: false,
    });

    const changes = rows.flatMap(row => (row.change ? [row.change] : []));
    await expect(
      app.handlers['investment-activity-apply']({ account, changes }),
    ).rejects.toThrow('more AAPL shares than are held');
    expect(await getTransactions(account)).toEqual([]);
  });

  it('flags lines a holdings import already counted', async () => {
    const account = await setUp();
    await app.handlers['holdings-reconcile-apply']({
      account,
      date: '2016-10-10',
      changes: [
        {
          symbol: 'AAPL',
          type: 'adjust-in',
          quantity: 10,
          price: 100,
          amount: 100000,
        },
      ],
    });
    const { rows } = await preview(account, [
      {
        date: '2016-10-04',
        kind: 'buy',
        symbol: 'AAPL',
        quantity: 4,
        price: 100,
        amount: -40000,
      },
      {
        date: '2016-10-05',
        kind: 'buy',
        symbol: 'AAPL',
        quantity: 6,
        price: 100,
        amount: -60000,
      },
      {
        date: '2016-10-12',
        kind: 'buy',
        symbol: 'AAPL',
        quantity: 1,
        price: 100,
        amount: -10000,
      },
    ]);
    expect(rows.map(row => [row.status, row.reason, row.isSuggested])).toEqual([
      ['possible', 'adjusted', false],
      ['possible', 'adjusted', false],
      ['new', undefined, true],
    ]);
  });

  it('flags trades whose cash is already a plain transaction', async () => {
    const account = await setUp();
    await db.insertTransaction({
      account,
      amount: -40000,
      date: '2016-10-05',
      notes: 'Diy Buy AAPL',
    });
    const { rows } = await preview(account, [
      {
        date: '2016-10-04',
        kind: 'buy',
        symbol: 'AAPL',
        quantity: 4,
        price: 100,
        amount: -40000,
      },
    ]);
    expect(rows[0]).toMatchObject({
      status: 'possible',
      reason: 'cash-recorded',
      isSuggested: false,
      match: { notes: 'Diy Buy AAPL', date: '2016-10-05' },
    });
  });

  it('records options as trades of their shares', async () => {
    const account = await setUp();
    await importLines(account, [
      {
        date: '2016-10-04',
        kind: 'buy',
        symbol: 'MU    170120C00025000',
        name: 'MICRON TECHNOLOGY',
        quantity: 1,
        price: 2,
        amount: -20065,
      },
    ]);
    expect(await getTransactions(account)).toMatchObject([
      { amount: -20065, notes: 'Buy 1 MU 2017-01-20 25 call @ 2' },
    ]);
    const { holdings } = await app.handlers['holdings-get']({ account });
    expect(holdings[0]).toMatchObject({
      symbol: 'MU170120C00025000',
      name: 'MU 2017-01-20 25 call',
      quantity: 100,
      costBasis: 20065,
    });
  });

  it('marks a dividend suggestion as recorded', async () => {
    const account = await setUp();
    await importLines(account, lines.slice(1, 2));
    const security = 'US-AAPL';
    await suggestDividend({ security, date: '2016-11-01', perShare: 0.57 });
    await suggestDividend({ security, date: '2016-12-01', perShare: 0.57 });

    await importLines(account, lines.slice(2, 3));
    const suggestions = await db.all<{ date: number; status: string }>(
      'SELECT date, status FROM dividend_suggestions ORDER BY date',
    );
    expect(suggestions.map(row => row.status)).toEqual([
      'recorded',
      // Its ex-date is after the dividend was paid
      'suggested',
    ]);
  });
});
