import type { SecurityExchange, TradeEntity } from './investment';

// What a line of a broker's activity is. Interest and fees are cash in and
// out that stay in the account; deposits and withdrawals move cash in from or
// out to somewhere else, which may already be in Actual.
export type ActivityKind =
  | 'buy'
  | 'sell'
  | 'dividend'
  | 'reinvested-dividend'
  | 'return-of-capital'
  | 'interest'
  | 'fee'
  | 'deposit'
  | 'withdrawal'
  | 'shares-in'
  | 'shares-out';

// A line of a broker's activity, as read from its file or service. Signs are
// ignored: the kind says which way shares and cash go.
export type ImportActivity = {
  // The broker's own id for the line. Without one, an id is made from the
  // line's date, kind, symbol, quantity and amount.
  id?: string | null;
  // YYYY-MM-DD, the day of the trade rather than its settlement
  date: string;
  kind: ActivityKind;
  // As the broker writes it. An exchange suffix like `XGRO:CA` or `SHOP.TO`
  // and option symbols like `MU 270115C00840000` are understood.
  symbol?: string | null;
  // Leave out to use the exchange of the account's currency
  exchange?: SecurityExchange | null;
  name?: string | null;
  quantity?: number | null;
  // Per share or contract, in whole units of the account's currency
  price?: number | null;
  // The cash the line moves, in cents
  amount?: number | null;
  // In cents. Without one, a buy or sell's fee is the difference between its
  // amount and its shares at its price.
  fee?: number | null;
  // Lines in another currency than the account's are left out
  currency?: string | null;
  description?: string | null;
};

// An option contract, read from its symbol
export type OptionContract = {
  underlying: string;
  // YYYY-MM-DD
  expiry: string;
  right: 'call' | 'put';
  strike: number;
  // Shares each contract is for
  multiplier: number;
};

// What a line is about: shares of a security, an option contract, or only
// cash
export type ActivityInstrument =
  | { type: 'security'; symbol: string; exchange: SecurityExchange }
  | { type: 'option'; symbol: string; contract: OptionContract }
  | { type: 'cash' };

// How a line compares with the account:
// - new: not in Actual, and suggested
// - imported: already imported, by its id
// - matched: a trade or transaction entered by hand matches it exactly, and is
//   given the line's id so it isn't matched again
// - possible: something close is in Actual, so the line is shown unticked
// - held: shares moved in that the account already holds, or moved out, as
//   when changing brokers within one account; shown unticked
// - deposit: cash moved in or out that matches nothing; it may be cash moved
//   between brokers, so it's shown unticked
// - other-currency / unsupported / invalid: left out, with the reason
export type ActivityStatus =
  | 'new'
  | 'imported'
  | 'matched'
  | 'possible'
  | 'held'
  | 'deposit'
  | 'other-currency'
  | 'unsupported'
  | 'invalid';

export type ActivityTradeType = Extract<
  TradeEntity['type'],
  | 'buy'
  | 'sell'
  | 'dividend'
  | 'reinvested-dividend'
  | 'return-of-capital'
  | 'adjust-in'
  | 'adjust-out'
>;

// What applying a line does: record a trade or a cash transaction, or give an
// existing trade's or transaction's cash its id
export type ActivityChange =
  | {
      action: 'trade';
      importedId: string;
      date: string;
      symbol: string;
      name?: string | null;
      type: ActivityTradeType;
      quantity: number;
      // null when the line has none, to be filled in
      price: number | null;
      fee: number;
      // In cents: a dividend or return of capital's cash, or what an
      // adjust-in's shares cost; null when an adjust-in's cost is unknown
      amount: number | null;
    }
  | {
      action: 'cash';
      importedId: string;
      date: string;
      // In cents, positive into the account
      amount: number;
      notes: string;
    }
  | {
      action: 'link';
      importedId: string;
      // The transaction to give the id to: a trade's cash, or a cash line
      transaction: string;
    };

// Something in Actual a line matched
export type ActivityMatch = {
  transaction: string;
  date: string;
  notes: string | null;
  amount: number;
};

export type ActivityRow = {
  // The line's place in the list given
  index: number;
  importedId: string;
  date: string;
  kind: ActivityKind;
  instrument: ActivityInstrument;
  quantity: number;
  // In cents, positive into the account
  amount: number;
  status: ActivityStatus;
  problem?: string;
  // Why a line was left unticked though it could be applied:
  // - `adjusted`: an adjustment on or after its date, as from a holdings
  //   import, already counts its shares
  // - `cash-recorded`: its cash is already in the account as a transaction
  //   that isn't a trade's
  // - `more-than-held`: it sells more than the account holds that day
  reason?: 'adjusted' | 'cash-recorded' | 'more-than-held';
  match: ActivityMatch | null;
  // What applying the line does, or null when it changes nothing
  change: ActivityChange | null;
  isSuggested: boolean;
};

export type ActivityPreview = {
  rows: ActivityRow[];
};
