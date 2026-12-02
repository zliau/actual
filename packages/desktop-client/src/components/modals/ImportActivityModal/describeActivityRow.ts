import type { useTranslation } from 'react-i18next';

import { isOptionSymbol } from '@actual-app/core/shared/option-symbols';
import type { ActivityKind, ActivityRow } from '@actual-app/core/types/models';

import {
  formatQuantity,
  formatSecuritySymbol,
  formatShares,
} from '#investments';

import type { ActivityActionMeaning } from './activity-csv';

type T = ReturnType<typeof useTranslation>['t'];

// What each meaning of an action is called
export function getMeaningLabels(t: T): Record<ActivityActionMeaning, string> {
  return {
    buy: t('Buy'),
    sell: t('Sell'),
    dividend: t('Dividend'),
    'reinvested-dividend': t('Reinvested dividend'),
    'return-of-capital': t('Return of capital'),
    interest: t('Interest'),
    fee: t('Fee'),
    deposit: t('Deposit'),
    withdrawal: t('Withdrawal'),
    'shares-in': t('Shares in'),
    'shares-out': t('Shares out'),
    'transfer-in': t('Transfer in (shares or cash)'),
    'transfer-out': t('Transfer out (shares or cash)'),
    ignore: t('Leave out'),
  };
}

export function getKindLabel(kind: ActivityKind, t: T): string {
  return getMeaningLabels(t)[kind];
}

// What the line is about: a symbol, an option contract, or nothing for cash
export function getActivitySubject(row: ActivityRow): string {
  return row.instrument.type === 'cash'
    ? ''
    : formatSecuritySymbol(row.instrument.symbol);
}

// The symbol of the line's security, or nothing for cash
export function getActivitySymbol(row: ActivityRow): string {
  return row.instrument.type === 'cash' ? '' : row.instrument.symbol;
}

// What applying a line does, or why it changes nothing
export function describeActivityRow(
  row: ActivityRow,
  fileRow: number | undefined,
  t: T,
  formatDate: (date: string) => string,
): string {
  const changed = row.change?.action === 'trade' ? row.change.quantity : 0;
  // Shares, or an option's contracts
  const quantity = isOptionSymbol(getActivitySymbol(row))
    ? formatQuantity(getActivitySymbol(row), changed)
    : t('{{shares}} shares', { shares: formatShares(changed) });
  const match = row.match
    ? {
        what: row.match.notes || t('a transaction'),
        date: formatDate(row.match.date),
      }
    : null;

  switch (row.status) {
    case 'imported':
      return t('Already imported.');
    case 'matched':
      return t('Matches {{what}} on {{date}}.', match ?? {});
    case 'possible':
      if (row.reason === 'adjusted') {
        return t(
          'Probably counted by {{what}} on {{date}}, as from a holdings import. Tick to add anyway.',
          match ?? {},
        );
      }
      if (row.reason === 'cash-recorded') {
        return t(
          'Its cash is probably in Actual as {{what}} on {{date}}. If you tick it, delete that transaction.',
          match ?? {},
        );
      }
      return t(
        'Probably in Actual as {{what}} on {{date}}. Tick to add anyway.',
        match ?? {},
      );
    case 'held':
      return row.kind === 'shares-in'
        ? t('Already held. Tick to add {{quantity}} more anyway.', {
            quantity,
          })
        : t(
            'Moved out, usually to another broker. Tick to remove {{quantity}}.',
            { quantity },
          );
    case 'deposit':
      return t(
        'Matches nothing in Actual. Tick if it is new cash, not a move between brokers.',
      );
    case 'other-currency':
      return t('Another currency, left out.');
    case 'unsupported':
      return t('Left out: {{problem}}.', { problem: row.problem ?? '' });
    case 'invalid':
      return fileRow != null
        ? t('Row {{row}} left out: {{problem}}.', {
            row: fileRow,
            problem: row.problem ?? '',
          })
        : t('Left out: {{problem}}.', { problem: row.problem ?? '' });
    case 'new':
    default:
      if (row.reason === 'more-than-held') {
        return t(
          'Sells more than the account holds that day. Add the shares first.',
        );
      }
      if (row.kind === 'shares-in') {
        return t('Adds the missing {{quantity}}. Enter their cost.', {
          quantity,
        });
      }
      return t('New.');
  }
}
