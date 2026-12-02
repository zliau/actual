import { useTranslation } from 'react-i18next';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { Select } from '@actual-app/components/select';
import { View } from '@actual-app/components/view';

import type { HoldingsFileRow } from '#investments';

type ColumnSelectsProps<Field extends string> = {
  // Keeps the ids of the controls apart from other imports'
  idPrefix: string;
  fields: Array<[Field, string]>;
  columns: string[];
  hasHeaderRow: boolean;
  firstRow: HoldingsFileRow | undefined;
  mappings: Record<Field, string | null>;
  onChange: (field: Field, column: string | null) => void;
};

// Which column of the file each field comes from
export function ColumnSelects<Field extends string>({
  idPrefix,
  fields,
  columns,
  hasHeaderRow,
  firstRow,
  mappings,
  onChange,
}: ColumnSelectsProps<Field>) {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();

  const columnOptions: Array<[string, string]> = [
    ['', t('None')],
    ...columns.map((column): [string, string] => [
      column,
      hasHeaderRow
        ? column
        : t('Column {{number}} ({{example}})', {
            number: Number(column) + 1,
            example: String(
              (firstRow as Record<string, string> | undefined)?.[column] ?? '',
            ),
          }),
    ]),
  ];

  return (
    <View
      style={{
        display: 'grid',
        // One pair of label and column a line on narrow screens
        gridTemplateColumns: isNarrowWidth ? 'auto 1fr' : 'auto 1fr auto 1fr',
        gap: '5px 10px',
        alignItems: 'center',
      }}
    >
      {fields.map(([field, label]) => (
        <View key={field} style={{ display: 'contents' }}>
          <label htmlFor={`${idPrefix}-column-${field}`}>{label}</label>
          <Select
            id={`${idPrefix}-column-${field}`}
            options={columnOptions}
            value={mappings[field] ?? ''}
            onChange={column => onChange(field, column || null)}
            style={{ minWidth: 0 }}
          />
        </View>
      ))}
    </View>
  );
}
