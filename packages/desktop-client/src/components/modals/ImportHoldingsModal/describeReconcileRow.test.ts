import { setNumberFormat } from '@actual-app/core/shared/util';
import type { ReconcileRow } from '@actual-app/core/types/models';
import { beforeEach, describe, expect, it } from 'vitest';

import { describeReconcileRow } from './describeReconcileRow';

const t = ((text: string, values: Record<string, unknown> = {}) =>
  text.replace(/{{(\w+)}}/g, (_, key: string) =>
    String(values[key]),
  )) as unknown as Parameters<typeof describeReconcileRow>[2];

function added(symbol: string): ReconcileRow {
  return {
    positions: [0],
    symbol,
    name: null,
    status: 'new',
    held: 0,
    heldAverageCost: 0,
    imported: 200,
    importedAverageCost: 30,
    price: 30,
    change: {
      symbol,
      name: null,
      type: 'adjust-in',
      quantity: 200,
      price: 30,
      amount: 600000,
    },
    isSuggested: true,
  };
}

describe('describeReconcileRow', () => {
  beforeEach(() => {
    setNumberFormat({ format: 'comma-dot', hideFraction: false });
  });

  it("shows an option's total cost, so a cost per contract stands out", () => {
    expect(describeReconcileRow(added('MU270115C00840000'), 1, t)).toBe(
      'Add 2 contracts (adjustment), costing 6,000.00 in all',
    );
    expect(describeReconcileRow(added('AAPL'), 1, t)).toBe(
      'Add 200 (adjustment)',
    );
  });

  it('says a short position is not supported', () => {
    expect(
      describeReconcileRow(
        {
          ...added('AAPL'),
          status: 'invalid',
          problem: 'short',
          change: null,
        },
        3,
        t,
      ),
    ).toBe("Row 3: a short position, which isn't supported");
  });
});
