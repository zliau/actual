import { Trans } from 'react-i18next';

import { View } from '@actual-app/components/view';

import { Checkbox } from '#components/forms';

type InvestmentAccountCheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

// Makes a new account an investment account, which holds shares and cash
export function InvestmentAccountCheckbox({
  checked,
  onChange,
}: InvestmentAccountCheckboxProps) {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'flex-end',
        marginBottom: 8,
      }}
    >
      <Checkbox
        id="investment"
        name="investment"
        checked={checked}
        onChange={() => onChange(!checked)}
      />
      <label
        htmlFor="investment"
        style={{
          userSelect: 'none',
          verticalAlign: 'center',
        }}
      >
        <Trans>Investment account</Trans>
      </label>
    </View>
  );
}
