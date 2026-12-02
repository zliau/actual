import type { AccountEntity } from '@actual-app/core/types/models';

import { getForeignCurrency, useMainCurrency } from '#hooks/useMainCurrency';
import type { Modal } from '#modals/modalsSlice';

// The modal an account menu item about currencies opens
export function getCurrencyModal(
  item: 'account-currency' | 'exchange-rates',
  account: AccountEntity,
): Modal {
  return item === 'account-currency'
    ? { name: 'account-currency', options: { accountId: account.id } }
    : {
        name: 'exchange-rates',
        options: { currency: account.currency ?? undefined },
      };
}

// Whether the converted column is available: in an account in another
// currency, or in a view of all accounts when any is in another currency
export function useShowConverted(
  accounts: AccountEntity[],
  accountId: AccountEntity['id'] | undefined,
) {
  const mainCurrency = useMainCurrency();
  const currentAccount = accounts.find(account => account.id === accountId);
  return currentAccount
    ? getForeignCurrency(currentAccount, mainCurrency) != null
    : accounts.some(
        account => getForeignCurrency(account, mainCurrency) != null,
      );
}
