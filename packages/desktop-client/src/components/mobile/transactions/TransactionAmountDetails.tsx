import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import type {
  AccountEntity,
  TransactionEntity,
} from '@actual-app/core/types/models';

import {
  getForeignCurrency,
  isCrossCurrencyTransfer,
  useMainCurrency,
} from '#hooks/useMainCurrency';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

import { TransactionMainCurrencyAmount } from './TransactionMainCurrencyAmount';

// The title of the amount field, with the currency of an account that isn't in
// the main currency
export function useAmountTitle(account: AccountEntity | undefined) {
  const { t } = useTranslation();
  const foreignCurrency = getForeignCurrency(account, useMainCurrency());
  return foreignCurrency != null
    ? t('Amount ({{currency}})', { currency: foreignCurrency })
    : t('Amount');
}

type TransactionAmountDetailsProps = {
  transaction: TransactionEntity;
  account: AccountEntity | undefined;
  transferAccount: AccountEntity | null | undefined;
  isAdding: boolean;
  onTransferAmountsSaved: () => void;
};

// Under the amount: what it is worth in the main currency, and for a saved
// transfer between currencies, a way to edit what each side got
export function TransactionAmountDetails({
  transaction,
  account,
  transferAccount,
  isAdding,
  onTransferAmountsSaved,
}: TransactionAmountDetailsProps) {
  const dispatch = useDispatch();
  const mainCurrency = useMainCurrency();
  const hasAmountOnEachSide =
    !isAdding &&
    !!transaction.transfer_id &&
    isCrossCurrencyTransfer(account, transferAccount, mainCurrency);

  return (
    <>
      <TransactionMainCurrencyAmount
        transaction={transaction}
        account={account}
      />
      {hasAmountOnEachSide && (
        <Button
          variant="bare"
          style={{ marginTop: 4, color: theme.pageTextLink }}
          onPress={() =>
            dispatch(
              pushModal({
                modal: {
                  name: 'transfer-amounts',
                  options: {
                    transactionId: transaction.id,
                    onSave: onTransferAmountsSaved,
                  },
                },
              }),
            )
          }
        >
          <Trans>Edit both amounts</Trans>
        </Button>
      )}
    </>
  );
}
