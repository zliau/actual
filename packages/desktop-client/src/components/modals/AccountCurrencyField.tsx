import { useTranslation } from 'react-i18next';

import { InlineField } from '@actual-app/components/inline-field';
import { Select } from '@actual-app/components/select';
import { isInvestmentCurrency } from '@actual-app/core/shared/investments';

import { useAccountCurrencyOptions } from '#hooks/useCurrencyOptions';
import { useMainCurrency } from '#hooks/useMainCurrency';

// An investment account trades on the exchange of its currency, so only those
// currencies can be chosen for one
function getInvestmentCurrency(
  currency: string,
  mainCurrency: string | null,
): string {
  const chosenCurrency = currency || mainCurrency || '';
  return isInvestmentCurrency(chosenCurrency)
    ? chosenCurrency
    : mainCurrency === 'CAD'
      ? 'CAD'
      : 'USD';
}

// The currency to create an account with: null for the main currency
export function useNewAccountCurrency(
  currency: string,
  isInvestment: boolean,
): string | null {
  const mainCurrency = useMainCurrency();
  return isInvestment
    ? getInvestmentCurrency(currency, mainCurrency)
    : currency || null;
}

type AccountCurrencyFieldProps = {
  // A currency code, or '' for the main currency
  value: string;
  onChange: (value: string) => void;
  isInvestment: boolean;
};

// The currency of a new account, once the budget has a main currency, and
// always for an investment account
export function AccountCurrencyField({
  value,
  onChange,
  isInvestment,
}: AccountCurrencyFieldProps) {
  const { t } = useTranslation();
  const mainCurrency = useMainCurrency();
  const currencyOptions = useAccountCurrencyOptions();

  if (!isInvestment && !mainCurrency) {
    return null;
  }

  return (
    <InlineField label={t('Currency')} width="100%">
      <Select
        aria-label={t('Currency')}
        value={
          isInvestment ? getInvestmentCurrency(value, mainCurrency) : value
        }
        onChange={code => onChange(code === mainCurrency ? '' : code)}
        options={
          isInvestment
            ? [
                ['USD', t('US Dollar (US stocks)')],
                ['CAD', t('Canadian Dollar (Toronto stocks)')],
              ]
            : currencyOptions
        }
        style={{ flex: 1 }}
      />
    </InlineField>
  );
}
