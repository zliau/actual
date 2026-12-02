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
            <code>return-of-capital</code>, <code>move-out</code>,{' '}
            <code>move-in</code>, <code>adjust-in</code> or{' '}
            <code>adjust-out</code>. A reinvested dividend is shares a dividend
            bought, and moves no cash. A return of capital lowers what the
            shares cost, and anything past zero is a realized gain. A vest is
            shares received as pay, such as RSUs, and moves no cash. A move is
            shares going to another of the user's accounts: they keep their cost
            and no cash moves. It is added as a <code>move-out</code> with{' '}
            <code>transfer_account</code>, and the <code>move-in</code> is
            written in that account. An adjustment adds or removes shares to
            match what the account really holds: no cash moves and it isn't a
            gain or loss. Shares added cost the <code>amount</code> given, and
            shares removed leave at the average cost.
          </span>
        ),
      },
      {
        name: 'quantity',
        type: 'number',
        description:
          'The number of shares, which can be fractional. For a vest, the shares that arrived. For an option, 100 for each contract. Required except for a dividend or return of capital, which have none.',
      },
      {
        name: 'price',
        type: 'number',
        description: (
          <span>
            The price per share as a decimal, so $12.50 is <code>12.5</code>.
            For a move or an adjustment, the market price that day, which values
            the shares but doesn't change their cost. Required except for a
            dividend or return of capital, which have none.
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
          'What a dividend or return of capital paid, or what the shares an adjust-in adds cost in all. Required for those, and must be 0 for anything else.',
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

    reconcilePosition: [
      {
        name: 'symbol',
        type: 'string',
        required: true,
        description: (
          <span>
            As the broker writes it. An exchange after a colon, like{' '}
            <code>XGRO:CA</code>, or <code>.TO</code> is understood.
          </span>
        ),
      },
      {
        name: 'exchange',
        type: 'string | null',
        description: (
          <span>
            <code>US</code> or <code>TSX</code>. Positions on another exchange
            than the account&apos;s are left out.
          </span>
        ),
      },
      {
        name: 'currency',
        type: 'string | null',
        description:
          "Positions in another currency than the account's are left out, so one statement can be compared with an account for each currency.",
      },
      { name: 'name', type: 'string | null' },
      {
        name: 'quantity',
        type: 'number',
        required: true,
        description:
          'Shares, or contracts of an option. A negative quantity is a short position, which is left out.',
      },
      {
        name: 'averageCost',
        type: 'number | null',
        description:
          "The cost per share as a decimal, in the account's currency.",
      },
      {
        name: 'price',
        type: 'number | null',
        description:
          'The price per share on the day, used when no closing price is stored.',
      },
    ],

    reconcileRow: [
      {
        name: 'positions',
        type: 'number[]',
        description:
          'The positions the row comes from, by index. Several positions of one security are added together.',
      },
      { name: 'symbol', type: 'string' },
      { name: 'name', type: 'string | null' },
      {
        name: 'status',
        type: 'string',
        description: (
          <span>
            <code>same</code>, <code>new</code>, <code>more</code>,{' '}
            <code>fewer</code>, <code>missing</code>,{' '}
            <code>other-currency</code> or <code>invalid</code>.
          </span>
        ),
      },
      {
        name: 'problem',
        type: 'string',
        description: (
          <span>
            Why an invalid position couldn&apos;t be read: <code>symbol</code>,{' '}
            <code>quantity</code>, <code>short</code> (a negative quantity) or{' '}
            <code>average-cost</code>.
          </span>
        ),
      },
      { name: 'held', type: 'number' },
      { name: 'heldAverageCost', type: 'number' },
      { name: 'imported', type: 'number | null' },
      { name: 'importedAverageCost', type: 'number | null' },
      {
        name: 'price',
        type: 'number | null',
        description:
          "The price per share that values the shares that change: the latest stored close, else the position's price, else its average cost.",
      },
      {
        name: 'change',
        type: 'ReconcileChange | null',
        description:
          'The suggested trade. Its price or amount is null when none is known, and must be filled in before applying it.',
      },
      {
        name: 'isSuggested',
        type: 'boolean',
        description:
          'Whether the change should be made unless the user says otherwise.',
      },
    ],

    reconcileChange: [
      { name: 'symbol', type: 'string', required: true },
      { name: 'name', type: 'string | null' },
      {
        name: 'type',
        type: 'string',
        required: true,
        description: (
          <span>
            <code>adjust-in</code>, <code>adjust-out</code> or <code>sell</code>
            .
          </span>
        ),
      },
      { name: 'quantity', type: 'number', required: true },
      { name: 'price', type: 'number', required: true },
      {
        name: 'amount',
        type: types.amount,
        description:
          'What the shares of an adjust-in cost in all. Required for those.',
      },
      {
        name: 'fee',
        type: types.amount,
        description: 'For a sell. Optional; will default to 0.',
      },
    ],

    importActivity: [
      {
        name: 'id',
        type: 'string | null',
        description:
          "The broker's id for the line. Without one, an id is made from its date, kind, symbol, quantity and amount.",
      },
      { name: 'date', type: types.date, required: true },
      {
        name: 'kind',
        type: 'string',
        required: true,
        description: (
          <span>
            <code>buy</code>, <code>sell</code>, <code>dividend</code>,{' '}
            <code>reinvested-dividend</code>, <code>return-of-capital</code>,{' '}
            <code>interest</code>, <code>fee</code>, <code>deposit</code>,{' '}
            <code>withdrawal</code>, <code>shares-in</code> or{' '}
            <code>shares-out</code>.
          </span>
        ),
      },
      {
        name: 'symbol',
        type: 'string | null',
        description:
          'Exchange suffixes like XGRO:CA and option symbols like MU 270115C00840000 are understood.',
      },
      { name: 'name', type: 'string | null' },
      {
        name: 'quantity',
        type: 'number | null',
        description:
          'Shares, or contracts of an option, as the broker lists them.',
      },
      {
        name: 'price',
        type: 'number | null',
        description: 'Per share, also for an option.',
      },
      {
        name: 'amount',
        type: types.amount,
        description: 'The cash the line moves. Its sign is ignored.',
      },
      {
        name: 'fee',
        type: types.amount,
        description:
          "Without one, a buy or sell's fee is the difference between its amount and its shares at its price.",
      },
      {
        name: 'currency',
        type: 'string | null',
        description:
          "Lines in another currency than the account's are left out.",
      },
      { name: 'description', type: 'string | null' },
    ],

    activityRow: [
      { name: 'index', type: 'number', description: 'The line it is for.' },
      { name: 'importedId', type: 'string' },
      {
        name: 'status',
        type: 'string',
        description: (
          <span>
            <code>new</code>, <code>imported</code>, <code>matched</code>,{' '}
            <code>possible</code>, <code>held</code>, <code>deposit</code>,{' '}
            <code>other-currency</code>, <code>unsupported</code> or{' '}
            <code>invalid</code>.
          </span>
        ),
      },
      {
        name: 'problem',
        type: 'string',
        description: 'Why a line was left out.',
      },
      {
        name: 'reason',
        type: 'string',
        description: (
          <span>
            Why a line that could be applied isn&apos;t suggested:{' '}
            <code>adjusted</code>, <code>cash-recorded</code> or{' '}
            <code>more-than-held</code>.
          </span>
        ),
      },
      {
        name: 'match',
        type: 'object | null',
        description: 'The transaction in Actual a line matched, if any.',
      },
      {
        name: 'change',
        type: 'ActivityChange | null',
        description: 'What applying the line does.',
      },
      {
        name: 'isSuggested',
        type: 'boolean',
        description: 'Whether the change should be applied without a look.',
      },
    ],

    activityChange: [
      {
        name: 'action',
        type: 'string',
        required: true,
        description: (
          <span>
            <code>trade</code> records a trade, <code>cash</code> a transaction,
            and <code>link</code> gives an existing transaction the line&apos;s
            id.
          </span>
        ),
      },
      { name: 'importedId', type: 'string', required: true },
      {
        name: 'transaction',
        type: types.id,
        description: 'For a link: the transaction.',
      },
      {
        name: 'date, symbol, name, type, quantity, price, fee, amount',
        type: '',
        description:
          'For a trade, as for addTrade. An adjust-in needs its price and cost (amount) filled in when the preview has them as null.',
      },
      {
        name: 'date, amount, notes',
        type: '',
        description: 'For cash: the amount is positive into the account.',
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
