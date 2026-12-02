import { useTranslation } from 'react-i18next';

import { InlineField } from '@actual-app/components/inline-field';
import { Select } from '@actual-app/components/select';

import { useAccountCurrencyOptions } from '#hooks/useCurrencyOptions';
import { useMainCurrency } from '#hooks/useMainCurrency';

type AccountCurrencyFieldProps = {
  // A currency code, or '' for the main currency
  value: string;
  onChange: (value: string) => void;
};

// The currency of a new account, once the budget has a main currency
export function AccountCurrencyField({
  value,
  onChange,
}: AccountCurrencyFieldProps) {
  const { t } = useTranslation();
  const mainCurrency = useMainCurrency();
  const currencyOptions = useAccountCurrencyOptions();

  if (!mainCurrency) {
    return null;
  }

  return (
    <InlineField label={t('Currency')} width="100%">
      <Select
        aria-label={t('Currency')}
        value={value}
        onChange={onChange}
        options={currencyOptions}
        style={{ flex: 1 }}
      />
    </InlineField>
  );
}
