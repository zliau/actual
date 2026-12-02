import { describe, expect, it } from 'vitest';

import {
  getColumns,
  guessMappings,
  parseHoldingsImportSettings,
  parseImportedNumber,
  readHoldingsFile,
} from './holdings-import';

describe('parseImportedNumber', () => {
  it('reads decimals, thousands, signs and currency', () => {
    expect(parseImportedNumber('35.03876')).toBe(35.03876);
    expect(parseImportedNumber('$1,234.50')).toBe(1234.5);
    expect(parseImportedNumber('1.234,50 €')).toBe(1234.5);
    expect(parseImportedNumber('1,000')).toBe(1000);
    expect(parseImportedNumber('0,125')).toBe(0.125);
    expect(parseImportedNumber('12,5')).toBe(12.5);
    expect(parseImportedNumber('0.125')).toBe(0.125);
    expect(parseImportedNumber('1.000.000')).toBe(1000000);
    expect(parseImportedNumber('(293.59)')).toBe(-293.59);
    expect(parseImportedNumber('-64.8')).toBe(-64.8);
    expect(parseImportedNumber('0')).toBe(0);
  });

  it('has nothing for text without a number', () => {
    expect(parseImportedNumber('')).toBeNull();
    expect(parseImportedNumber('N/A')).toBeNull();
    expect(parseImportedNumber(undefined)).toBeNull();
  });
});

describe('guessMappings', () => {
  it('picks columns by their headers', () => {
    expect(
      guessMappings([
        'Symbol',
        'Security Description',
        'Quantity',
        'Average cost',
        'Current price',
        'Total cost',
        'Market Value',
        'Settlement Currency',
      ]),
    ).toEqual({
      symbol: 'Symbol',
      quantity: 'Quantity',
      averageCost: 'Average cost',
      totalCost: 'Total cost',
      price: 'Current price',
      currency: 'Settlement Currency',
      costCurrency: null,
      exchange: null,
      direction: null,
      name: 'Security Description',
    });
  });

  it('prefers exact names, skips account columns, and pairs cost currencies', () => {
    expect(
      guessMappings([
        'Account Name',
        'Account Number',
        'Symbol',
        'Exchange',
        'MIC',
        'Name',
        'Quantity',
        'Position Direction',
        'Market Price',
        'Market Price Currency',
        'Book Value (CAD)',
        'Book Value Currency (CAD)',
        'Book Value (Market)',
        'Book Value Currency (Market)',
        'Market Value',
        'Market Value Currency',
      ]),
    ).toEqual({
      symbol: 'Symbol',
      quantity: 'Quantity',
      averageCost: null,
      totalCost: 'Book Value (Market)',
      price: 'Market Price',
      currency: 'Market Price Currency',
      costCurrency: 'Book Value Currency (Market)',
      exchange: 'Exchange',
      direction: 'Position Direction',
      name: 'Name',
    });
  });

  it('leaves out what it can not find', () => {
    expect(guessMappings(['Ticker', 'Shares'])).toMatchObject({
      symbol: 'Ticker',
      quantity: 'Shares',
      averageCost: null,
      totalCost: null,
    });
  });
});

describe('getColumns', () => {
  it('takes the widest row and drops unnamed columns', () => {
    expect(
      getColumns([{ Symbol: 'X' }, { Symbol: 'Y', Quantity: '1', '': '' }]),
    ).toEqual(['Symbol', 'Quantity']);
    expect(getColumns([['A', 'B']])).toEqual(['0', '1']);
    expect(getColumns([])).toEqual([]);
  });
});

