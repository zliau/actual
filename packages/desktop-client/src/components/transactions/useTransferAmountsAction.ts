import { useTranslation } from 'react-i18next';

import type { TransactionEntity } from '@actual-app/core/types/models';

import type { ContextMenuItem } from '#contextmenu/types';
import { useAccounts } from '#hooks/useAccounts';
import {
  isCrossCurrencyTransfer,
  useMainCurrency,
} from '#hooks/useMainCurrency';
import { usePayees } from '#hooks/usePayees';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

// The context menu item to edit both amounts of a transfer between accounts
// in different currencies. Hidden for anything else, or several transactions.
export function useTransferAmountsAction(
  transaction: TransactionEntity,
  selectedCount: number,
): ContextMenuItem {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const mainCurrency = useMainCurrency();
  const { data: accounts = [] } = useAccounts();
  const { data: payees = [] } = usePayees();

  const transferAccountId = transaction.transfer_id
    ? payees.find(payee => payee.id === transaction.payee)?.transfer_acct
    : undefined;
  const hasAmountOnEachSide =
    transferAccountId != null &&
    isCrossCurrencyTransfer(
      accounts.find(account => account.id === transaction.account),
      accounts.find(account => account.id === transferAccountId),
      mainCurrency,
    );

  return {
    name: 'transfer-amounts',
    text: t('Edit both amounts'),
    onClick: () =>
      dispatch(
        pushModal({
          modal: {
            name: 'transfer-amounts',
            options: { transactionId: transaction.id },
          },
        }),
      ),
    hidden: selectedCount !== 1 || !hasAmountOnEachSide,
  };
}
