import { Trans } from 'react-i18next';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { ActivityRow } from '@actual-app/core/types/models';

import type { ActivityEdit, ActivityEdits } from './activity-edits';
import { ActivityCard } from './ActivityCard';
import { ActivityTableRow } from './ActivityTableRow';
import {
  activityGridStyle as gridStyle,
  activityNumberStyle as numberStyle,
} from './activityTableStyles';

type ActivityTableProps = {
  rows: ActivityRow[];
  edits: ActivityEdits;
  // The file row each line came from, counting from 1
  fileRows: number[];
  currency: string;
  showDate: (date: string) => string;
  onEdit: (key: string, edit: ActivityEdit) => void;
};

// The lines of the file compared with the account, where they are ticked and
// prices and costs filled in
export function ActivityTable({
  rows,
  edits,
  fileRows,
  currency,
  showDate,
  onEdit,
}: ActivityTableProps) {
  // Narrow screens stack each line instead of showing columns
  const { isNarrowWidth } = useResponsive();

  return (
    <View
      style={{
        border: `1px solid ${theme.tableBorder}`,
        borderRadius: 6,
        overflow: 'hidden',
      }}
    >
      {!isNarrowWidth && (
        <View
          style={{
            ...gridStyle,
            color: theme.tableHeaderText,
            backgroundColor: theme.tableHeaderBackground,
            borderBottom: `1px solid ${theme.tableBorder}`,
            fontSize: 13,
          }}
        >
          <span />
          <Text>
            <Trans>Date</Trans>
          </Text>
          <Text>
            <Trans>Activity</Trans>
          </Text>
          <Text style={numberStyle}>
            <Trans>Shares</Trans>
          </Text>
          <Text style={numberStyle}>
            <Trans>Amount</Trans>
          </Text>
          <Text>
            <Trans>In Actual</Trans>
          </Text>
          <Text style={numberStyle}>
            <Trans>Price</Trans>
          </Text>
          <Text style={numberStyle}>
            <Trans>Cost each ({{ currency }})</Trans>
          </Text>
        </View>
      )}
      <View
        style={{
          maxHeight: isNarrowWidth ? undefined : 340,
          overflowY: 'auto',
          backgroundColor: theme.tableBackground,
        }}
      >
        {rows.length === 0 && (
          <Text
            style={{
              padding: '20px 10px',
              textAlign: 'center',
              color: theme.pageTextSubdued,
            }}
          >
            <Trans>The file has no activity to import.</Trans>
          </Text>
        )}
        {rows.map(row => {
          const key = row.importedId;
          const edit = edits[key];
          const props = {
            row,
            edit,
            fileRow: fileRows[row.index],
            currency,
            showDate,
            onEdit: (changes: ActivityEdit) =>
              onEdit(key, { ...edit, ...changes }),
          };
          return isNarrowWidth ? (
            <ActivityCard key={key} {...props} />
          ) : (
            <ActivityTableRow key={key} {...props} />
          );
        })}
      </View>
    </View>
  );
}
