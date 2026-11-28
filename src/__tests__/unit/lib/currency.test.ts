import { describe, it, expect } from 'vitest';
import { formatRupiah, formatAngkaInput, parseAngka } from '../../../lib/utils';

describe('unit · currency: money formatting', () => {
  it('formats rupiah with thousand separators and handles empty values', () => {
    expect(formatRupiah(60000)).toBe('Rp 60.000');
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000');
    expect(formatRupiah(null)).toBe('Rp 0');
    expect(formatRupiah(undefined)).toBe('Rp 0');
  });

  it('formats and parses the dotted number input', () => {
    expect(formatAngkaInput('100000')).toBe('100.000');
    expect(formatAngkaInput('1a00')).toBe('100');
    expect(formatAngkaInput('0005000')).toBe('5.000');
    expect(formatAngkaInput('')).toBe('');
    expect(parseAngka('100.000')).toBe(100000);
    expect(parseAngka('')).toBe(0);
  });
});
