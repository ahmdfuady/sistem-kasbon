import { describe, it, expect } from 'vitest';
import { validasiEmail, validasiSandi, validasiSandiBaru, MIN_PANJANG_SANDI } from '../../validation';

describe('validation · auth: email', () => {
  it('accepts a normal email and ignores surrounding spaces', () => {
    expect(validasiEmail('budi@warung.id')).toBeNull();
    expect(validasiEmail('  budi@warung.id ')).toBeNull();
  });

  it('rejects an empty email (including only spaces)', () => {
    expect(validasiEmail('')).toMatch(/wajib/i);
    expect(validasiEmail('    ')).toMatch(/wajib/i);
  });

  // Equivalence partitioning: tiap "jenis salah" diwakili satu contoh
  it.each([
    ['no domain', 'budi@'],
    ['no @', 'budiwarung.id'],
    ['no name', '@warung.id'],
    ['space inside', 'budi warung@mail.com'],
    ['no dot in domain', 'budi@warung'],
    ['one-letter extension', 'budi@warung.i'],
    ['two @', 'a@b@warung.id'],
  ])('rejects a malformed email: %s', (_label, email) => {
    expect(validasiEmail(email)).toMatch(/tidak valid/i);
  });
});

describe('validation · auth: password', () => {
  it('is required', () => {
    expect(validasiSandi('')).toMatch(/wajib/i);
  });

  // Boundary value analysis: 7 (gagal) | 8 (lolos) | 9 (lolos)
  it('has a minimum length of 8 characters (boundary 7 / 8 / 9)', () => {
    expect(MIN_PANJANG_SANDI).toBe(8);
    expect(validasiSandi('a'.repeat(7))).toMatch(/minimal 8/i);
    expect(validasiSandi('a'.repeat(8))).toBeNull();
    expect(validasiSandi('a'.repeat(9))).toBeNull();
  });

  it('counts spaces as characters (8 spaces is accepted by the current rule)', () => {
    expect(validasiSandi(' '.repeat(8))).toBeNull();
  });
});

describe('validation · auth: new password + confirmation', () => {
  it('rejects when the confirmation does not match', () => {
    expect(validasiSandiBaru('rahasia123', 'rahasia124')).toMatch(/tidak cocok/i);
  });

  it('is case-sensitive when comparing', () => {
    expect(validasiSandiBaru('Rahasia123', 'rahasia123')).toMatch(/tidak cocok/i);
  });

  it('accepts matching passwords', () => {
    expect(validasiSandiBaru('rahasia123', 'rahasia123')).toBeNull();
  });

  it('reports a weak password before it reports a mismatch', () => {
    expect(validasiSandiBaru('abc', 'xyz')).toMatch(/minimal 8/i);
  });
});
