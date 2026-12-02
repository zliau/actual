import type { OptionContract } from '#types/models';

// The OCC symbol brokers use for listed options: the underlying's symbol,
// padded to 6 characters or not, then the expiry as YYMMDD, C or P, and the
// strike in thousandths, as in `MU    270115C00840000`
const OCC_SYMBOL =
  /^([A-Z][A-Z0-9.]{0,5})\s*(\d{2})(\d{2})(\d{2})([CP])(\d{8})$/;

// A contract as people write it: the underlying, the expiry as YYYY-MM-DD,
// the strike and call or put, in either order, as in `MU 2027-01-15 840 call`
const WRITTEN_SYMBOL =
  /^([A-Z][A-Z0-9.]{0,5})\s+(\d{4})-(\d{2})-(\d{2})\s+(?:(\d+(?:\.\d+)?)\s+(CALL|PUT|C|P)|(CALL|PUT|C|P)\s+(\d+(?:\.\d+)?))$/;

// Shares a standard listed contract is for
const STANDARD_MULTIPLIER = 100;

// Reads an option contract from its OCC symbol or as people write it, or
// null for anything else
export function parseOptionSymbol(text: string): OptionContract | null {
  const upper = text.trim().toUpperCase().replace(/\s+/g, ' ');
  const occ = upper.match(OCC_SYMBOL);
  if (occ) {
    const [, underlying, year, month, day, right, strike] = occ;
    return toContract(
      underlying,
      `20${year}-${month}-${day}`,
      right,
      Number(strike) / 1000,
    );
  }
  const written = upper.match(WRITTEN_SYMBOL);
  if (written) {
    const [
      ,
      underlying,
      year,
      month,
      day,
      strikeFirst,
      rightLast,
      rightFirst,
      strikeLast,
    ] = written;
    return toContract(
      underlying,
      `${year}-${month}-${day}`,
      rightLast ?? rightFirst,
      Number(strikeFirst ?? strikeLast),
    );
  }
  return null;
}

function toContract(
  underlying: string,
  expiry: string,
  right: string,
  strike: number,
): OptionContract | null {
  const [, month, day] = expiry.split('-').map(Number);
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    !(strike > 0) ||
    // The OCC symbol holds the strike in thousandths, to 99999.999
    strike >= 100000 ||
    Math.abs(Math.round(strike * 1000) - strike * 1000) > 0.000001
  ) {
    return null;
  }
  return {
    underlying,
    expiry,
    right: right.startsWith('C') ? 'call' : 'put',
    strike,
    multiplier: STANDARD_MULTIPLIER,
  };
}

// The OCC symbol of a contract without padding, as it is stored, like
// `MU270115C00840000`
export function getOptionSymbol(contract: OptionContract): string {
  const [year, month, day] = contract.expiry.split('-');
  return (
    contract.underlying +
    year.slice(2) +
    month +
    day +
    (contract.right === 'call' ? 'C' : 'P') +
    String(Math.round(contract.strike * 1000)).padStart(8, '0')
  );
}

export function isOptionSymbol(symbol: string): boolean {
  return parseOptionSymbol(symbol) != null;
}

// Shares each unit of a security is for: a contract's multiplier, or 1. Trades
// and holdings count options in shares, so their cost and value work as for
// stocks, and only show them as contracts.
export function getContractSize(symbol: string): number {
  return parseOptionSymbol(symbol)?.multiplier ?? 1;
}

// A contract as people write it, like `MU 2027-01-15 840 call`
export function formatOptionContract(contract: OptionContract): string {
  return `${contract.underlying} ${contract.expiry} ${contract.strike} ${contract.right}`;
}

// A security as people know it in notes: its symbol, or the contract an
// option is, like `MU 2027-01-15 840 call`
export function getSecurityLabel(symbol: string): string {
  const contract = parseOptionSymbol(symbol);
  return contract ? formatOptionContract(contract) : symbol;
}

// Shares of a security in notes, like `10 AAPL`. An option's are its
// contracts, like `1 MU 2027-01-15 840 call`.
export function describeShares(symbol: string, quantity: number): string {
  const contract = parseOptionSymbol(symbol);
  if (!contract) {
    return `${quantity} ${symbol}`;
  }
  const contracts = Number((quantity / contract.multiplier).toFixed(6));
  return `${contracts} ${formatOptionContract(contract)}`;
}
