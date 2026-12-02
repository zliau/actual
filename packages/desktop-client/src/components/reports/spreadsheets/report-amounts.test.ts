import {
  clearServer,
  initServer,
} from '@actual-app/core/platform/client/connection';
import type { Query } from '@actual-app/core/shared/query';
import type { SummaryContent } from '@actual-app/core/types/models';
import { enUS } from 'date-fns/locale';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { calendarSpreadsheet } from './calendar-spreadsheet';
import { makeQuery } from './makeQuery';
import { summarySpreadsheet } from './summary-spreadsheet';

vi.mock(
  '@actual-app/core/platform/client/connection',
  () => import('#mocks/connection'),
);

type SerializedQuery = ReturnType<Query['serialize']>;

// Reports that add up income and spending across accounts have to count
// amounts in the main currency, and leave out what investment accounts write
// for changes in market value, which is neither.
function expectIncomeAndSpending(query: SerializedQuery) {
  expect(query.filterExpressions).toContainEqual({ investment_type: null });
  const text = JSON.stringify(query.selectExpressions);
  expect(text).toContain('"$main_amount"');
  expect(text).not.toContain('"$amount"');
}

function captureQueries(data: unknown = []) {
  const queries: SerializedQuery[] = [];
  initServer({
    'make-filters-from-conditions': async () => ({ filters: [] }),
    query: async (query: SerializedQuery) => {
      queries.push(query);
      return { data, dependencies: [] };
    },
  });
  return queries;
}

afterEach(async () => {
  await clearServer();
});

describe('report amounts', () => {
  it.each(['Category', 'Payee', 'Account', 'Interval'])(
    'custom reports grouped by %s',
    groupBy => {
      expectIncomeAndSpending(
        makeQuery(
          'totals',
          '2026-01-01',
          '2026-01-31',
          'Monthly',
          '$and',
          [],
          groupBy,
        ).serialize(),
      );
    },
  );

  it.each([
    { type: 'sum' },
    { type: 'avgPerMonth' },
    { type: 'avgPerYear' },
    { type: 'avgPerTransact' },
    {
      type: 'percentage',
      divisorConditions: [],
      divisorConditionsOp: 'and',
    },
  ] satisfies SummaryContent[])('the summary card ($type)', async content => {
    const queries = captureQueries([
      { date: '2026-01-15', amount: -1000, count: 1 },
    ]);

    await summarySpreadsheet(
      '2026-01',
      '2026-01',
      [],
      'and',
      content,
      enUS,
    )(undefined as never, vi.fn());

    // The percentage also adds up what it is a percentage of
    expect(queries).toHaveLength(content.type === 'percentage' ? 2 : 1);
    queries.forEach(expectIncomeAndSpending);
  });

  it('the calendar', async () => {
    const queries = captureQueries();

    await calendarSpreadsheet('2026-01', '2026-01')(
      undefined as never,
      vi.fn(),
    );

    // Spending, then income
    expect(queries).toHaveLength(2);
    queries.forEach(expectIncomeAndSpending);
  });
});
