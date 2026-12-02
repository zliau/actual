import { send } from '@actual-app/core/platform/client/connection';
import type { APIAccountEntity } from '@actual-app/core/server/api-models';
import type {
  ActivityChange,
  ImportActivity,
  ReconcileChange,
  ReconcilePosition,
  SecurityEntity,
  SecurityExchange,
  SecurityPriceEntity,
  SecuritySplitEntity,
  TradeEntity,
} from '@actual-app/core/types/models';

// Methods for investment accounts: securities, their prices and splits,
// trades and holdings

export function getSecurities() {
  return send('api/securities-get');
}

export function createSecurity(security: {
  symbol: string;
  exchange: SecurityExchange;
  name?: string | null;
}) {
  return send('api/security-create', security);
}

export function getSecurityPrices(security: SecurityEntity['id']) {
  return send('api/security-prices-get', { security });
}

export function setSecurityPrice(
  price: Pick<SecurityPriceEntity, 'security' | 'date' | 'close'>,
) {
  return send('api/security-price-set', price);
}

export function deleteSecurityPrice(id: SecurityPriceEntity['id']) {
  return send('api/security-price-delete', { id });
}

export function updateSecurityPrices() {
  return send('api/security-prices-update');
}

export function getSecuritySplits(security: SecurityEntity['id']) {
  return send('api/security-splits-get', { security });
}

export function setSecuritySplit(
  split: Pick<SecuritySplitEntity, 'security' | 'date' | 'ratio'>,
) {
  return send('api/security-split-set', split);
}

export function dismissSecuritySplit(id: SecuritySplitEntity['id']) {
  return send('api/security-split-dismiss', { id });
}

export function deleteSecuritySplit(id: SecuritySplitEntity['id']) {
  return send('api/security-split-delete', { id });
}

export function getTrades(
  filter?: Partial<Pick<TradeEntity, 'account' | 'security'>>,
) {
  return send('api/trades-get', filter);
}

export function addTrade(
  trade: Pick<TradeEntity, 'account' | 'security' | 'date' | 'type'> & {
    quantity?: number;
    price?: number;
    fee?: number;
    withheld?: number;
    amount?: number;
    transfer_account?: TradeEntity['account'];
  },
) {
  return send('api/trade-create', trade);
}

export function updateTrade(
  id: TradeEntity['id'],
  fields: Partial<
    Pick<
      TradeEntity,
      'date' | 'type' | 'quantity' | 'price' | 'fee' | 'withheld' | 'amount'
    >
  >,
) {
  return send('api/trade-update', { id, fields });
}

export function deleteTrade(id: TradeEntity['id']) {
  return send('api/trade-delete', { id });
}

export function getHoldings(account: APIAccountEntity['id']) {
  return send('api/holdings-get', { account });
}

export function previewHoldingsReconcile(
  account: APIAccountEntity['id'],
  date: string,
  positions: ReconcilePosition[],
  cash?: number | null,
) {
  return send('api/holdings-reconcile-preview', {
    account,
    date,
    positions,
    cash,
  });
}

export function applyHoldingsReconcile(
  account: APIAccountEntity['id'],
  date: string,
  changes: ReconcileChange[],
  cashAdjustment?: number,
) {
  return send('api/holdings-reconcile-apply', {
    account,
    date,
    changes,
    cashAdjustment,
  });
}

export function previewInvestmentActivity(
  account: APIAccountEntity['id'],
  activities: ImportActivity[],
) {
  return send('api/investment-activity-preview', { account, activities });
}

export function applyInvestmentActivity(
  account: APIAccountEntity['id'],
  changes: ActivityChange[],
) {
  return send('api/investment-activity-apply', { account, changes });
}
