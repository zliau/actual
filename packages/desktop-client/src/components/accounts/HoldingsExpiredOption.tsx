import { Trans } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { currentDay } from '@actual-app/core/shared/months';
import {
  formatOptionContract,
  parseOptionSymbol,
} from '@actual-app/core/shared/option-symbols';
import type { AccountEntity, Holding } from '@actual-app/core/types/models';
import { format as formatDate, parseISO } from 'date-fns';

import { useDateFormat } from '#hooks/useDateFormat';
import { formatQuantity, useSaveTradeMutation } from '#investments';

type HoldingsExpiredOptionProps = {
  account: AccountEntity['id'];
  holding: Holding;
};

// An option still held after its expiry date expired worthless, unless it was
// sold or exercised, which this asks to be recorded instead. Recording it sells
// the contracts for nothing, so what they cost becomes a loss.
export function HoldingsExpiredOption({
  account,
  holding,
}: HoldingsExpiredOptionProps) {
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const saveTrade = useSaveTradeMutation();

  const contract = parseOptionSymbol(holding.symbol);
  if (
    !contract ||
    contract.expiry >= currentDay() ||
    holding.quantity <= 0.000001
  ) {
    return null;
  }

  const name = formatOptionContract(contract);
  const quantity = formatQuantity(holding.symbol, holding.quantity);
  const date = formatDate(parseISO(contract.expiry), dateFormat);

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 10,
        padding: '8px 10px',
        borderRadius: 6,
        color: theme.noticeTextDark,
        backgroundColor: theme.noticeBackground,
      }}
    >
      <Text style={{ flex: 1, minWidth: 200 }}>
        <Trans>
          {{ name }} expired on {{ date }}, and the account still holds{' '}
          {{ quantity }}. If it expired worthless, record it as expired. If you
          sold it, add the sale instead.
        </Trans>
      </Text>
      <Button
        variant="primary"
        isDisabled={saveTrade.isPending}
        onPress={() =>
          saveTrade.mutate({
            account,
            symbol: holding.symbol,
            exchange: 'US',
            date: contract.expiry,
            type: 'sell',
            quantity: holding.quantity,
            price: 0,
            fee: 0,
            withheld: 0,
            amount: 0,
          })
        }
      >
        <Trans>Record as expired</Trans>
      </Button>
    </View>
  );
}
