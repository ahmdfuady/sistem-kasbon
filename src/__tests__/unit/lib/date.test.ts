import { describe, it, expect } from 'vitest';
import { hitungJatuhTempo, akhirBulan, toISODate, addDays } from '../../../lib/utils';

describe('unit · date: due dates', () => {
  const base = new Date(2026, 0, 10); // 10 Jan 2026

  it('calculates 3-day, 1-week and calendar due dates', () => {
    expect(hitungJatuhTempo('3hari', undefined, base)).toBe('2026-01-13');
    expect(hitungJatuhTempo('1minggu', undefined, base)).toBe('2026-01-17');
    expect(hitungJatuhTempo('kalender', '2026-02-02', base)).toBe('2026-02-02');
    expect(hitungJatuhTempo('kalender', '', base)).toBe('2026-01-17'); // fallback 1 minggu
  });

  it('uses the end of the month for "gajian", and rolls over on the last day', () => {
    expect(hitungJatuhTempo('gajian', undefined, base)).toBe('2026-01-31');
    expect(toISODate(akhirBulan(new Date(2026, 0, 31)))).toBe('2026-02-28');
  });

  it('adds days across month boundaries', () => {
    expect(toISODate(addDays(new Date(2026, 0, 30), 5))).toBe('2026-02-04');
  });
});
