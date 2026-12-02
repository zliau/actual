import { send } from '@actual-app/core/platform/client/connection';
import { q } from '@actual-app/core/shared/query';
import type { Diff } from '@actual-app/core/shared/util';
import type { TransactionEntity } from '@actual-app/core/types/models';
import type { TFunction } from 'i18next';
import { v4 as uuidv4 } from 'uuid';

import { addNotification } from '#notifications/notificationsSlice';
import { aqlQuery } from '#queries/aqlQuery';
import type { AppDispatch } from '#redux/store';

// What deleting these transactions does to investment accounts: a trade's
// transaction takes the trade with it, and market value transactions stay
// until their trades go
export async function getInvestmentDeleteNote(
  ids: Array<TransactionEntity['id']>,
  t: TFunction,
): Promise<string | null> {
  const { data } = await aqlQuery(
    q('transactions')
      .filter({ id: { $oneof: ids }, investment_type: { $ne: null } })
      .select(['id', 'investment_type']),
  );
  const rows = data as Array<Pick<TransactionEntity, 'investment_type'>>;
  const trades = rows.filter(row => row.investment_type === 'trade').length;
  const marketValues = rows.filter(
    row => row.investment_type === 'market-value',
  ).length;

  const notes = [];
  if (trades > 0) {
    notes.push(
      trades === 1
        ? t('This also deletes the trade it records from Holdings.')
        : t(
            'This also deletes the {{count}} trades they record from Holdings.',
            {
              count: trades,
            },
          ),
    );
  }
  if (marketValues > 0) {
    notes.push(
      t(
        "Market value transactions can't be deleted themselves: they follow your holdings, and change or go with the trades.",
      ),
    );
  }
  return notes.length > 0 ? notes.join(' ') : null;
}

// Saves a delete, saying why when it is refused, as when a sell that stays
// would have no shares left to sell
export async function sendTransactionDeletes(
  changes: Diff<TransactionEntity>,
  dispatch: AppDispatch,
  t: TFunction,
): Promise<boolean> {
  try {
    await send('transactions-batch-update', changes);
    return true;
  } catch (error) {
    dispatch(
      addNotification({
        notification: {
          id: uuidv4(),
          type: 'error',
          message: t("The transactions couldn't be deleted."),
          pre: getErrorMessage(error),
        },
      }),
    );
    return false;
  }
}

// The server's errors arrive as plain objects with a message
function getErrorMessage(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }
  return String(error);
}
