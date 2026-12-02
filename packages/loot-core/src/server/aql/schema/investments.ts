// The parts of the schema for investment accounts, spread into the schema in
// index.ts

function f(type: string, opts?: Record<string, unknown>) {
  return { type, ...opts };
}

export const transactionInvestmentFields = {
  // Set on the transactions investment accounts write themselves: 'trade' or
  // 'market-value'
  investment_type: f('string'),
};

export const accountInvestmentFields = {
  investment: f('boolean'),
};

export const investmentTables = {
  securities: {
    id: f('id'),
    symbol: f('string', { required: true }),
    exchange: f('string', { required: true }),
    name: f('string'),
    currency: f('string', { required: true }),
    tombstone: f('boolean'),
  },
  security_prices: {
    id: f('id'),
    security: f('id', { ref: 'securities', required: true }),
    date: f('date', { required: true }),
    close: f('float', { required: true }),
    source: f('string'),
    tombstone: f('boolean'),
  },
  security_splits: {
    id: f('id'),
    security: f('id', { ref: 'securities', required: true }),
    date: f('date', { required: true }),
    ratio: f('float', { required: true }),
    status: f('string', { required: true }),
    tombstone: f('boolean'),
  },
  dividend_suggestions: {
    id: f('id'),
    account: f('id', { ref: 'accounts', required: true }),
    security: f('id', { ref: 'securities', required: true }),
    date: f('date', { required: true }),
    per_share: f('float', { required: true }),
    status: f('string', { required: true }),
    tombstone: f('boolean'),
  },
  trades: {
    id: f('id'),
    account: f('id', { ref: 'accounts', required: true }),
    security: f('id', { ref: 'securities', required: true }),
    date: f('date', { required: true }),
    type: f('string', { required: true }),
    quantity: f('float', { required: true }),
    price: f('float', { required: true }),
    fee: f('integer', { default: 0 }),
    withheld: f('float', { default: 0 }),
    amount: f('integer', { default: 0 }),
    transfer_id: f('id', { ref: 'trades' }),
    transaction_id: f('id', { ref: 'transactions' }),
    tombstone: f('boolean'),
  },
};
