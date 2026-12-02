import React from 'react';

// The objects of the investments API, spread into `objects` in types.jsx,
// which passes in its `types`
export function getInvestmentObjects(types) {
  return {
    security: [
      { name: 'id', type: types.id, description: 'The exchange and symbol.' },
      { name: 'symbol', type: 'string', required: true },
      {
        name: 'exchange',
        type: 'string',
        required: true,
        description: (
          <span>
            <code>US</code> or <code>TSX</code>.
          </span>
        ),
      },
      { name: 'name', type: 'string | null' },
      {
        name: 'currency',
        type: 'string',
        description: 'Set by the exchange.',
      },
    ],

    trade: [
      { name: 'id', type: types.id },
      { name: 'account', type: types.id, required: true },
      { name: 'security', type: types.id, required: true },
      { name: 'date', type: types.date, required: true },
      {
        name: 'type',
        type: 'string',
        required: true,
        description: (
          <span>
            <code>buy</code>, <code>sell</code>, <code>vest</code>,{' '}
            <code>dividend</code>, <code>reinvested-dividend</code>,{' '}
            <code>return-of-capital</code>, <code>move-out</code> or{' '}
            <code>move-in</code>. A reinvested dividend is shares a dividend
            bought, and moves no cash. A return of capital lowers what the
            shares cost, and anything past zero is a realized gain. A vest is
            shares received as pay, such as RSUs, and moves no cash. A move is
            shares going to another of the user's accounts: they keep their cost
            and no cash moves. It is added as a <code>move-out</code> with{' '}
            <code>transfer_account</code>, and the <code>move-in</code> is
            written in that account.
          </span>
        ),
      },
      {
        name: 'quantity',
        type: 'number',
        description:
          'The number of shares, which can be fractional. For a vest, the shares that arrived. Required except for a dividend or return of capital, which have none.',
      },
      {
        name: 'price',
        type: 'number',
        description: (
          <span>
            The price per share as a decimal, so $12.50 is <code>12.5</code>.
            For a move, the market price that day, which values the shares but
            doesn't change their cost. Required except for a dividend or return
            of capital, which have none.
          </span>
        ),
      },
      {
        name: 'fee',
        type: types.amount,
        description:
          'Optional; will default to 0. Only a buy or sell can have a fee.',
      },
      {
        name: 'withheld',
        type: 'number',
        description:
          'The shares a vest held back for tax, which never arrived. Optional; will default to 0, and must be 0 for anything but a vest.',
      },
      {
        name: 'amount',
        type: types.amount,
        description:
          'What a dividend or return of capital paid. Required for those, and must be 0 for anything else.',
      },
      {
        name: 'transfer_id',
        type: 'id | null',
        description: 'For a move, the trade of the other half of it.',
      },
      {
        name: 'transfer_account',
        type: 'id | null',
        description: (
          <span>
            For a move, the account the shares went to or came from. Set it when
            adding a <code>move-out</code>.
          </span>
        ),
      },
      {
        name: 'transaction_id',
        type: 'id | null',
        description: "The transaction that moves the trade's cash.",
      },
    ],

    securityPrice: [
      { name: 'id', type: types.id },
      { name: 'security', type: types.id, required: true },
      { name: 'date', type: types.date, required: true },
      {
        name: 'close',
        type: 'number',
        required: true,
        description: 'The closing price per share as a decimal, as traded.',
      },
      {
        name: 'source',
        type: 'string',
        description: (
          <span>
            <code>manual</code> or <code>api</code>.
          </span>
        ),
      },
    ],

    securitySplit: [
      { name: 'id', type: types.id },
      { name: 'security', type: types.id, required: true },
      { name: 'date', type: types.date, required: true },
      {
        name: 'ratio',
        type: 'number',
        required: true,
        description: (
          <span>
            New shares for each old one: a 4-for-1 split is <code>4</code>, and
            a 1-for-10 split is <code>0.1</code>.
          </span>
        ),
      },
      {
        name: 'status',
        type: 'string',
        description: (
          <span>
            <code>confirmed</code> or <code>suggested</code>. Only confirmed
            splits change holdings.
          </span>
        ),
      },
    ],

    holding: [
      { name: 'security', type: types.id },
      { name: 'symbol', type: 'string' },
      { name: 'name', type: 'string | null' },
      { name: 'currency', type: 'string' },
      {
        name: 'quantity',
        type: 'number',
        description: 'The shares held, which is 0 once everything is sold.',
      },
      {
        name: 'averageCost',
        type: 'number',
        description: 'The cost per share as a decimal, including fees.',
      },
      { name: 'costBasis', type: types.amount },
      {
        name: 'price',
        type: 'number',
        description: 'The price per share used to value the holding.',
      },
      { name: 'priceDate', type: types.date },
      { name: 'marketValue', type: types.amount },
      { name: 'unrealizedGain', type: types.amount },
      {
        name: 'unrealizedGainRatio',
        type: 'number',
        description: (
          <span>
            The gain as a share of the cost, so a 10% gain is <code>0.1</code>.
          </span>
        ),
      },
      { name: 'realizedGain', type: types.amount },
      {
        name: 'dividends',
        type: types.amount,
        description:
          'What the security has paid out in dividends in this account so far, reinvested ones included.',
      },
    ],
  };
}
