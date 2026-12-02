import { Trans, useTranslation } from 'react-i18next';

import { Select } from '@actual-app/components/select';
import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { ReconcileRow } from '@actual-app/core/types/models';

import { formatQuantity, visuallyHiddenStyle } from '#investments';

import { describeReconcileRow } from './describeReconcileRow';
import type { getRowType, RowEdit } from './reconcile-edits';

type ReconcileChangeCellProps = {
  row: ReconcileRow;
  type: ReturnType<typeof getRowType>;
  isSelected: boolean;
  fileRow: number | undefined;
  height?: number;
  onEdit: (changes: RowEdit) => void;
};

// What happens to a security: a choice between removing and selling extra
// shares, or a description of anything else
export function ReconcileChangeCell({
  row,
  type,
  isSelected,
  fileRow,
  height,
  onEdit,
}: ReconcileChangeCellProps) {
  const { t } = useTranslation();
  const shares = formatQuantity(row.symbol, row.change?.quantity ?? 0);
  const selectId = `holdings-import-removal-${row.symbol}`;

  return (
    <View style={{ minWidth: 0 }}>
      {type === 'adjust-out' || type === 'sell' ? (
        <>
          <label htmlFor={selectId} style={visuallyHiddenStyle}>
            {t('How {{symbol}} shares leave', { symbol: row.symbol })}
          </label>
          <Select
            id={selectId}
            options={[
              ['adjust-out', t('Remove {{shares}} (adjustment)', { shares })],
              ['sell', t('Sell {{shares}}', { shares })],
            ]}
            value={type}
            onChange={removal => onEdit({ removal })}
            disabled={!isSelected}
            style={height != null ? { height } : undefined}
          />
        </>
      ) : (
        <Text>{describeReconcileRow(row, fileRow, t)}</Text>
      )}
      {row.status === 'missing' && (
        <Text style={{ ...styles.tinyText, color: theme.pageTextLight }}>
          <Trans>Not in the file</Trans>
        </Text>
      )}
    </View>
  );
}
