import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';

import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

import { SettingsRow } from './SettingsRow';

type ExchangeRatesSettingProps = {
  // The main currency, or '' for none
  currencyCode: string;
};

// Opens the exchange rates once a main currency is chosen
export function ExchangeRatesSetting({
  currencyCode,
}: ExchangeRatesSettingProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  if (currencyCode === '') {
    return null;
  }

  return (
    <SettingsRow
      title={t('Exchange rates')}
      description={t(
        'Accounts can use another currency than the default one. Their amounts are converted to the default currency with these rates.',
      )}
      control={
        <Button
          onPress={() =>
            dispatch(
              pushModal({ modal: { name: 'exchange-rates', options: {} } }),
            )
          }
        >
          <Trans>Manage exchange rates</Trans>
        </Button>
      }
    />
  );
}
