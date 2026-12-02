import type { ReconcileRow } from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import { getChanges, getRowCost, getRowKey } from './reconcile-edits';

function row(overrides: Partial<ReconcileRow>): ReconcileRow {
  return {
    positions: [0],
    symbol: 'AAPL',
    name: null,
    status: 'new',
    held: 0,
    heldAverageCost: 0,
    imported: 10,
    importedAverageCost: 120,
    price: 150,
    change: {
      symbol: 'AAPL',
      name: null,
      type: 'adjust-in',
      quantity: 10,
      price: 150,
      amount: 120000,
    },
    isSuggested: true,
    ...overrides,
  };
}

describe('getChanges', () => {
  it('takes the suggested changes of ticked rows', () => {
    const missing = row({
      symbol: 'MSFT',
      status: 'missing',
      change: {
        symbol: 'MSFT',
        name: null,
        type: 'adjust-out',
        quantity: 5,
        price: 300,
      },
      isSuggested: false,
    });
    const same = row({ status: 'same', change: null, isSuggested: false });
    expect(getChanges([row({}), missing, same], {})).toEqual({
      changes: [
        {
          symbol: 'AAPL',
          name: null,
          type: 'adjust-in',
          quantity: 10,
          price: 150,
          amount: 120000,
        },
      ],
    });

    // Ticking the missing holding removes it, here as a sale
    expect(
      getChanges([missing], {
        [getRowKey(missing)]: { isSelected: true, removal: 'sell' },
      }),
    ).toEqual({
      changes: [
        { symbol: 'MSFT', name: null, type: 'sell', quantity: 5, price: 300 },
      ],
    });
  });

  it('uses the price and cost typed in', () => {
    const added = row({});
    expect(
      getChanges([added], {
        [getRowKey(added)]: { priceText: '155.5', costText: '1,000.25' },
      }),
    ).toMatchObject({
      changes: [{ price: 155.5, amount: 1000250 }],
    });
  });

  it('asks for a price or cost that is still missing', () => {
    const noPrice = row({
      change: {
        symbol: 'AAPL',
        name: null,
        type: 'adjust-in',
        quantity: 10,
        price: null,
        amount: null,
      },
    });
    expect(getChanges([noPrice], {})).toEqual({
      missing: { symbol: 'AAPL', field: 'price' },
    });
    expect(
      getChanges([noPrice], { [getRowKey(noPrice)]: { priceText: '150' } }),
    ).toEqual({ missing: { symbol: 'AAPL', field: 'cost' } });
    // Unless the row isn't ticked
    expect(
      getChanges([noPrice], { [getRowKey(noPrice)]: { isSelected: false } }),
    ).toEqual({ changes: [] });
  });
});

describe('getRowCost', () => {
  it('is per share, and zero is allowed', () => {
    expect(getRowCost(row({}), undefined)).toBe(120);
    expect(getRowCost(row({}), { costText: '0' })).toBe(0);
    expect(getRowCost(row({}), { costText: 'x' })).toBeNull();
  });
});
