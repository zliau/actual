import type {
  AccountEntity,
  ExchangeRateEntity,
  TransactionEntity,
} from '@actual-app/core/types/models';

// The modals for account currencies and exchange rates
export type CurrencyModal =
  | {
      name: 'account-currency';
      options: {
        accountId: AccountEntity['id'];
      };
    }
  | {
      name: 'transfer-amounts';
      options: {
        transactionId: TransactionEntity['id'];
        onSave?: () => void;
      };
    }
  | {
      name: 'exchange-rates';
      options: {
        // The currency to show rates for, against the main currency
        currency?: string;
      };
    }
  | {
      name: 'edit-exchange-rate';
      options: {
        fromCurrency: string;
        toCurrency: string;
        // The rate to change, otherwise a new rate is added
        exchangeRate?: ExchangeRateEntity;
        // The day of a new rate
        date?: string;
      };
    };

const CURRENCY_MODALS = new Set<string>([
  'account-currency',
  'transfer-amounts',
  'exchange-rates',
  'edit-exchange-rate',
]);

export function isCurrencyModal(modal: {
  name: string;
}): modal is CurrencyModal {
  return CURRENCY_MODALS.has(modal.name);
}
