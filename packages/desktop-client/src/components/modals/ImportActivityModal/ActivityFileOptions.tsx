import { Trans, useTranslation } from 'react-i18next';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { Select } from '@actual-app/components/select';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { SectionLabel } from '#components/forms';
import { ColumnSelects } from '#components/modals/ImportHoldingsModal/ColumnSelects';
import { CsvFileOptions } from '#components/modals/ImportHoldingsModal/CsvFileOptions';
import { HoldingsOptionRow as OptionRow } from '#components/modals/ImportHoldingsModal/HoldingsOptionRow';
import { dateFormats } from '#components/modals/ImportTransactionsModal/utils';
import type { DateFormat } from '#components/modals/ImportTransactionsModal/utils';
import type { HoldingsFileRow } from '#investments';

import type {
  ActivityColumnMappings,
  ActivityImportSettings,
} from './activity-csv';

type ActivityFileOptionsProps = {
  settings: ActivityImportSettings;
  columns: string[];
  mappings: ActivityColumnMappings;
  dateFormat: DateFormat;
  firstRow: HoldingsFileRow | undefined;
  onChange: (settings: ActivityImportSettings) => void;
};

// How to read the file, and which column holds what
export function ActivityFileOptions({
  settings,
  columns,
  mappings,
  dateFormat,
  firstRow,
  onChange,
}: ActivityFileOptionsProps) {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const update = (changes: Partial<ActivityImportSettings>) =>
    onChange({ ...settings, ...changes });

  const fields: Array<[keyof ActivityColumnMappings, string]> = [
    ['date', t('Date')],
    ['action', t('Action')],
    ['symbol', t('Symbol')],
    ['quantity', t('Shares')],
    ['price', t('Price')],
    ['amount', t('Amount')],
    ['fee', t('Fee')],
    ['currency', t('Currency')],
    ['description', t('Description')],
    ['id', t('Transaction ID')],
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
        idPrefix="activity-import"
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
          idPrefix="activity-import"
          fields={fields}
          columns={columns}
          hasHeaderRow={settings.hasHeaderRow}
          firstRow={firstRow}
          mappings={mappings}
          onChange={(field, column) =>
            update({ mappings: { ...mappings, [field]: column } })
          }
        />
        <Text style={{ color: theme.pageTextLight, fontSize: 13 }}>
          <Trans>
            Date and action are needed. Without a fee column, a trade&apos;s fee
            is the difference between its amount and its shares at its price. A
            transaction ID column, if the file has one, is the surest way to
            skip lines imported before.
          </Trans>
        </Text>
        <OptionRow
          label={t('Date format:')}
          htmlFor="activity-import-date-format"
        >
          <Select
            id="activity-import-date-format"
            options={dateFormats.map(({ format, label }) => [format, label])}
            value={dateFormat}
            onChange={format => update({ dateFormat: format })}
            style={{ width: 140 }}
          />
        </OptionRow>
      </View>
    </View>
  );
}
