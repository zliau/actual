import { describe, expect, it } from 'vitest';

import {
  getActionMeanings,
  getActionValues,
  getActivities,
  guessActionMeaning,
  guessActivityMappings,
  guessDateFormat,
} from './activity-csv';

// A broker's activity export, after skipping its title line
const columns = [
  'Transaction Date',
  'Settlement Date',
  'Activity Description',
  'Description',
  'Symbol',
  'Quantity',
  'Price',
  'Price Currency',
  'Total Amount',
  'Total Currency',
];
const rows = [
  [
    '----------',
    '----------',
    '----',
    '----',
    '--',
    '--',
    '--',
    '--',
    '--',
    '--',
  ],
  [
    '2026-12-04',
    '2026-12-07',
    'Buy',
    'MICRON TECHNOLOGY',
    'MU    270115C00840000',
    '1',
    '30',
    'USD',
    '-3000.9',
    'USD',
  ],
  [
    '2026-12-04',
    '2026-12-07',
    'Sell',
    'MICRON TECHNOLOGY',
    'MU    270115C00840000',
    '-1',
    '37.94',
    'USD',
    '3793.02',
    'USD',
  ],
  [
    '2026-11-24',
    '2026-11-24',
    'Transfer in ',
    'MAPLEBEAR COM STOCK',
    'CART',
    '100',
    '0',
    '',
    '0',
    'USD',
  ],
  [
    '2026-11-23',
    '2026-11-23',
    'Transfer in ',
    'CSH TRANSFER U$ FDS',
    '',
    '0',
    '0',
    '',
    '24340.34',
    'USD',
  ],
].map(values =>
  Object.fromEntries(columns.map((column, index) => [column, values[index]])),
);

describe('guessActivityMappings', () => {
  it('picks each column once, preferring the amount currency', () => {
    expect(guessActivityMappings(columns)).toEqual({
      date: 'Transaction Date',
      action: 'Activity Description',
      symbol: 'Symbol',
      quantity: 'Quantity',
      price: 'Price',
      amount: 'Total Amount',
      fee: null,
      currency: 'Total Currency',
      description: 'Description',
      id: null,
    });
  });

  it('finds common names in other layouts', () => {
    expect(
      guessActivityMappings([
        'Date',
        'Action',
        'Symbol',
        'Shares',
        'Unit Price',
        'Net Amount',
        'Commission',
        'Currency',
        'Memo',
        'Transaction ID',
      ]),
    ).toEqual({
      date: 'Date',
      action: 'Action',
      symbol: 'Symbol',
      quantity: 'Shares',
      price: 'Unit Price',
      amount: 'Net Amount',
      fee: 'Commission',
      currency: 'Currency',
      description: 'Memo',
      id: 'Transaction ID',
    });
  });
});

describe('guessActionMeaning', () => {
  it('reads common words, a reinvested dividend before a dividend', () => {
    expect(
      [
        'Buy',
        'BOUGHT',
        'Sell',
        'Dividend Reinvestment',
        'DIV',
        'Return of Capital',
        'Interest',
        'Commission fee',
        'Transfer in ',
        'TRANSFER OUT',
        'Contribution',
        'Withdrawal',
        '----',
        'Stock split',
      ].map(guessActionMeaning),
    ).toEqual([
      'buy',
      'buy',
      'sell',
      'reinvested-dividend',
      'dividend',
      'return-of-capital',
      'interest',
      'fee',
      'transfer-in',
      'transfer-out',
      'deposit',
      'withdrawal',
      'ignore',
      null,
    ]);
  });
});

describe('getActivities', () => {
  const mappings = guessActivityMappings(columns);
  const values = getActionValues(rows, mappings.action);

  it('lists each action once, with its lines', () => {
    expect(values.map(({ text, count }) => [text, count])).toEqual([
      ['----', 1],
      ['Buy', 1],
      ['Sell', 1],
      ['Transfer in', 2],
    ]);
  });

  it('turns lines into activity, a transfer into shares or cash', () => {
    const meanings = getActionMeanings(values, {});
    const activities = getActivities(
      rows,
      mappings,
      meanings,
      guessDateFormat(rows, mappings.date),
    );
    expect(activities.map(({ row }) => row)).toEqual([1, 2, 3, 4]);
    expect(activities.map(({ activity }) => activity)).toEqual([
      expect.objectContaining({
        date: '2026-12-04',
        kind: 'buy',
        symbol: 'MU    270115C00840000',
        quantity: 1,
        price: 30,
        amount: -300090,
        fee: null,
        currency: 'USD',
      }),
      expect.objectContaining({ kind: 'sell', quantity: -1, amount: 379302 }),
      expect.objectContaining({
        kind: 'shares-in',
        symbol: 'CART',
        quantity: 100,
      }),
      expect.objectContaining({
        kind: 'deposit',
        symbol: null,
        amount: 2434034,
      }),
    ]);
  });

  it('leaves out actions chosen to mean nothing', () => {
    const meanings = getActionMeanings(values, {
      buy: 'ignore',
      sell: 'ignore',
    });
    expect(
      getActivities(rows, mappings, meanings, 'yyyy mm dd').map(
        ({ activity }) => activity.kind,
      ),
    ).toEqual(['shares-in', 'deposit']);
  });
});

describe('guessDateFormat', () => {
  it('picks a format the dates can be read in', () => {
    const dated = (dates: string[]) => dates.map(date => ({ Date: date }));
    expect(guessDateFormat(dated(['2026-12-04']), 'Date')).toBe('yyyy mm dd');
    expect(guessDateFormat(dated(['12/04/2026', '12/31/2026']), 'Date')).toBe(
      'mm dd yyyy',
    );
    expect(guessDateFormat(dated(['31/12/2026']), 'Date')).toBe('dd mm yyyy');
  });

  it('picks the format most dates are in, past lines that are not dates', () => {
    const dated = (dates: string[]) => dates.map(date => ({ Date: date }));
    expect(
      guessDateFormat(
        dated(['----------', '12/04/2026', '12/31/2026', 'Total']),
        'Date',
      ),
    ).toBe('mm dd yyyy');
  });
});
