import { Trans, useTranslation } from 'react-i18next';

import { Input } from '@actual-app/components/input';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import {
  amountToInteger,
  currencyToAmount,
} from '@actual-app/core/shared/util';

import { FinancialText } from '#components/FinancialText';
import { LabeledCheckbox } from '#components/forms/LabeledCheckbox';
import { DateSelect } from '#components/select/DateSelect';
import { useDateFormat } from '#hooks/useDateFormat';
import { useFormat } from '#hooks/useFormat';

type HoldingsImportCashProps = {
  date: string;
  cashText: string;
  // The account's cash at the end of the day, in cents
  heldCash: number | null;
  // What the cash in the file adds to the account's, in cents
  difference: number;
  isSelected: boolean;
  currency: string;
  onChangeDate: (date: string) => void;
  onChangeCash: (text: string, amount: number | null) => void;
  onSelect: (isSelected: boolean) => void;
};

// The day the file is from, and the cash it shows against the account's
export function HoldingsImportCash({
  date,
  cashText,
  heldCash,
  difference,
  isSelected,
  currency,
  onChangeDate,
  onChangeCash,
  onSelect,
}: HoldingsImportCashProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '8px 20px',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Text>
          <Trans>Holdings as of</Trans>
        </Text>
        <View style={{ width: 120 }}>
          <DateSelect
            value={date}
            dateFormat={dateFormat}
            onSelect={onChangeDate}
            onUpdate={onChangeDate}
          />
        </View>
      </View>

      {heldCash != null && (
        <Text style={{ color: theme.pageTextLight }}>
          <Trans>Cash in Actual</Trans>{' '}
          <FinancialText>
            {format(heldCash, 'financial', currency)}
          </FinancialText>
        </Text>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Text>
          <Trans>Cash in the file</Trans>
        </Text>
        <Input
          aria-label={t('Cash in the file')}
          inputMode="decimal"
          value={cashText}
          placeholder={t('Optional')}
          onChangeValue={text => {
            const amount = text.trim() === '' ? null : currencyToAmount(text);
            onChangeCash(text, amount == null ? null : amountToInteger(amount));
          }}
          style={{ width: 110, textAlign: 'right', ...styles.tnum }}
        />
      </View>

      {difference !== 0 && (
        <LabeledCheckbox
          id="holdings-import-cash"
          checked={isSelected}
          onChange={event => onSelect(event.target.checked)}
          style={{ flex: 'none' }}
        >
          <Trans>Adjust cash by</Trans>{' '}
          <FinancialText style={{ marginLeft: 4 }}>
            {format(difference, 'financial-with-sign', currency)}
          </FinancialText>
        </LabeledCheckbox>
      )}
    </View>
  );
}
