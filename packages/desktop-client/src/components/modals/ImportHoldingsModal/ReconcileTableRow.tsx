import { useTranslation } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { ReconcileRow } from '@actual-app/core/types/models';

import { Checkbox } from '#components/forms';
import { formatQuantity, formatSecuritySymbol } from '#investments';

import { getRowView } from './reconcile-edits';
import type { RowEdit } from './reconcile-edits';
import { ReconcileChangeCell } from './ReconcileChangeCell';
import { ReconcileNumberInput as NumberInput } from './ReconcileNumberInput';
import {
  reconcileGridStyle as gridStyle,
  reconcileNumberStyle as numberStyle,
} from './reconcileTableStyles';

type ReconcileTableRowProps = {
  row: ReconcileRow;
  edit: RowEdit | undefined;
  fileRow: number | undefined;
  onEdit: (changes: RowEdit) => void;
};

// One security of the comparison, as a row of the table on wide screens
export function ReconcileTableRow({
  row,
  edit,
  fileRow,
  onEdit,
}: ReconcileTableRowProps) {
  const { t } = useTranslation();
  const view = getRowView(row, edit);

  return (
    <View
      style={{
        ...gridStyle,
        borderBottom: `1px solid ${theme.tableBorder}`,
        color: view.isSkipped ? theme.pageTextSubdued : theme.tableText,
      }}
    >
      <View>
        {row.change && (
          <Checkbox
            aria-label={t('Change {{symbol}}', { symbol: row.symbol })}
            checked={view.isSelected}
            onChange={event => onEdit({ isSelected: event.target.checked })}
          />
        )}
      </View>
      <View style={{ minWidth: 0 }}>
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
      <Text style={numberStyle}>
        {view.isSkipped ? '' : formatQuantity(row.symbol, row.held)}
      </Text>
      <Text style={numberStyle}>
        {row.imported == null ? '' : formatQuantity(row.symbol, row.imported)}
      </Text>
      <ReconcileChangeCell
        row={row}
        type={view.type}
        isSelected={view.isSelected}
        fileRow={fileRow}
        onEdit={onEdit}
      />
      <View>
        {row.change && (
          <NumberInput
            label={t('Price of {{symbol}}', { symbol: row.symbol })}
            value={view.priceText}
            isMissing={view.isPriceMissing}
            disabled={!view.isSelected}
            onChange={priceText => onEdit({ priceText })}
          />
        )}
      </View>
      <View>
        {view.type === 'adjust-in' && (
          <NumberInput
            label={t('Cost of each {{symbol}} share', { symbol: row.symbol })}
            value={view.costText}
            isMissing={view.isCostMissing}
            disabled={!view.isSelected}
            onChange={costText => onEdit({ costText })}
          />
        )}
      </View>
    </View>
  );
}
