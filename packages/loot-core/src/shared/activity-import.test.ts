import { describe, expect, it } from 'vitest';

import type { ImportActivity } from '#types/models';

import {
  getActivityRows,
  getImportedIds,
  getTradeFee,
} from './activity-import';
import type { ExistingCash, ExistingTrade } from './activity-import';
import { parseOptionSymbol } from './option-symbols';

function getRows(
  activities: ImportActivity[],
  {
    importedIds = [],
    trades = [],
    cash = [],
    held = {},
    closes = {},
  }: {
    importedIds?: string[];
    trades?: ExistingTrade[];
    cash?: ExistingCash[];
    held?: Record<string, number>;
    closes?: Record<string, number>;
  } = {},
) {
  return getActivityRows(activities, {
    exchange: 'US',
    currency: 'USD',
    importedIds: new Set(importedIds),
    trades,
    cash,
    getHeld: symbol => held[symbol] ?? 0,
    getClose: symbol => closes[symbol] ?? null,
  });
}

function handTrade(fields: Partial<ExistingTrade>): ExistingTrade {
  return {
    type: 'buy',
    date: '2026-12-04',
    quantity: 10,
    price: 100,
    symbol: 'AAPL',
    transaction: 'tx-1',
    importedId: null,
    amount: -100000,
    notes: 'Buy 10 AAPL @ 100',
    ...fields,
  };
}

const buy: ImportActivity = {
  date: '2026-12-04',
  kind: 'buy',
  symbol: 'AAPL',
  quantity: 10,
  price: 100,
  amount: -100500,
};

describe('parseOptionSymbol', () => {
  it('reads OCC symbols, padded or not', () => {
    const contract = {
      underlying: 'MU',
      expiry: '2027-01-15',
      right: 'call',
      strike: 840,
      multiplier: 100,
    };
    expect(parseOptionSymbol('MU    270115C00840000')).toEqual(contract);
    expect(parseOptionSymbol('mu270115c00840000')).toEqual(contract);
    expect(parseOptionSymbol('SPY 261218P00512500')).toMatchObject({
      right: 'put',
      strike: 512.5,
    });
  });

  it('leaves other symbols alone', () => {
    expect(parseOptionSymbol('AAPL')).toBeNull();
    expect(parseOptionSymbol('BRK.B')).toBeNull();
    expect(parseOptionSymbol('MU 271315C00840000')).toBeNull();
  });
});

