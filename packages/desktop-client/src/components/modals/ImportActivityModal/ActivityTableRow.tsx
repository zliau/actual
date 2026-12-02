import { useTranslation } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { ActivityRow } from '@actual-app/core/types/models';

import { FinancialText } from '#components/FinancialText';
import { Checkbox } from '#components/forms';
import { ReconcileNumberInput as NumberInput } from '#components/modals/ImportHoldingsModal/ReconcileNumberInput';
import { useFormat } from '#hooks/useFormat';
import { formatQuantity } from '#investments';

import { getActivityRowView } from './activity-edits';
import type { ActivityEdit } from './activity-edits';
import {
  activityGridStyle as gridStyle,
  activityNumberStyle as numberStyle,
} from './activityTableStyles';
import {
  describeActivityRow,
  getActivitySubject,
  getActivitySymbol,
  getKindLabel,
} from './describeActivityRow';

type ActivityTableRowProps = {
  row: ActivityRow;
  edit: ActivityEdit | undefined;
  fileRow: number | undefined;
  currency: string;
  showDate: (date: string) => string;
  onEdit: (changes: ActivityEdit) => void;
};

// One line of the file, as a row of the table on wide screens
export function ActivityTableRow({
  row,
  edit,
  fileRow,
  currency,
  showDate,
  onEdit,
}: ActivityTableRowProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const view = getActivityRowView(row, edit);
  const subject = getActivitySubject(row);
  const label = `${getKindLabel(row.kind, t)} ${subject}`.trim();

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
            aria-label={t('Import {{line}} on {{date}}', {
              line: label,
              date: showDate(row.date),
            })}
            checked={view.isSelected}
            onChange={event => onEdit({ isSelected: event.target.checked })}
          />
        )}
      </View>
      <Text style={styles.tnum}>{row.date ? showDate(row.date) : '—'}</Text>
      <View style={{ minWidth: 0 }}>
        <Text style={{ fontWeight: 500 }}>{getKindLabel(row.kind, t)}</Text>
        {subject && (
          <Text
            style={{
              ...styles.tinyText,
              color: theme.pageTextLight,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {subject}
          </Text>
        )}
      </View>
      <Text style={numberStyle}>
        {row.quantity > 0
          ? formatQuantity(getActivitySymbol(row), row.quantity)
          : ''}
      </Text>
      <Text style={numberStyle}>
        {row.amount !== 0 && (
          <FinancialText>
            {format(row.amount, 'financial', currency)}
          </FinancialText>
        )}
      </Text>
      <Text style={{ fontSize: 13 }}>
        {describeActivityRow(row, fileRow, t, showDate)}
      </Text>
      <View>
        {view.hasPrice && (
          <NumberInput
            label={t('Price of {{line}}', { line: label })}
            value={view.priceText}
            isMissing={view.isPriceMissing}
            disabled={!view.isSelected}
            onChange={priceText => onEdit({ priceText })}
          />
        )}
      </View>
      <View>
        {view.hasCost && (
          <NumberInput
            label={t('Cost of each share of {{line}}', { line: label })}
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
