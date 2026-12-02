import { describe, expect, it } from 'vitest';

import { isValidSymbol, normalizeSymbol } from './investments';
import {
  describeShares,
  formatOptionContract,
  getContractSize,
  getOptionSymbol,
  parseOptionSymbol,
} from './option-symbols';

describe('option symbols', () => {
  it('reads a contract as people write it', () => {
    const contract = parseOptionSymbol('mu 2027-01-15 840 call');
    expect(contract).toEqual(parseOptionSymbol('MU    270115C00840000'));
    expect(parseOptionSymbol('SPY 2026-12-18 P 512.5')).toMatchObject({
      right: 'put',
      strike: 512.5,
    });
  });

  it('turns a contract back into its symbol and name', () => {
    const contract = parseOptionSymbol('SPY 2026-12-18 512.5 put');
    if (!contract) {
      throw new Error('expected a contract');
    }
    expect(getOptionSymbol(contract)).toBe('SPY261218P00512500');
    expect(formatOptionContract(contract)).toBe('SPY 2026-12-18 512.5 put');
  });

  it('turns away strikes the symbol cannot hold', () => {
    expect(parseOptionSymbol('MU 2027-01-15 0 call')).toBeNull();
    expect(parseOptionSymbol('MU 2027-01-15 840.0001 call')).toBeNull();
    expect(parseOptionSymbol('MU 2027-13-15 840 call')).toBeNull();
  });

  it('stores contracts by their symbol without padding', () => {
    expect(normalizeSymbol(' mu    270115c00840000 ')).toBe(
      'MU270115C00840000',
    );
    expect(normalizeSymbol('MU 2027-01-15 840 call')).toBe('MU270115C00840000');
    expect(normalizeSymbol(' aapl ')).toBe('AAPL');
    expect(isValidSymbol('MU270115C00840000')).toBe(true);
  });

  it('describes shares in notes, an option as its contracts', () => {
    expect(describeShares('MU270115C00840000', 250)).toBe(
      '2.5 MU 2027-01-15 840 call',
    );
    expect(describeShares('AAPL', 10)).toBe('10 AAPL');
  });

  it('counts a contract as its shares', () => {
    expect(getContractSize('MU270115C00840000')).toBe(100);
    expect(getContractSize('MU')).toBe(1);
  });
});
