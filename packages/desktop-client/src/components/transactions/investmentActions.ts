import type { TFunction } from 'i18next';

import type { ContextMenuItem } from '#contextmenu/types';

// The context menu of a transaction an investment account wrote from its
// trades and prices, which are changed there instead
export function getInvestmentActions(t: TFunction): ContextMenuItem[] {
  return [
    {
      name: 'investment-locked',
      text: t('Change this in Holdings'),
      tooltip: t(
        'Actual writes this from your trades and prices. To change it, edit them in Holdings.',
      ),
      disabled: true,
    },
  ];
}
