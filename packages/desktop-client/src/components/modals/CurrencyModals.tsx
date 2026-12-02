import type { CurrencyModal } from '#modals/currencyModals';

import { AccountCurrencyModal } from './AccountCurrencyModal';
import { EditExchangeRateModal } from './EditExchangeRateModal';
import { ExchangeRatesModal } from './ExchangeRatesModal';
import { TransferAmountsModal } from './TransferAmountsModal';

// Shows one of the modals for account currencies and exchange rates
export function CurrencyModals({ modal }: { modal: CurrencyModal }) {
  switch (modal.name) {
    case 'account-currency':
      return <AccountCurrencyModal {...modal.options} />;
    case 'exchange-rates':
      return <ExchangeRatesModal {...modal.options} />;
    case 'edit-exchange-rate':
      return <EditExchangeRateModal {...modal.options} />;
    case 'transfer-amounts':
      return <TransferAmountsModal {...modal.options} />;
    default:
      return null;
  }
}
