import type { SecurityExchange, TradeEntity } from './investment';

// A position as a broker reports it, to compare with what an account holds
export type ReconcilePosition = {
  // As the broker writes it. An exchange suffix like `XGRO:CA` or `SHOP.TO`
  // is understood.
  symbol: string;
  // Leave out to use the exchange of the account's currency
  exchange?: SecurityExchange | null;
  // Positions in another currency than the account's are left out, so one
  // statement can be compared with an account for each currency
  currency?: string | null;
  name?: string | null;
  // Shares, or contracts of an option, as brokers list them. Negative for a
  // short position, which isn't supported.
  quantity: number;
  // Per share, in whole units of the account's currency. For an option, per
  // share of its contracts, as its price is quoted.
  averageCost?: number | null;
  // Per share on the day compared, in whole units of the account's currency
  price?: number | null;
};

// How a security compares: the same shares, shares the account doesn't hold
// at all or holds fewer or more of, held shares missing from the positions,
// or a position that was left out or couldn't be read
export type ReconcileStatus =
  | 'same'
  | 'new'
  | 'more'
  | 'fewer'
  | 'missing'
  | 'other-currency'
  | 'invalid';

export type ReconcileTradeType = Extract<
  TradeEntity['type'],
  'adjust-in' | 'adjust-out' | 'sell'
>;

// A trade that brings what the account holds in line with a position
export type ReconcileChange = {
  symbol: string;
  name?: string | null;
  type: ReconcileTradeType;
  quantity: number;
  // Per share, in whole units of the account's currency
  price: number;
  // For an adjust-in, what the shares cost in all, in cents
  amount?: number;
  // For a sell, in cents
  fee?: number;
};

export type ReconcileRow = {
  // The positions this row comes from, by index. Several positions of one
  // security are added together. Empty for a holding missing from them.
  positions: number[];
  symbol: string;
  name: string | null;
  status: ReconcileStatus;
  // Why an invalid position couldn't be read
  problem?: 'symbol' | 'quantity' | 'short' | 'average-cost';
  held: number;
  // Per share, in whole units of the account's currency. 0 when none is held.
  heldAverageCost: number;
  imported: number | null;
  importedAverageCost: number | null;
  // Per share on the day, to value the shares that change: the latest stored
  // close, else the position's price, else its average cost
  price: number | null;
  // The suggested trade, with a price or cost left null when none is known.
  // None when nothing needs to change, or nothing can.
  change:
    | (Omit<ReconcileChange, 'price' | 'amount'> & {
        price: number | null;
        amount?: number | null;
      })
    | null;
  // Whether the change should be made unless the user says otherwise.
  // Holdings missing from the positions are only removed if asked, since the
  // positions might leave some out.
  isSuggested: boolean;
};

export type ReconcilePreview = {
  date: string;
  rows: ReconcileRow[];
  cash: {
    // The account's cash at the end of the day, in cents
    held: number;
    imported: number | null;
  };
};
