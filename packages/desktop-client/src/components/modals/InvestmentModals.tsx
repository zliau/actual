import type { InvestmentModal } from '#modals/investmentModals';

import { EditSecurityPriceModal } from './EditSecurityPriceModal';
import { EditSecuritySplitModal } from './EditSecuritySplitModal';
import { EditTradeModal } from './EditTradeModal';
import { HoldingDetailsModal } from './HoldingDetailsModal';
import { ImportActivityModal } from './ImportActivityModal/ImportActivityModal';
import { ImportHoldingsModal } from './ImportHoldingsModal/ImportHoldingsModal';
import { SecurityPriceSetupModal } from './SecurityPriceSetupModal';

// Shows one of the modals for investment accounts
export function InvestmentModals({ modal }: { modal: InvestmentModal }) {
  switch (modal.name) {
    case 'security-price-setup':
      return <SecurityPriceSetupModal />;
    case 'holding-details':
      return <HoldingDetailsModal {...modal.options} />;
    case 'edit-trade':
      return <EditTradeModal {...modal.options} />;
    case 'import-holdings':
      return <ImportHoldingsModal {...modal.options} />;
    case 'import-activity':
      return <ImportActivityModal {...modal.options} />;
    case 'edit-security-split':
      return <EditSecuritySplitModal {...modal.options} />;
    case 'edit-security-price':
      return <EditSecurityPriceModal {...modal.options} />;
    default:
      return null;
  }
}
