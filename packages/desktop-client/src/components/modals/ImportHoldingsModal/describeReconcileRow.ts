import type { useTranslation } from 'react-i18next';

import { isOptionSymbol } from '@actual-app/core/shared/option-symbols';
import type { ReconcileRow } from '@actual-app/core/types/models';

import { formatQuantity, formatSharePrice } from '#investments';

// What happens to a row that isn't a removal
export function describeReconcileRow(
  row: ReconcileRow,
  fileRow: number | undefined,
  t: ReturnType<typeof useTranslation>['t'],
): string {
  switch (row.status) {
    case 'same':
      return row.importedAverageCost != null &&
        Math.abs(row.importedAverageCost - row.heldAverageCost) >= 0.005
        ? t('No change. Keeps its cost of {{held}}; the file says {{file}}.', {
            held: formatSharePrice(row.heldAverageCost),
            // To the cent, as a converted cost can run to many decimals
            file: formatSharePrice(
              Math.round(row.importedAverageCost * 100) / 100,
            ),
          })
        : t('No change');
    case 'new':
    case 'more': {
      const shares = formatQuantity(row.symbol, row.change?.quantity ?? 0);
      const amount =
        row.change?.type === 'adjust-in' ? row.change.amount : null;
      // Some brokers give an option's cost per contract rather than per
      // share, which would make it 100 times too much, so its total shows
      return isOptionSymbol(row.symbol) && amount != null
        ? t('Add {{shares}} (adjustment), costing {{total}} in all', {
            shares,
            total: formatSharePrice(amount / 100),
          })
        : t('Add {{shares}} (adjustment)', { shares });
    }
    case 'other-currency':
      return t('Another currency, left out');
    case 'invalid':
      switch (row.problem) {
        case 'quantity':
          return t("Row {{row}}: the shares can't be read", { row: fileRow });
        case 'short':
          return t("Row {{row}}: a short position, which isn't supported", {
            row: fileRow,
          });
        case 'average-cost':
          return t("Row {{row}}: the cost can't be read", { row: fileRow });
        default:
          return t("Row {{row}}: the symbol can't be read", { row: fileRow });
      }
    default:
      return '';
  }
}
