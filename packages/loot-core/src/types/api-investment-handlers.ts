import type { APIAccountEntity } from '#server/api-models';
import type {
  AccountHoldings,
  ActivityChange,
  ActivityPreview,
  ImportActivity,
  ReconcileChange,
  ReconcilePosition,
  ReconcilePreview,
  SecurityEntity,
  SecurityExchange,
  SecurityPriceEntity,
  SecuritySplitEntity,
  TradeEntity,
  UpdateSecurityPricesResult,
} from '#types/models';

// The API for investment accounts: securities, their prices and splits,
// trades and holdings
export type InvestmentApiHandlers = {
  'api/securities-get': () => Promise<SecurityEntity[]>;

  'api/security-create': (arg: {
    symbol: string;
    exchange: SecurityExchange;
    name?: string | null;
  }) => Promise<SecurityEntity['id']>;

  'api/security-prices-get': (arg: {
    security: SecurityEntity['id'];
  }) => Promise<SecurityPriceEntity[]>;

  'api/security-price-set': (
    arg: Pick<SecurityPriceEntity, 'security' | 'date' | 'close'>,
  ) => Promise<SecurityPriceEntity['id']>;

  'api/security-price-delete': (
    arg: Pick<SecurityPriceEntity, 'id'>,
  ) => Promise<void>;

  'api/security-prices-update': () => Promise<UpdateSecurityPricesResult>;

  'api/security-splits-get': (arg: {
    security: SecurityEntity['id'];
  }) => Promise<SecuritySplitEntity[]>;

  'api/security-split-set': (
    arg: Pick<SecuritySplitEntity, 'security' | 'date' | 'ratio'>,
  ) => Promise<SecuritySplitEntity['id']>;

  'api/security-split-dismiss': (
    arg: Pick<SecuritySplitEntity, 'id'>,
  ) => Promise<void>;

  'api/security-split-delete': (
    arg: Pick<SecuritySplitEntity, 'id'>,
  ) => Promise<void>;

  'api/trades-get': (
    arg?: Partial<Pick<TradeEntity, 'account' | 'security'>>,
  ) => Promise<TradeEntity[]>;

  'api/trade-create': (
    arg: Pick<TradeEntity, 'account' | 'security' | 'date' | 'type'> & {
      quantity?: number;
      price?: number;
      fee?: number;
      withheld?: number;
      amount?: number;
      transfer_account?: TradeEntity['account'];
    },
  ) => Promise<TradeEntity['id']>;

  'api/trade-update': (arg: {
    id: TradeEntity['id'];
    fields: Partial<
      Pick<
        TradeEntity,
        'date' | 'type' | 'quantity' | 'price' | 'fee' | 'withheld' | 'amount'
      >
    >;
  }) => Promise<void>;

  'api/trade-delete': (arg: Pick<TradeEntity, 'id'>) => Promise<void>;

  'api/holdings-get': (arg: {
    account: APIAccountEntity['id'];
  }) => Promise<AccountHoldings>;

  'api/holdings-reconcile-preview': (arg: {
    account: APIAccountEntity['id'];
    date: string;
    positions: ReconcilePosition[];
    cash?: number | null;
  }) => Promise<ReconcilePreview>;

  'api/holdings-reconcile-apply': (arg: {
    account: APIAccountEntity['id'];
    date: string;
    changes: ReconcileChange[];
    cashAdjustment?: number;
  }) => Promise<{ trades: Array<TradeEntity['id']> }>;

  'api/investment-activity-preview': (arg: {
    account: APIAccountEntity['id'];
    activities: ImportActivity[];
  }) => Promise<ActivityPreview>;

  'api/investment-activity-apply': (arg: {
    account: APIAccountEntity['id'];
    changes: ActivityChange[];
  }) => Promise<{ trades: Array<TradeEntity['id']>; transactions: string[] }>;
};
