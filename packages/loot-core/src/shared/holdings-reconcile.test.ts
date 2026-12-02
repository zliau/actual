import { describe, expect, it } from 'vitest';

import { getReconcileRows, parsePositionSymbol } from './holdings-reconcile';

describe('parsePositionSymbol', () => {
  it('splits off an exchange after a colon, or .TO', () => {
    expect(parsePositionSymbol(' xgro:ca ')).toEqual({
      symbol: 'XGRO',
      exchange: 'TSX',
    });
    expect(parsePositionSymbol('AAPL:US')).toEqual({
      symbol: 'AAPL',
      exchange: 'US',
    });
    expect(parsePositionSymbol('SHOP.TO')).toEqual({
      symbol: 'SHOP',
      exchange: 'TSX',
    });
  });

  it('keeps other dots, and drops a colon suffix it does not know', () => {
    expect(parsePositionSymbol('BRK.B')).toEqual({
      symbol: 'BRK.B',
      exchange: null,
    });
    expect(parsePositionSymbol('AAPL:XNAS')).toEqual({
      symbol: 'AAPL',
      exchange: null,
    });
  });
});

describe('getReconcileRows', () => {
  const holding = (symbol: string, quantity: number, averageCost: number) => ({
    security: `US-${symbol}`,
    symbol,
    name: null,
    quantity,
    averageCost,
  });
  const compare = (
    positions: Parameters<typeof getReconcileRows>[0]['positions'],
    holdings = [holding('AAPL', 10, 100)],
    closes = new Map<string, number>(),
  ) =>
    getReconcileRows({
      positions,
      holdings,
      closes,
      exchange: 'US',
      currency: 'USD',
    });

  it('changes nothing for the same shares, whatever the cost', () => {
    expect(
      compare([{ symbol: 'AAPL:US', quantity: 10, averageCost: 120 }]),
    ).toEqual([
      {
        positions: [0],
        symbol: 'AAPL',
        name: null,
        status: 'same',
        held: 10,
        heldAverageCost: 100,
        imported: 10,
        importedAverageCost: 120,
        price: 120,
        change: null,
        isSuggested: false,
      },
    ]);
  });

  it('adds shares the account is missing at the average cost given', () => {
    const [more, added] = compare(
      [
        { symbol: 'AAPL', quantity: 12, averageCost: 105, price: 150 },
        { symbol: 'MSFT', name: 'Microsoft', quantity: 4, averageCost: 50.5 },
      ],
      [holding('AAPL', 10, 100)],
      new Map([['US-MSFT', 300]]),
    );
    expect(more).toMatchObject({
      status: 'more',
      price: 150,
      change: {
        symbol: 'AAPL',
        type: 'adjust-in',
        quantity: 2,
        price: 150,
        amount: 21000,
      },
      isSuggested: true,
    });
    // A stored close values the shares before the position's own numbers
    expect(added).toMatchObject({
      status: 'new',
      name: 'Microsoft',
      held: 0,
      change: {
        type: 'adjust-in',
        quantity: 4,
        price: 300,
        amount: 20200,
      },
    });
  });

  it('leaves the cost and price to fill in when none is known', () => {
    const [row] = compare([{ symbol: 'MSFT', quantity: 4 }], []);
    expect(row).toMatchObject({
      status: 'new',
      importedAverageCost: null,
      price: null,
      change: { type: 'adjust-in', price: null, amount: null },
    });
  });

  it('takes out shares the account has too many of', () => {
    const [row] = compare([{ symbol: 'AAPL', quantity: 0 }]);
    expect(row).toMatchObject({
      status: 'fewer',
      // Valued at the account's own cost without a close
      price: 100,
      change: { type: 'adjust-out', quantity: 10, price: 100 },
      isSuggested: true,
    });
  });

  it('only suggests removing holdings left out of the positions', () => {
    const rows = compare([], [holding('AAPL', 10, 100), holding('GONE', 0, 0)]);
    expect(rows).toEqual([
      expect.objectContaining({
        positions: [],
        symbol: 'AAPL',
        status: 'missing',
        imported: null,
        change: expect.objectContaining({ type: 'adjust-out', quantity: 10 }),
        isSuggested: false,
      }),
    ]);
  });

  it('adds up several positions of one security', () => {
    const [row] = compare(
      [
        { symbol: 'NVDA', quantity: 2, averageCost: 40 },
        { symbol: 'nvda:us', quantity: 2, averageCost: 60 },
      ],
      [],
    );
    expect(row).toMatchObject({
      positions: [0, 1],
      imported: 4,
      importedAverageCost: 50,
      change: { quantity: 4, amount: 20000 },
    });
  });

  it('leaves out other currencies and positions it cannot read', () => {
    const rows = compare(
      [
        { symbol: 'VFV:CA', quantity: 41, averageCost: 125 },
        { symbol: 'XEQT', currency: 'cad', quantity: 80 },
        { symbol: 'SHOP', exchange: 'TSX', quantity: 1 },
        { symbol: '', quantity: 1 },
        { symbol: 'AAPL', quantity: -1 },
        { symbol: 'AAPL', quantity: Number.NaN },
        { symbol: 'AAPL', quantity: 1, averageCost: -5 },
      ],
      [],
    );
    expect(rows.map(({ status, problem }) => [status, problem])).toEqual([
      ['other-currency', undefined],
      ['other-currency', undefined],
      ['other-currency', undefined],
      ['invalid', 'symbol'],
      ['invalid', 'short'],
      ['invalid', 'quantity'],
      ['invalid', 'average-cost'],
    ]);
    expect(rows[5].imported).toBeNull();
  });

  it('counts contracts in the positions as their shares', () => {
    const rows = getReconcileRows({
      positions: [
        { symbol: 'MU    270115C00840000', quantity: 2, averageCost: 30 },
      ],
      holdings: [],
      closes: new Map(),
      exchange: 'US',
      currency: 'USD',
    });
    expect(rows[0]).toMatchObject({
      symbol: 'MU270115C00840000',
      status: 'new',
      imported: 200,
      change: { type: 'adjust-in', quantity: 200, amount: 600000 },
    });
    expect(
      getReconcileRows({
        positions: [{ symbol: 'MU270115C00840000', quantity: 2 }],
        holdings: [],
        closes: new Map(),
        exchange: 'TSX',
        currency: 'CAD',
      })[0].status,
    ).toBe('other-currency');
  });
});
