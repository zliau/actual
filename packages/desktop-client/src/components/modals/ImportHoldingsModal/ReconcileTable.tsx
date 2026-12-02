import { Trans } from 'react-i18next';

import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { ReconcileRow } from '@actual-app/core/types/models';

import { getRowKey } from './reconcile-edits';
import type { RowEdit, RowEdits } from './reconcile-edits';
import { ReconcileCard } from './ReconcileCard';
import { ReconcileTableRow } from './ReconcileTableRow';
import {
  reconcileGridStyle as gridStyle,
  reconcileNumberStyle as numberStyle,
} from './reconcileTableStyles';

type ReconcileTableProps = {
  rows: ReconcileRow[];
  edits: RowEdits;
  // The file row each position came from, counting from 1
  fileRows: number[];
  currency: string;
  onEdit: (key: string, edit: RowEdit) => void;
};

// The comparison of the file with the account, a row for each security, where
// changes are ticked and prices and costs filled in
export function ReconcileTable({
  rows,
  edits,
  fileRows,
  currency,
  onEdit,
}: ReconcileTableProps) {
  // Narrow screens stack each security instead of showing columns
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
            <Trans>Symbol</Trans>
          </Text>
          <Text style={numberStyle}>
            <Trans>In Actual</Trans>
          </Text>
          <Text style={numberStyle}>
            <Trans>In file</Trans>
          </Text>
          <Text>
            <Trans>Change</Trans>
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
          maxHeight: isNarrowWidth ? undefined : 320,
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
            <Trans>The file has no holdings to compare.</Trans>
          </Text>
        )}
        {rows.map(row => {
          const key = getRowKey(row);
          const edit = edits[key];
          return isNarrowWidth ? (
            <ReconcileCard
              key={key}
              row={row}
              edit={edit}
              fileRow={fileRows[row.positions[0]]}
              currency={currency}
              onEdit={changes => onEdit(key, { ...edit, ...changes })}
            />
          ) : (
            <ReconcileTableRow
              key={key}
              row={row}
              edit={edit}
              fileRow={fileRows[row.positions[0]]}
              onEdit={changes => onEdit(key, { ...edit, ...changes })}
            />
          );
        })}
      </View>
    </View>
  );
}
