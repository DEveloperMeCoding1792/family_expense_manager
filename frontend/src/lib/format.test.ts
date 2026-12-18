import { describe, expect, it } from 'vitest';
import { formatInr, formatShortDate } from './format';

describe('format helpers', () => {
  it('formats INR currency amounts using Indian grouping', () => {
    expect(formatInr('100000.00')).toBe('₹1,00,000.00');
    expect(formatInr('3500.5')).toBe('₹3,500.50');
    expect(formatInr(null)).toBe('₹0.00');
  });

  it('formats ISO date strings cleanly', () => {
    expect(formatShortDate('2026-12-16')).toContain('2026');
  });
});