describe('readHoldingsFile', () => {
  const mappings = {
    symbol: 'Symbol',
    quantity: 'Quantity',
    averageCost: 'Average cost',
    totalCost: null,
    price: 'Price',
    currency: 'Currency',
    costCurrency: null,
    exchange: null,
    direction: null,
    name: null,
  };
  const usd = { currency: 'USD', costRate: null };

  it('reads each row with a symbol, converting costs at the rate', () => {
    expect(
      readHoldingsFile(
        [
          {
            Symbol: 'CART:US',
            Quantity: '100',
            'Average cost': '83.56512',
            Price: '56.57',
            Currency: 'USD',
          },
          { Symbol: '', Quantity: 'Total' },
          { Symbol: 'GPCR:US', Quantity: '0', 'Average cost': '0' },
        ],
        mappings,
        { currency: 'USD', costRate: 0.5 },
      ).positions,
    ).toEqual([
      {
        row: 0,
        symbol: 'CART:US',
        quantity: 100,
        averageCost: 41.78256,
        price: 56.57,
        currency: 'USD',
        name: null,
      },
      {
        row: 2,
        symbol: 'GPCR:US',
        quantity: 0,
        averageCost: 0,
        price: null,
        currency: null,
        name: null,
      },
    ]);
  });

  it('works out the average from a total cost', () => {
    const [position] = readHoldingsFile(
      [{ Symbol: 'XEQT', Quantity: '80', 'Total cost': '3,582.40' }],
      { ...mappings, averageCost: null, totalCost: 'Total cost' },
      usd,
    ).positions;
    expect(position.averageCost).toBeCloseTo(44.78);
  });

  it("keeps rows whose numbers can't be read, to show them", () => {
    const [position] = readHoldingsFile(
      [{ Symbol: 'Exchange Rate: 1 CAD = 0.7016USD' }],
      mappings,
      usd,
    ).positions;
    expect(position.quantity).toBeNaN();
  });

  it("adds up rows of cash in the account's currency", () => {
    const file = readHoldingsFile(
      [
        { Symbol: 'USD', Quantity: '12.50', Price: '1', Currency: 'USD' },
        { Symbol: 'Cash', Quantity: '7.5', Currency: 'USD' },
        { Symbol: 'CAD', Quantity: '99', Price: '1', Currency: 'CAD' },
        // A ticker that is also a currency code
        { Symbol: 'USD', Quantity: '3', Price: '61.2', Currency: 'USD' },
      ],
      mappings,
      usd,
    );
    expect(file.cash).toBe(20);
    expect(file.positions.map(({ row, symbol }) => [row, symbol])).toEqual([
      [3, 'USD'],
    ]);
  });

  it('has no cash without cash rows', () => {
    expect(readHoldingsFile([], mappings, usd).cash).toBeNull();
  });

  it('converts only costs in another currency, and asks for a rate', () => {
    const rows = [
      {
        Symbol: 'AAA',
        Quantity: '10',
        'Total cost': '200',
        Currency: 'USD',
        'Cost currency': 'CAD',
      },
      {
        Symbol: 'BBB',
        Quantity: '10',
        'Total cost': '100',
        Currency: 'USD',
        'Cost currency': 'USD',
      },
    ];
    const withCostCurrency = {
      ...mappings,
      averageCost: null,
      totalCost: 'Total cost',
      costCurrency: 'Cost currency',
    };

    const withoutRate = readHoldingsFile(rows, withCostCurrency, usd);
    expect(withoutRate.costCurrencies).toEqual(['CAD']);
    expect(withoutRate.positions.map(p => p.averageCost)).toEqual([null, 10]);

    const withRate = readHoldingsFile(rows, withCostCurrency, {
      currency: 'USD',
      costRate: 0.7,
    });
    expect(withRate.costCurrencies).toEqual(['CAD']);
    expect(withRate.positions[0].averageCost).toBeCloseTo(14);
    expect(withRate.positions[1].averageCost).toBe(10);
  });

  it('reads the exchange, short positions and the as-of date', () => {
    const file = readHoldingsFile(
      [
        {
          Symbol: 'AAA',
          Quantity: '5',
          Exchange: 'XTSE',
          Direction: 'LONG',
        },
        { Symbol: 'BBB', Quantity: '5', Exchange: 'NEO', Direction: 'SHORT' },
        { Symbol: '"As of 2026-03-04 14:43 GMT-05:00"' },
        { Symbol: '' },
      ],
      { ...mappings, exchange: 'Exchange', direction: 'Direction' },
      { currency: 'CAD', costRate: null },
    );
    expect(file.positions[0]).toMatchObject({ exchange: 'TSX', quantity: 5 });
    expect(file.positions[1]).not.toHaveProperty('exchange');
    expect(file.positions[1].quantity).toBe(-5);
    expect(file.asOfDate).toBe('2026-03-04');
    expect(file.positions).toHaveLength(2);
  });
});

describe('parseHoldingsImportSettings', () => {
  it('fills in defaults for missing or broken settings', () => {
    expect(parseHoldingsImportSettings(undefined).delimiter).toBe(',');
    expect(parseHoldingsImportSettings('not json').hasHeaderRow).toBe(true);
    expect(parseHoldingsImportSettings('{"skipStartLines":12}')).toMatchObject({
      skipStartLines: 12,
      delimiter: ',',
    });
  });

  it('fills in columns added since the mappings were saved', () => {
    expect(
      parseHoldingsImportSettings('{"mappings":{"symbol":"Ticker"}}').mappings,
    ).toMatchObject({ symbol: 'Ticker', costCurrency: null, exchange: null });
  });
});
