import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgExclamationOutline } from '@actual-app/components/icons/v1';
import { theme } from '@actual-app/components/theme';
import { q } from '@actual-app/core/shared/query';
import type { AccountEntity } from '@actual-app/core/types/models';
import { useQuery } from '@tanstack/react-query';

import { exchangeRateQueries } from '#exchange-rates';
import { useSheetValue } from '#hooks/useSheetValue';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';
import { sumInMainCurrency } from '#spreadsheet/bindings';

import { DetailedBalance } from './Balance';

type MainCurrencyBalanceProps = {
  account: AccountEntity;
  mainCurrency: string;
};

// The balance of an account in another currency, valued in the main currency
// at the latest exchange rate
export function MainCurrencyBalance({
  account,
  mainCurrency,
}: MainCurrencyBalanceProps) {
  const { t } = useTranslation();

  const dispatch = useDispatch();
  const currency = account.currency ?? '';

  const balance = useSheetValue<'balance', `balance-query-${string}`>({
    name: `balance-query-${account.id}-main-currency`,
    query: q('transactions')
      .filter({ account: account.id })
      .calculate(sumInMainCurrency),
  });
  const { data: rates, isPlaceholderData } = useQuery(
    exchangeRateQueries.list({ currency, mainCurrency }),
  );

  if (isPlaceholderData) {
    return null;
  }

  // Without a rate the balance can't be valued in the main currency
  if (!rates?.length) {
    return (
      <Button
        variant="bare"
        onPress={() =>
          dispatch(
            pushModal({
              modal: {
                name: 'edit-exchange-rate',
                options: { fromCurrency: currency, toCurrency: mainCurrency },
              },
            }),
          )
        }
        style={{
          padding: '4px 6px',
          gap: 4,
          color: theme.warningText,
          backgroundColor: theme.pillBackground,
        }}
      >
        <SvgExclamationOutline style={{ width: 12, height: 12 }} />
        <Trans>
          Add a {{ currency }} to {{ mainCurrency }} rate to see the balance in{' '}
          {{ mainCurrency }}
        </Trans>
      </Button>
    );
  }

  return (
    <DetailedBalance
      name={t('In {{currency}}:', { currency: mainCurrency })}
      balance={balance ?? 0}
    />
  );
}
