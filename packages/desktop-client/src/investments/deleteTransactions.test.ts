import type { TFunction } from 'i18next';
import { describe, expect, it, vi } from 'vitest';

import {
  getInvestmentDeleteNote,
  sendTransactionDeletes,
} from './deleteTransactions';

let rows: Array<{ id: string; investment_type: string | null }> = [];
const send = vi.fn();

vi.mock('#queries/aqlQuery', () => ({
  aqlQuery: () => Promise.resolve({ data: rows }),
}));

vi.mock('@actual-app/core/platform/client/connection', () => ({
  send: (...args: unknown[]) => send(...args),
}));

const t = ((text: string, options?: { count?: number }) =>
  text.replace('{{count}}', String(options?.count))) as unknown as TFunction;

describe('getInvestmentDeleteNote', () => {
  it('says nothing for ordinary transactions', async () => {
    rows = [];
    expect(await getInvestmentDeleteNote(['a'], t)).toBeNull();
  });

  it('says the trades go too', async () => {
    rows = [
      { id: 'a', investment_type: 'trade' },
      { id: 'b', investment_type: 'trade' },
    ];
    expect(await getInvestmentDeleteNote(['a', 'b'], t)).toBe(
      'This also deletes the 2 trades they record from Holdings.',
    );
    rows = [{ id: 'a', investment_type: 'trade' }];
    expect(await getInvestmentDeleteNote(['a'], t)).toBe(
      'This also deletes the trade it records from Holdings.',
    );
  });

  it('says market value transactions stay', async () => {
    rows = [{ id: 'a', investment_type: 'market-value' }];
    expect(await getInvestmentDeleteNote(['a'], t)).toMatch(
      /^Market value transactions can't be deleted themselves/,
    );
  });
});

describe('sendTransactionDeletes', () => {
  it('reports a refused delete', async () => {
    send.mockRejectedValueOnce({
      type: 'ValidationError',
      message: 'more shares than are held',
    });
    const dispatch = vi.fn();

    expect(
      await sendTransactionDeletes(
        { added: [], deleted: [], updated: [] },
        dispatch,
        t,
      ),
    ).toBe(false);
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          notification: expect.objectContaining({
            type: 'error',
            pre: 'more shares than are held',
          }),
        }),
      }),
    );
  });

  it('saves the delete', async () => {
    send.mockResolvedValueOnce(undefined);
    expect(
      await sendTransactionDeletes(
        { added: [], deleted: [], updated: [] },
        vi.fn(),
        t,
      ),
    ).toBe(true);
    expect(send).toHaveBeenLastCalledWith('transactions-batch-update', {
      added: [],
      deleted: [],
      updated: [],
    });
  });
});
