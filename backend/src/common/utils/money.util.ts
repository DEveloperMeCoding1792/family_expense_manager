/**
 * Exact monetary helpers using integer minor units (paise, 1 INR = 100 paise)
 * to eliminate IEEE-754 floating-point drift in financial totals and splits.
 */

export type MoneyInput = string | number;

const MONEY_PATTERN = /^-?\d+(?:\.\d{1,2})?$/;

/**
 * Converts an INR amount (string or number, up to 2 decimal places) into integer paise.
 */
export function toPaise(value: MoneyInput): number {
  const normalized = typeof value === 'number' ? value.toFixed(2) : value.trim();

  if (!MONEY_PATTERN.test(normalized)) {
    throw new Error(`Invalid monetary amount: "${String(value)}"`);
  }

  const isNegative = normalized.startsWith('-');
  const unsigned = isNegative ? normalized.slice(1) : normalized;
  const [rupeesPart, paisePart = ''] = unsigned.split('.');
  const paddedPaise = paisePart.padEnd(2, '0');
  const totalPaise = Number(rupeesPart) * 100 + Number(paddedPaise);

  if (!Number.isSafeInteger(totalPaise)) {
    throw new Error(`Monetary amount exceeds safe integer range: "${String(value)}"`);
  }

  return isNegative ? -totalPaise : totalPaise;
}

/**
 * Formats integer paise back into a canonical 2-decimal string (e.g. "2000.00")
 * suitable for PostgreSQL NUMERIC(12,2) storage and JSON transport.
 */
export function fromPaise(paise: number): string {
  if (!Number.isSafeInteger(paise)) {
    throw new Error(`Paise value must be a safe integer: ${String(paise)}`);
  }

  const isNegative = paise < 0;
  const absPaise = Math.abs(paise);
  const rupees = Math.floor(absPaise / 100);
  const remainder = absPaise % 100;
  const formatted = `${rupees}.${String(remainder).padStart(2, '0')}`;

  return isNegative && absPaise > 0 ? `-${formatted}` : formatted;
}

/**
 * Sums a list of INR amounts cleanly using integer paise.
 */
export function sumMoney(values: ReadonlyArray<MoneyInput>): string {
  const totalPaise = values.reduce<number>((acc, value) => acc + toPaise(value), 0);
  return fromPaise(totalPaise);
}

/**
 * Subtracts b from a (a - b) using integer paise.
 */
export function subtractMoney(a: MoneyInput, b: MoneyInput): string {
  return fromPaise(toPaise(a) - toPaise(b));
}

/**
 * Splits an amount equally across `count` shares so the shares always sum
 * back to the exact original amount (distributing remainder paise from index 0).
 */
export function splitEqually(amount: MoneyInput, count: number): string[] {
  if (!Number.isInteger(count) || count <= 0) {
    throw new Error(`Split count must be a positive integer, received ${String(count)}`);
  }

  const totalPaise = toPaise(amount);
  const baseShare = Math.trunc(totalPaise / count);
  const remainder = totalPaise - baseShare * count;
  const step = remainder >= 0 ? 1 : -1;
  const absRemainder = Math.abs(remainder);

  return Array.from({ length: count }, (_, index) =>
    fromPaise(baseShare + (index < absRemainder ? step : 0)),
  );
}
