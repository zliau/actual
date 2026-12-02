import { Trans, useTranslation } from 'react-i18next';

import { styles } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { ActivityRow } from '@actual-app/core/types/models';

import { FinancialText } from '#components/FinancialText';
import { LabeledCheckbox } from '#components/forms/LabeledCheckbox';
import { ReconcileNumberInput as NumberInput } from '#components/modals/ImportHoldingsModal/ReconcileNumberInput';
import { useFormat } from '#hooks/useFormat';
import { formatQuantity } from '#investments';

import { getActivityRowView } from './activity-edits';
import type { ActivityEdit } from './activity-edits';
import {
  describeActivityRow,
  getActivitySubject,
  getActivitySymbol,
  getKindLabel,
} from './describeActivityRow';

type ActivityCardProps = {
  row: ActivityRow;
  edit: ActivityEdit | undefined;
  fileRow: number | undefined;
  currency: string;
  showDate: (date: string) => string;
  onEdit: (changes: ActivityEdit) => void;
};

// One line of the file, stacked for narrow screens
export function ActivityCard({
  row,
  edit,
  fileRow,
  currency,
  showDate,
  onEdit,
}: ActivityCardProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const view = getActivityRowView(row, edit);
  const subject = getActivitySubject(row);
  const label = `${getKindLabel(row.kind, t)} ${subject}`.trim();
  const title = (
    <View style={{ minWidth: 0 }}>
      <Text style={{ fontWeight: 500 }}>{label}</Text>
      <Text style={{ ...styles.tinyText, color: theme.pageTextLight }}>
        {row.date ? showDate(row.date) : '—'}
        {row.quantity > 0 &&
          ` · ${formatQuantity(getActivitySymbol(row), row.quantity)}`}
      </Text>
    </View>
  );

  return (
    <View
      style={{
        gap: 6,
        padding: '10px 12px',
        borderBottom: `1px solid ${theme.tableBorder}`,
        color: view.isSkipped ? theme.pageTextSubdued : theme.tableText,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {row.change ? (
          <LabeledCheckbox
            id={`activity-import-${row.index}`}
            checked={view.isSelected}
            onChange={event => onEdit({ isSelected: event.target.checked })}
          >
            {title}
          </LabeledCheckbox>
        ) : (
          title
        )}
        {row.amount !== 0 && (
          <FinancialText style={styles.tnum}>
            {format(row.amount, 'financial', currency)}
          </FinancialText>
        )}
      </View>
      <Text style={{ fontSize: 13 }}>
        {describeActivityRow(row, fileRow, t, showDate)}
      </Text>
      {(view.hasPrice || view.hasCost) && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {view.hasPrice && (
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ fontSize: 13 }}>
                <Trans>Price</Trans>
              </Text>
              <NumberInput
                label={t('Price of {{line}}', { line: label })}
                value={view.priceText}
                isMissing={view.isPriceMissing}
                disabled={!view.isSelected}
                height={styles.mobileMinHeight}
                onChange={priceText => onEdit({ priceText })}
              />
            </View>
          )}
          {view.hasCost && (
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ fontSize: 13 }}>
                <Trans>Cost each ({{ currency }})</Trans>
              </Text>
              <NumberInput
                label={t('Cost of each share of {{line}}', { line: label })}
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
