import { describe, it, expect } from 'vitest';
import { hanyaAngka, validasiWhatsapp, validasiTeksWajib } from '../../validation/contact';

describe('validation · contact: hanyaAngka', () => {
  it('keeps only digits', () => {
    expect(hanyaAngka('0812-3456 7890')).toBe('081234567890');
    expect(hanyaAngka('+62 (812) 3456')).toBe('628123456');
    expect(hanyaAngka('abc')).toBe('');
  });
});

describe('validation · contact: WhatsApp number', () => {
  it('treats an empty number as valid unless it is required', () => {
    expect(validasiWhatsapp('')).toBeNull();
    expect(validasiWhatsapp('', { wajib: true })).toMatch(/wajib/i);
  });

  it('treats a number with no digits as empty', () => {
    expect(validasiWhatsapp('---')).toBeNull();
    expect(validasiWhatsapp('---', { wajib: true })).toMatch(/wajib/i);
  });

  // Boundary: 8 (gagal) | 9 (lolos) ... 15 (lolos) | 16 (gagal)
  it.each([
    [8, false],
    [9, true],
    [12, true],
    [15, true],
    [16, false],
  ])('a number with %i digits is valid = %s', (panjang, valid) => {
    const hasil = validasiWhatsapp('8'.repeat(panjang));
    if (valid) expect(hasil).toBeNull();
    else expect(hasil).toMatch(/9-15/);
  });

  it('accepts common formats with dashes, spaces and +', () => {
    expect(validasiWhatsapp('0812-3456 7890')).toBeNull();
    expect(validasiWhatsapp('+62 812 3456 7890')).toBeNull();
  });
});

describe('validation · contact: required text', () => {
  it('rejects blank text and uses the field label in the message', () => {
    expect(validasiTeksWajib('', 'Nama')).toBe('Nama wajib diisi.');
    expect(validasiTeksWajib('   ', 'Alamat')).toBe('Alamat wajib diisi.');
  });

  // Boundary: 100 (lolos) | 101 (gagal)
  it('allows at most 100 characters (boundary 100 / 101)', () => {
    expect(validasiTeksWajib('a'.repeat(100), 'Nama')).toBeNull();
    expect(validasiTeksWajib('a'.repeat(101), 'Nama')).toMatch(/maksimal 100/);
  });

  it('does not count surrounding spaces toward the maximum', () => {
    expect(validasiTeksWajib(' ' + 'a'.repeat(100) + ' ', 'Nama')).toBeNull();
  });

  it('supports a custom maximum', () => {
    expect(validasiTeksWajib('abcdef', 'Kode', 5)).toMatch(/maksimal 5/);
    expect(validasiTeksWajib('abcde', 'Kode', 5)).toBeNull();
  });
});
