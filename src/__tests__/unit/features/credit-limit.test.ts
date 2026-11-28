import { describe, it, expect } from 'vitest';
import { plafonFromValue, plafonToValue } from '../../../features/dashboard/settings/creditLimit';

describe('unit · settings: default credit-limit cards in settings', () => {
  it('maps the stored amount to a card and falls back to Rp 200.000 for custom values', () => {
    expect(plafonFromValue(100000)).toBe('100');
    expect(plafonFromValue(500000)).toBe('500');
    expect(plafonFromValue(null)).toBe('unlimited');
    expect(plafonFromValue(undefined)).toBe('unlimited');
    expect(plafonFromValue(350000)).toBe('200');
  });

  it('maps each card back to the amount saved in the database (null = no limit)', () => {
    expect(plafonToValue('100')).toBe(100000);
    expect(plafonToValue('200')).toBe(200000);
    expect(plafonToValue('500')).toBe(500000);
    expect(plafonToValue('unlimited')).toBeNull();
  });
});
