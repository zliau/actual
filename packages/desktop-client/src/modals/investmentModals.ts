import type {
  AccountEntity,
  DividendSuggestion,
  SecurityEntity,
  SecurityPriceEntity,
  SecuritySplitEntity,
  TradeEntity,
} from '@actual-app/core/types/models';

// The modals for investment accounts
export type InvestmentModal =
  | {
      name: 'security-price-setup';
      options: Record<string, never>;
    }
  | {
      name: 'holding-details';
      options: {
        account: AccountEntity['id'];
        security: SecurityEntity['id'];
        symbol: string;
        currency: string;
        // A closed account keeps its history but takes no new trades
        isReadOnly: boolean;
      };
    }
  | {
      name: 'edit-trade';
      options: {
        account: AccountEntity['id'];
        currency: string;
        // The trade to change, otherwise a new trade is added
        trade?: TradeEntity;
        // The symbol of the trade, fixed once it is stored
        symbol?: string;
        // A suggested dividend to record, as cash or reinvested
        dividend?: DividendSuggestion;
        type?: 'dividend' | 'reinvested-dividend';
      };
    }
  | {
      name: 'import-holdings';
      options: {
        account: AccountEntity['id'];
        currency: string;
        // The holdings file to compare with the account
        filename: string;
      };
    }
  | {
      name: 'import-activity';
      options: {
        account: AccountEntity['id'];
        currency: string;
        // The activity file to import into the account
        filename: string;
      };
    }
  | {
      name: 'edit-security-split';
      options: {
        security: SecurityEntity['id'];
        symbol: string;
        // The split to change, otherwise a new split is added
        split?: SecuritySplitEntity;
      };
    }
  | {
      name: 'edit-security-price';
      options: {
        security: SecurityEntity['id'];
        symbol: string;
        currency: string;
        // The price to change, otherwise a new price is added
        price?: SecurityPriceEntity;
      };
    };

const INVESTMENT_MODALS = new Set<string>([
  'security-price-setup',
  'holding-details',
  'edit-trade',
  'import-holdings',
  'import-activity',
  'edit-security-split',
  'edit-security-price',
]);

export function isInvestmentModal(modal: {
  name: string;
}): modal is InvestmentModal {
  return INVESTMENT_MODALS.has(modal.name);
}
