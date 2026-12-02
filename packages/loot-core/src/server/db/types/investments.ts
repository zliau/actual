// Database types for investment accounts
import type { TradeType } from '#types/models';

import type { DbAccount } from './index';

export type DbSecurity = {
  id: string;
  symbol: string;
  exchange: 'US' | 'TSX';
  name?: string | null;
  currency: string;
  tombstone: 1 | 0;
};

export type DbSecurityPrice = {
  id: string;
  security: DbSecurity['id'];
  date: number;
  close: number;
  source: 'api' | 'manual';
  tombstone: 1 | 0;
};

export type DbSecuritySplit = {
  id: string;
  security: DbSecurity['id'];
  date: number;
  ratio: number;
  status: 'suggested' | 'confirmed' | 'dismissed';
  tombstone: 1 | 0;
};

export type DbDividendSuggestion = {
  id: string;
  account: DbAccount['id'];
  security: DbSecurity['id'];
  date: number;
  per_share: number;
  status: 'suggested' | 'dismissed' | 'recorded';
  tombstone: 1 | 0;
};

export type DbTrade = {
  id: string;
  account: DbAccount['id'];
  security: DbSecurity['id'];
  date: number;
  type: TradeType;
  quantity: number;
  price: number;
  fee: number;
  withheld?: number | null;
  amount?: number | null;
  transfer_id?: string | null;
  transaction_id?: string | null;
  tombstone: 1 | 0;
};