describe('getImportedIds', () => {
  it('uses the broker id, or makes one that ignores signs and spacing', () => {
    expect(
      getImportedIds([
        { ...buy, id: ' T-123 ' },
        buy,
        { ...buy, symbol: ' aapl', quantity: -10, amount: 100500 },
      ]),
    ).toEqual([
      'T-123',
      'activity|2026-12-04|buy|AAPL|10|100500#1',
      'activity|2026-12-04|buy|AAPL|10|100500#2',
    ]);
  });

  it('numbers lines that are the same, whatever the order', () => {
    const sell = { ...buy, kind: 'sell' as const };
    const ids = getImportedIds([buy, sell, buy]);
    expect(ids[0]).toMatch(/#1$/);
    expect(ids[1]).toMatch(/#1$/);
    expect(ids[2]).toMatch(/#2$/);
  });
});

describe('getTradeFee', () => {
  it('is the difference between the cash and the shares at their price', () => {
    expect(
      getTradeFee({
        kind: 'buy',
        quantity: 100,
        price: 30,
        amount: -300090,
        fee: null,
      }),
    ).toBe(90);
    expect(
      getTradeFee({
        kind: 'sell',
        quantity: 100,
        price: 37.94,
        amount: 379302,
        fee: null,
      }),
    ).toBe(98);
  });

  it('uses a fee given, and ignores rounding and negative differences', () => {
    const line = { kind: 'buy' as const, quantity: 3, price: 33.333 };
    expect(getTradeFee({ ...line, amount: -9999, fee: -499 })).toBe(499);
    expect(getTradeFee({ ...line, amount: -9999.6, fee: null })).toBe(0);
    expect(getTradeFee({ ...line, amount: -9000, fee: null })).toBe(0);
  });
});

describe('getActivityRows', () => {
  it('suggests a trade for a line not in Actual, with its fee', () => {
    const [row] = getRows([buy]);
    expect(row).toMatchObject({
      status: 'new',
      isSuggested: true,
      amount: -100500,
      change: {
        action: 'trade',
        type: 'buy',
        symbol: 'AAPL',
        quantity: 10,
        price: 100,
        fee: 500,
      },
    });
  });

  it('works out the price from the cash when there is none', () => {
    const [row] = getRows([{ ...buy, price: null, amount: -100500, fee: 500 }]);
    expect(row.change).toMatchObject({ price: 100, fee: 500 });
  });

  it('skips a line already imported', () => {
    const [id] = getImportedIds([buy]);
    const [row] = getRows([buy], { importedIds: [id] });
    expect(row).toMatchObject({ status: 'imported', change: null });
  });

  it('links a trade entered by hand that matches exactly', () => {
    const [row] = getRows([{ ...buy, date: '2026-12-06' }], {
      trades: [handTrade({})],
    });
    expect(row).toMatchObject({
      status: 'matched',
      isSuggested: true,
      match: { transaction: 'tx-1', date: '2026-12-04' },
      change: { action: 'link', transaction: 'tx-1' },
    });
  });

  it('matches each trade once, nearest first', () => {
    const rows = getRows([buy, { ...buy, date: '2026-12-01' }], {
      trades: [
        handTrade({ transaction: 'tx-far', date: '2026-11-28' }),
        handTrade({ transaction: 'tx-near', date: '2026-12-05' }),
      ],
    });
    expect(rows.map(row => [row.status, row.match?.transaction])).toEqual([
      ['matched', 'tx-near'],
      ['matched', 'tx-far'],
    ]);
  });

  it('leaves trades more than a week away alone', () => {
    const [row] = getRows([buy], {
      trades: [handTrade({ date: '2026-11-26' })],
    });
    expect(row.status).toBe('new');
  });

  it('shows a likely match unticked instead of linking it', () => {
    // A split-adjusted restatement: four times the shares at a quarter of the
    // price, for the same cash, of a trade imported before
    const [row] = getRows(
      [{ ...buy, quantity: 40, price: 25, amount: -100000 }],
      {
        trades: [handTrade({ importedId: 'activity|old#1' })],
      },
    );
    expect(row).toMatchObject({
      status: 'possible',
      isSuggested: false,
      match: { transaction: 'tx-1' },
      change: { action: 'trade', quantity: 40 },
    });
  });

  it('records options as trades, counted in shares', () => {
    const rows = getRows([
      {
        date: '2026-12-04',
        kind: 'buy',
        symbol: 'MU    270115C00840000',
        quantity: 1,
        price: 30,
        amount: -300090,
      },
      {
        date: '2026-12-04',
        kind: 'sell',
        symbol: 'MU    270115C00840000',
        quantity: -1,
        price: 37.94,
        amount: 379302,
      },
    ]);
    expect(
      rows.map(({ status, instrument, change }) => ({
        status,
        type: instrument.type,
        change,
      })),
    ).toEqual([
      {
        status: 'new',
        type: 'option',
        change: expect.objectContaining({
          action: 'trade',
          type: 'buy',
          symbol: 'MU270115C00840000',
          quantity: 100,
          price: 30,
          fee: 90,
        }),
      },
      {
        status: 'new',
        type: 'option',
        change: expect.objectContaining({
          action: 'trade',
          type: 'sell',
          symbol: 'MU270115C00840000',
          quantity: 100,
          price: 37.94,
          fee: 98,
        }),
      },
    ]);
  });

  it('turns an option price per contract into one per share', () => {
    const option = {
      date: '2026-12-04',
      kind: 'buy' as const,
      symbol: 'MU270115C00840000',
      quantity: 1,
      amount: -300090,
    };
    const [perContract, perShare] = getRows([
      { ...option, price: 3000 },
      { ...option, price: 30 },
    ]);
    for (const row of [perContract, perShare]) {
      expect(row.change).toMatchObject({ quantity: 100, price: 30, fee: 90 });
    }
  });

  it('flags every line an adjustment on or after it counts', () => {
    const adjustment = handTrade({
      type: 'adjust-in',
      date: '2026-12-10',
      quantity: 15,
      transaction: 'adjusted',
    });
    const rows = getRows(
      [
        { ...buy, quantity: 5, amount: -50000 },
        { ...buy, quantity: 10, amount: -100000 },
        {
          ...buy,
          kind: 'sell',
          date: '2026-12-11',
          quantity: 1,
          amount: 10000,
        },
      ],
      { trades: [adjustment], held: { AAPL: 15 } },
    );
    expect(rows.map(row => [row.status, row.reason])).toEqual([
      ['possible', 'adjusted'],
      ['possible', 'adjusted'],
      ['new', undefined],
    ]);
  });

  it('flags a sell of more than is held, counting earlier lines', () => {
    const rows = getRows([
      { ...buy, quantity: 5, amount: -50000 },
      { ...buy, kind: 'sell', quantity: 5, amount: 50000 },
      { ...buy, kind: 'sell', quantity: 1, amount: 10000 },
    ]);
    expect(rows.map(row => [row.reason, row.isSuggested])).toEqual([
      [undefined, true],
      [undefined, true],
      ['more-than-held', false],
    ]);
  });

  it('matches each plain transaction to one trade only', () => {
    const rows = getRows([buy, buy], {
      cash: [
        {
          transaction: 'cash',
          date: '2026-12-04',
          amount: -100500,
          importedId: null,
          notes: 'Diy Buy',
        },
      ],
    });
    expect(rows.map(row => [row.status, row.reason])).toEqual([
      ['possible', 'cash-recorded'],
      ['new', undefined],
    ]);
  });

  it('moves contracts in like shares', () => {
    const [row] = getRows(
      [
        {
          date: '2026-11-24',
          kind: 'shares-in',
          symbol: 'MU 2027-01-15 840 call',
          quantity: 2,
        },
      ],
      { held: { MU270115C00840000: 100 } },
    );
    expect(row).toMatchObject({
      status: 'new',
      change: { type: 'adjust-in', symbol: 'MU270115C00840000', quantity: 100 },
    });
  });

  it('leaves options out of an account outside the US', () => {
    const [row] = getActivityRows([{ ...buy, symbol: 'MU270115C00840000' }], {
      exchange: 'TSX',
      currency: 'CAD',
      importedIds: new Set(),
      trades: [],
      cash: [],
      getHeld: () => 0,
      getClose: () => null,
    });
    expect(row).toMatchObject({ status: 'other-currency' });
  });

  it('leaves out lines in another currency or exchange', () => {
    const rows = getRows([
      { ...buy, currency: 'CAD' },
      { ...buy, symbol: 'XGRO:CA' },
      { ...buy, currency: 'usd' },
    ]);
    expect(rows.map(row => [row.status, row.problem])).toEqual([
      ['other-currency', 'another currency'],
      ['other-currency', 'another exchange'],
      ['new', undefined],
    ]);
  });

  it('says why a line cannot be used', () => {
    const rows = getRows([
      { ...buy, symbol: '' },
      { ...buy, quantity: 0 },
      { ...buy, date: '12/04/2026' },
      { ...buy, price: null, amount: null },
      { date: '2026-12-04', kind: 'interest', amount: null },
      {
        date: '2026-12-04',
        kind: 'dividend',
        symbol: 'MU 270115C00840000',
        amount: 100,
      },
    ]);
    expect(rows.map(row => [row.status, row.problem])).toEqual([
      ['invalid', 'no symbol'],
      ['invalid', 'no quantity'],
      ['invalid', 'no valid date'],
      ['invalid', 'no price or amount'],
      ['invalid', 'no amount'],
      ['unsupported', 'options are only bought, sold or moved'],
    ]);
  });

  describe('shares moved in or out', () => {
    const sharesIn: ImportActivity = {
      date: '2026-11-24',
      kind: 'shares-in',
      symbol: 'GPCR',
      quantity: 100,
      price: 0,
      amount: 0,
    };

    it('changes nothing when the account already holds the shares', () => {
      const [row] = getRows([sharesIn], { held: { GPCR: 100 } });
      expect(row).toMatchObject({
        status: 'held',
        isSuggested: false,
        change: { type: 'adjust-in', quantity: 100 },
      });
    });

    it('adds only the missing shares, with a cost to fill in', () => {
      const [row] = getRows([sharesIn], {
        held: { GPCR: 40 },
        closes: { GPCR: 20 },
      });
      expect(row).toMatchObject({
        status: 'new',
        isSuggested: true,
        change: {
          type: 'adjust-in',
          quantity: 60,
          price: 20,
          amount: null,
        },
      });
    });

    it('takes the cost from the line, for the shares added', () => {
      const [row] = getRows([{ ...sharesIn, amount: 200000 }], {
        held: { GPCR: 50 },
      });
      expect(row.change).toMatchObject({
        quantity: 50,
        price: null,
        amount: 100000,
      });
    });

    it('counts shares the file buys before they move', () => {
      const rows = getRows([
        { ...sharesIn, date: '2026-11-25' },
        {
          ...buy,
          symbol: 'GPCR',
          date: '2026-11-20',
          quantity: 100,
          price: 20,
          amount: -200000,
        },
      ]);
      expect(rows.map(row => row.status)).toEqual(['held', 'new']);
    });

    it('waits to be ticked to remove shares moved out', () => {
      const [row] = getRows([{ ...sharesIn, kind: 'shares-out' }], {
        held: { GPCR: 30 },
      });
      expect(row).toMatchObject({
        status: 'held',
        isSuggested: false,
        change: { type: 'adjust-out', quantity: 30 },
      });
    });
  });

  describe('cash', () => {
    const deposit: ImportActivity = {
      date: '2026-11-23',
      kind: 'deposit',
      amount: 2434034,
      description: 'CSH TRANSFER',
    };

    it('waits to be ticked for a deposit that matches nothing', () => {
      const [row] = getRows([deposit]);
      expect(row).toMatchObject({
        status: 'deposit',
        isSuggested: false,
        amount: 2434034,
        change: { action: 'cash', amount: 2434034, notes: 'CSH TRANSFER' },
      });
    });

    it('links a transaction with the same amount near the date', () => {
      const [row] = getRows([deposit], {
        cash: [
          {
            transaction: 'cash-1',
            date: '2026-11-20',
            amount: 2434034,
            importedId: null,
            notes: null,
          },
        ],
      });
      expect(row).toMatchObject({
        status: 'matched',
        change: { action: 'link', transaction: 'cash-1' },
      });
    });

    it('suggests interest and fees, with their sign', () => {
      const rows = getRows([
        { date: '2026-11-30', kind: 'interest', amount: -123 },
        { date: '2026-11-30', kind: 'fee', amount: 500 },
      ]);
      expect(
        rows.map(row => [row.status, row.isSuggested, row.amount]),
      ).toEqual([
        ['new', true, 123],
        ['new', true, -500],
      ]);
      expect(rows[0].change).toMatchObject({ notes: 'Interest' });
    });
  });

  it('matches a dividend by its amount', () => {
    const dividend: ImportActivity = {
      date: '2026-12-01',
      kind: 'dividend',
      symbol: 'AAPL',
      amount: 2600,
    };
    const trade = handTrade({
      type: 'dividend',
      quantity: 0,
      price: 0,
      amount: 2600,
      date: '2026-12-02',
    });
    expect(getRows([dividend], { trades: [trade] })[0].status).toBe('matched');
    expect(
      getRows([{ ...dividend, amount: 2610 }], { trades: [trade] })[0].status,
    ).toBe('possible');
  });
});
