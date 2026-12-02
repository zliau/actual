import type { Dispatch, SetStateAction } from 'react';

import { q } from '@actual-app/core/shared/query';
import type { TransactionEntity } from '@actual-app/core/types/models';

import { aqlQuery } from '#queries/aqlQuery';

type SetTransactions = Dispatch<SetStateAction<TransactionEntity[]>>;

// Both sides of a transfer were saved separately, so only pick up their new
// amounts and keep anything else being edited
export function useOnTransferAmountsSaved(
  transactionId: TransactionEntity['id'] | undefined,
  setTransactions: SetTransactions,
  setFetchedTransactions: SetTransactions,
) {
  return async () => {
    if (!transactionId) {
      return;
    }
    const { data } = await aqlQuery(
      q('transactions').filter({ id: transactionId }).select('*'),
    );
    const [saved] = data as TransactionEntity[];
    if (!saved) {
      return;
    }
    const withSavedAmounts = (rows: TransactionEntity[]) =>
      rows.map(row =>
        row.id === saved.id
          ? {
              ...row,
              amount: saved.amount,
              converted_amount: saved.converted_amount,
            }
          : row,
      );
    setTransactions(withSavedAmounts);
    setFetchedTransactions(withSavedAmounts);
  };
}
