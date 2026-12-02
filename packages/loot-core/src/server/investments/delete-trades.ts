import * as db from '#server/db';
import { ValidationError } from '#server/errors';
import { batchMessages } from '#server/sync';
import { sellsMoreThanHeld } from '#shared/investments';

import { updateMarketValue } from './market-value';
import { getConfirmedSplits } from './splits';

// Deleting a trade's transaction deletes the trade, and both halves of a move.
// Each holding is checked with all of them gone at once, so the order they are
// picked in doesn't matter. Market value transactions are left alone: they
// follow the trades that are left.
export async function deleteTradesOfTransactions(
  transactions: Array<{ id?: string }> | undefined,
): Promise<void> {
  const ids = (transactions ?? []).flatMap(({ id }) => (id ? [id] : []));
  if (ids.length === 0) {
    return;
  }
  const picked = await db.all<db.DbTrade>(
    `SELECT t.* FROM trades t
     JOIN transactions tr ON tr.id = t.transaction_id
     WHERE t.tombstone = 0 AND tr.investment_type = 'trade'
       AND t.transaction_id IN (${ids.map(() => '?').join(', ')})`,
    ids,
  );
  if (picked.length === 0) {
    return;
  }

  const transferIds = picked.flatMap(trade =>
    trade.transfer_id ? [trade.transfer_id] : [],
  );
  const halves =
    transferIds.length > 0
      ? await db.all<db.DbTrade>(
          `SELECT * FROM trades WHERE tombstone = 0
           AND id IN (${transferIds.map(() => '?').join(', ')})`,
          transferIds,
        )
      : [];
  const deleted = new Map(
    [...picked, ...halves].map(trade => [trade.id, trade]),
  );

  const holdings = new Map<string, Pick<db.DbTrade, 'account' | 'security'>>();
  for (const trade of deleted.values()) {
    holdings.set(`${trade.account}:${trade.security}`, trade);
  }
  for (const { account, security } of holdings.values()) {
    const [kept, splits] = await Promise.all([
      db.all<db.DbTrade>(
        'SELECT * FROM trades WHERE account = ? AND security = ? AND tombstone = 0',
        [account, security],
      ),
      getConfirmedSplits(security),
    ]);
    const left = kept
      .filter(trade => !deleted.has(trade.id))
      .map(trade => ({ ...trade, date: db.fromDateRepr(trade.date) }));
    if (sellsMoreThanHeld(left, splits)) {
      throw new ValidationError(
        'deleting these trades would leave later sells with more shares than are held',
      );
    }
  }

  await batchMessages(async () => {
    for (const trade of deleted.values()) {
      if (trade.transaction_id) {
        await db.deleteTransaction({ id: trade.transaction_id });
      }
      await db.delete_('trades', trade.id);
    }
  });
  for (const account of new Set(
    [...deleted.values()].map(trade => trade.account),
  )) {
    await updateMarketValue(account);
  }
}
