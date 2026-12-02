import { Trans, useTranslation } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { ReconcileRow } from '@actual-app/core/types/models';

import { LabeledCheckbox } from '#components/forms/LabeledCheckbox';
import { formatQuantity, formatSecuritySymbol } from '#investments';

import { getRowKey, getRowView } from './reconcile-edits';
import type { RowEdit } from './reconcile-edits';
import { ReconcileChangeCell } from './ReconcileChangeCell';
import { ReconcileNumberInput as NumberInput } from './ReconcileNumberInput';

type ReconcileCardProps = {
  row: ReconcileRow;
  edit: RowEdit | undefined;
  fileRow: number | undefined;
  currency: string;
  onEdit: (changes: RowEdit) => void;
};

// One security of the comparison, stacked to fit a narrow screen
export function ReconcileCard({
  row,
  edit,
  fileRow,
  currency,
  onEdit,
}: ReconcileCardProps) {
  const { t } = useTranslation();
  const view = getRowView(row, edit);
  const held = formatQuantity(row.symbol, row.held);
  const imported =
    row.imported == null ? '—' : formatQuantity(row.symbol, row.imported);

  const symbol = (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ fontWeight: 500 }}>
        {row.symbol ? formatSecuritySymbol(row.symbol) : '—'}
      </Text>
      {row.name && (
        <Text
          style={{
            ...styles.tinyText,
            color: theme.pageTextLight,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {row.name}
        </Text>
      )}
    </View>
  );

  return (
    <View
      style={{
        padding: '10px 12px',
        gap: 8,
        borderBottom: `1px solid ${theme.tableBorder}`,
        color: view.isSkipped ? theme.pageTextSubdued : theme.tableText,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {row.change ? (
          <LabeledCheckbox
            id={`holdings-import-${getRowKey(row)}`}
            checked={view.isSelected}
            onChange={event => onEdit({ isSelected: event.target.checked })}
            style={{ minHeight: styles.mobileMinHeight }}
          >
            {symbol}
          </LabeledCheckbox>
        ) : (
          symbol
        )}
        {!view.isSkipped && (
          <Text
            style={{
              ...styles.tnum,
              color: theme.pageTextLight,
              fontSize: 13,
              textAlign: 'right',
            }}
          >
            <Trans>
              {{ held }} in Actual, {{ imported }} in file
            </Trans>
          </Text>
        )}
      </View>

      <ReconcileChangeCell
        row={row}
        type={view.type}
        isSelected={view.isSelected}
        fileRow={fileRow}
        height={styles.mobileMinHeight}
        onEdit={onEdit}
      />

      {row.change && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontSize: 13, color: theme.pageTextLight }}>
              <Trans>Price</Trans>
            </Text>
            <NumberInput
              label={t('Price of {{symbol}}', { symbol: row.symbol })}
              value={view.priceText}
              isMissing={view.isPriceMissing}
              disabled={!view.isSelected}
              height={styles.mobileMinHeight}
              onChange={priceText => onEdit({ priceText })}
            />
          </View>
          {view.type === 'adjust-in' && (
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ fontSize: 13, color: theme.pageTextLight }}>
                <Trans>Cost each ({{ currency }})</Trans>
              </Text>
              <NumberInput
                label={t('Cost of each {{symbol}} share', {
                  symbol: row.symbol,
                })}
                value={view.costText}
                isMissing={view.isCostMissing}
                disabled={!view.isSelected}
                height={styles.mobileMinHeight}
                onChange={costText => onEdit({ costText })}
              />
            </View>
          )}
        </View>
      )}
    </View>
  );
}
