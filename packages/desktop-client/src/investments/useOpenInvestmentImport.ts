import { useTranslation } from 'react-i18next';

import type { AccountEntity } from '@actual-app/core/types/models';

import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

// Asks for a broker's file, then opens the import for it: holdings to compare
// with the account, or activity to add to it
export function useOpenInvestmentImport() {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  return async ({
    account,
    currency,
    kind,
  }: {
    account: AccountEntity['id'];
    currency: string;
    kind: 'holdings' | 'activity';
  }) => {
    const files = await window.Actual.openFileDialog({
      filters: [{ name: t('CSV files'), extensions: ['csv', 'tsv'] }],
    });
    if (files && files.length > 0) {
      dispatch(
        pushModal({
          modal: {
            name: kind === 'holdings' ? 'import-holdings' : 'import-activity',
            options: { account, currency, filename: files[0] },
          },
        }),
      );
    }
  };
}
