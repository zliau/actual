import type { ActivityRow } from '@actual-app/core/types/models';
import { describe, expect, it } from 'vitest';

import { describeActivityRow } from './describeActivityRow';

// Fills in the text's values, as translating does
const t = ((text: string, values: Record<string, unknown> = {}) =>
  text.replace(/{{(\w+)}}/g, (_, key: string) =>
    String(values[key]),
  )) as unknown as Parameters<typeof describeActivityRow>[2];

const sell: ActivityRow = {
  index: 0,
  importedId: 'id',
  date: '2026-12-04',
  kind: 'sell',
  instrument: { type: 'security', symbol: 'AAPL', exchange: 'US' },
  quantity: 5,
  amount: 50000,
  status: 'new',
  match: null,
  change: {
    action: 'trade',
    importedId: 'id',
    date: '2026-12-04',
    symbol: 'AAPL',
    type: 'sell',
    quantity: 5,
    price: 100,
    fee: 0,
    amount: 0,
  },
  isSuggested: false,
};

function describeRow(row: ActivityRow) {
  return describeActivityRow(row, undefined, t, date => date);
}

describe('describeActivityRow', () => {
  it('says why a line that may already be in Actual is unticked', () => {
    const match = {
      transaction: 'tx',
      date: '2026-12-10',
      notes: 'Adjust in 5 AAPL',
      amount: 0,
    };
    expect(
      describeRow({ ...sell, status: 'possible', reason: 'adjusted', match }),
    ).toBe(
      'Probably counted by Adjust in 5 AAPL on 2026-12-10, as from a holdings import. Tick to add anyway.',
    );
    expect(
      describeRow({
        ...sell,
        status: 'possible',
        reason: 'cash-recorded',
        match: { ...match, notes: 'Diy Sell' },
      }),
    ).toBe(
      'Its cash is probably in Actual as Diy Sell on 2026-12-10. If you tick it, delete that transaction.',
    );
  });

  it('says a sell is of more than is held', () => {
    expect(describeRow({ ...sell, reason: 'more-than-held' })).toBe(
      'Sells more than the account holds that day. Add the shares first.',
    );
  });
});
