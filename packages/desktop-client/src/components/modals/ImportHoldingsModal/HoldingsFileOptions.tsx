import { Trans, useTranslation } from 'react-i18next';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { Input } from '@actual-app/components/input';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { SectionLabel } from '#components/forms';
import type {
  HoldingsColumnMappings,
  HoldingsFileRow,
  HoldingsImportSettings,
} from '#investments';

import { ColumnSelects } from './ColumnSelects';
import { CsvFileOptions } from './CsvFileOptions';
import { HoldingsOptionRow as OptionRow } from './HoldingsOptionRow';

type HoldingsFileOptionsProps = {
  settings: HoldingsImportSettings;
  columns: string[];
  mappings: HoldingsColumnMappings;
  firstRow: HoldingsFileRow | undefined;
  currency: string;
  // Currencies of costs that aren't the account's
  costCurrencies: string[];
  onChange: (settings: HoldingsImportSettings) => void;
};

// How to read the file, and which column holds what
export function HoldingsFileOptions({
  settings,
  columns,
  mappings,
  firstRow,
  currency,
  costCurrencies,
  onChange,
}: HoldingsFileOptionsProps) {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const update = (changes: Partial<HoldingsImportSettings>) =>
    onChange({ ...settings, ...changes });
  const setMapping = (
    field: keyof HoldingsColumnMappings,
    column: string | null,
  ) => update({ mappings: { ...mappings, [field]: column } });

  const fields: Array<[keyof HoldingsColumnMappings, string]> = [
    ['symbol', t('Symbol')],
    ['quantity', t('Shares')],
    ['averageCost', t('Average cost')],
    ['totalCost', t('Total cost')],
    ['price', t('Price')],
    ['currency', t('Currency')],
    ['costCurrency', t('Cost currency')],
    ['exchange', t('Exchange')],
    ['direction', t('Long or short')],
    ['name', t('Name')],
  ];

  return (
    <View
      style={{
        // File options above the columns on narrow screens
        flexDirection: isNarrowWidth ? 'column' : 'row',
        gap: isNarrowWidth ? 15 : 30,
      }}
    >
      <CsvFileOptions
        idPrefix="holdings-import"
        settings={settings}
        onChange={changes =>
          // Column names and indexes don't carry over between the two
          update(
            'hasHeaderRow' in changes
              ? { ...changes, mappings: null }
              : changes,
          )
        }
      />

      <View style={{ gap: 5, flex: 1, minWidth: isNarrowWidth ? 0 : 300 }}>
        <SectionLabel title={t('COLUMNS')} />
        <ColumnSelects
          idPrefix="holdings-import"
          fields={fields}
          columns={columns}
          hasHeaderRow={settings.hasHeaderRow}
          firstRow={firstRow}
          mappings={mappings}
          onChange={setMapping}
        />
        <Text style={{ color: theme.pageTextLight, fontSize: 13 }}>
          <Trans>
            Symbol and shares are needed. Choose either the average cost or the
            total cost. A currency column leaves out rows in other currencies,
            and rows of cash count as the account&apos;s cash.
          </Trans>
        </Text>
        <OptionRow
          label={
            costCurrencies.length === 1
              ? t('Costs are in {{costCurrency}}. 1 {{costCurrency}} is:', {
                  costCurrency: costCurrencies[0],
                })
              : t('If costs are in another currency, 1 of it is:')
          }
          htmlFor="holdings-import-cost-rate"
        >
          <Input
            id="holdings-import-cost-rate"
            inputMode="decimal"
            value={settings.costRate}
            placeholder="1"
            onChangeValue={costRate => update({ costRate })}
            style={{ width: 90 }}
          />
          <Text>{currency}</Text>
        </OptionRow>
        {costCurrencies.length > 0 && settings.costRate.trim() === '' && (
          <Text style={{ color: theme.pageTextLight, fontSize: 13 }}>
            <Trans>
              Enter the rate to convert those costs, or enter each cost below.
            </Trans>
          </Text>
        )}
      </View>
    </View>
  );
}
