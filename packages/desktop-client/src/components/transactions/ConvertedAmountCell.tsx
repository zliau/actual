import type { CSSProperties } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgExclamationOutline } from '@actual-app/components/icons/v1';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { Tooltip } from '@actual-app/components/tooltip';
import {
  amountToCurrency,
  amountToInteger,
  currencyToAmount,
} from '@actual-app/core/shared/util';
import type {
  AccountEntity,
  TransactionEntity,
} from '@actual-app/core/types/models';

import { Cell } from '#components/table';
import { useConvertedAmount } from '#hooks/useConvertedAmount';
import { useFormat } from '#hooks/useFormat';
import { getForeignCurrency, useMainCurrency } from '#hooks/useMainCurrency';
import { pushModal } from '#modals/modalsSlice';
import { useDispatch } from '#redux';

type ConvertedAmountCellProps = {
  transaction: Pick<
    TransactionEntity,
    'id' | 'date' | 'amount' | 'converted_amount'
  >;
  account: AccountEntity | undefined;
  width: number;
  style?: CSSProperties | null;
};

// The amount of a transaction in the main currency, converted with the
// exchange rate of its date
export function ConvertedAmountCell({
  transaction,
  account,
  width,
  style,
}: ConvertedAmountCellProps) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const format = useFormat();
  const { currency, mainCurrency, value, isMissingRate } = useConvertedAmount(
    transaction,
    account,
  );

  if (isMissingRate && currency != null && mainCurrency != null) {
    return (
      <Cell name="converted" width={width} plain>
        <Tooltip
          content={
            <Text style={{ padding: 8, maxWidth: 260, lineHeight: 1.5 }}>
              <Trans>
                No exchange rate from {{ currency }} to {{ mainCurrency }} is
                known for this date yet. Add one to convert this transaction.
              </Trans>
            </Text>
          }
          placement="bottom end"
        >
          <Button
            variant="bare"
            aria-label={t('Add an exchange rate for this date')}
            onPress={() =>
              dispatch(
                pushModal({
                  modal: {
                    name: 'edit-exchange-rate',
                    options: {
                      fromCurrency: currency,
                      toCurrency: mainCurrency,
                      date: transaction.date,
                    },
                  },
                }),
              )
            }
            style={{
              flex: 1,
              justifyContent: 'flex-end',
              gap: 4,
              borderRadius: 0,
              fontSize: 13,
              color: theme.warningText,
            }}
          >
            <SvgExclamationOutline
              style={{ width: 12, height: 12, flexShrink: 0 }}
            />
            <Trans>No rate</Trans>
          </Button>
        </Tooltip>
      </Cell>
    );
  }

  return (
    <Cell
      name="converted"
      width={width}
      textAlign="right"
      value={value == null ? '' : format(value, 'financial')}
      // Muted, since it's derived from the amount next to it
      valueStyle={{
        color:
          value != null && value < 0
            ? `color-mix(in srgb, ${theme.numberNegative} 75%, ${theme.pageTextSubdued})`
            : theme.pageTextSubdued,
      }}
      style={{ ...styles.tnum, ...style }}
      privacyFilter
    />
  );
}

// The header of the converted column
export function getConvertedColumnHeader(label: string, width: number) {
  return {
    value: label,
    width,
    alignItems: 'flex-end',
    marginRight: -5,
    tooltip: (
      <Text style={{ padding: 8, maxWidth: 260, lineHeight: 1.5 }}>
        <Trans>
          Amounts in the main currency, converted with the exchange rate of each
          transaction's date.
        </Trans>
      </Text>
    ),
  } as const;
}

// Formats a debit or credit cell, with the account's currency in budgets with
// accounts in other currencies
export function useAmountCellFormat(
  account: AccountEntity | undefined,
  showCurrencySymbols: boolean,
) {
  const format = useFormat();
  const mainCurrency = useMainCurrency();
  return (value: string) => {
    if (!value) {
      return '';
    }
    // reformat value so since we might have kept decimals
    const amount = currencyToAmount(value) || 0;
    return showCurrencySymbols
      ? format(
          amountToInteger(amount),
          'financial',
          getForeignCurrency(account, mainCurrency) ?? undefined,
        )
      : amountToCurrency(amount);
  };
}
