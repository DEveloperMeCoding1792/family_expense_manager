import { describe, expect, it } from 'vitest';
import { normalizeApiUrl } from './env';

describe('normalizeApiUrl', () => {
  it('appends /api/v1 when omitted or trailing slash is present', () => {
    expect(normalizeApiUrl('https://family-expense-manager-api.onrender.com')).toBe(
      'https://family-expense-manager-api.onrender.com/api/v1',
    );
    expect(normalizeApiUrl('https://family-expense-manager-api.onrender.com/')).toBe(
      'https://family-expense-manager-api.onrender.com/api/v1',
    );
  });

  it('keeps /api/v1 intact when already present', () => {
    expect(normalizeApiUrl('https://family-expense-manager-api.onrender.com/api/v1/')).toBe(
      'https://family-expense-manager-api.onrender.com/api/v1',
    );
  });
});
