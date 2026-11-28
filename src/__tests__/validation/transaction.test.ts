import { describe, it, expect } from 'vitest';
import { validasiTransaksi, MAKS_NOMINAL } from '../../validation';

const base = {
  pelangganDipilih: true,
  jenis: 'kasbon' as 'kasbon' | 'cicilan',
  nominal: 50000,
  utangSebelumnya: 0,
  batasKasbon: 200000 as number | null,
  terkunci: false,
  tempoOption: 'gajian' as 'gajian' | 'kalender',
  kalenderDate: '',
};

describe('validation · transaction: basic input', () => {
  it('accepts a normal credit', () => {
    expect(validasiTransaksi(base)).toBeNull();
  });

  it('requires a customer', () => {
    expect(validasiTransaksi({ ...base, pelangganDipilih: false })).toMatch(/pelanggan/i);
  });

  it('requires a positive amount', () => {
    expect(validasiTransaksi({ ...base, nominal: 0 })).toMatch(/Nominal/);
    expect(validasiTransaksi({ ...base, nominal: -5 })).toMatch(/Nominal/);
    expect(validasiTransaksi({ ...base, nominal: NaN })).toMatch(/Nominal/);
  });

  // Boundary nominal maksimum
  it('allows exactly the maximum amount, and rejects 1 more', () => {
    expect(validasiTransaksi({ ...base, nominal: MAKS_NOMINAL, batasKasbon: null })).toBeNull();
    expect(validasiTransaksi({ ...base, nominal: MAKS_NOMINAL + 1, batasKasbon: null })).toMatch(/terlalu besar/i);
  });

  it('checks the customer first, then the amount', () => {
    expect(validasiTransaksi({ ...base, pelangganDipilih: false, nominal: 0 })).toMatch(/pelanggan/i);
  });
});

describe('validation · transaction: credit limit (kasbon)', () => {
  // Boundary batas: total = batas (lolos) | total = batas + 1 (gagal)
  it('allows a total debt exactly at the limit, and blocks 1 rupiah above', () => {
    expect(validasiTransaksi({ ...base, utangSebelumnya: 150000, nominal: 50000 })).toBeNull();
    expect(validasiTransaksi({ ...base, utangSebelumnya: 150000, nominal: 50001 })).toMatch(/melebihi batas/i);
  });

  it('counts the existing debt, not just the new amount', () => {
    expect(validasiTransaksi({ ...base, utangSebelumnya: 180000, nominal: 30000 })).toMatch(/melebihi batas/i);
  });

  it('allows any amount (up to the maximum) when the customer has no limit', () => {
    expect(validasiTransaksi({ ...base, batasKasbon: null, nominal: 5_000_000 })).toBeNull();
  });

  // KARAKTERISASI perilaku saat ini (bukan berarti sudah benar):
  // validasiPelanggan mengizinkan batas = 0, tetapi di sini `0` dianggap "tanpa batas"
  // karena kondisi `i.batasKasbon && ...`. Perlu dikonfirmasi ke pemilik produk:
  // apakah batas 0 berarti "tidak boleh kasbon" atau "tanpa batas"?
  it('CURRENT BEHAVIOUR: a limit of 0 behaves like "no limit"', () => {
    expect(validasiTransaksi({ ...base, batasKasbon: 0, nominal: 100000 })).toBeNull();
  });
});

describe('validation · transaction: locked customer (overdue > 7 days)', () => {
  it('blocks a new credit', () => {
    expect(validasiTransaksi({ ...base, terkunci: true })).toMatch(/ditangguhkan/i);
  });

  it('still lets the customer pay the debt', () => {
    expect(
      validasiTransaksi({ ...base, jenis: 'cicilan', terkunci: true, utangSebelumnya: 80000, nominal: 80000 })
    ).toBeNull();
  });
});

describe('validation · transaction: due date', () => {
  it('requires a date when the option is "calendar"', () => {
    expect(validasiTransaksi({ ...base, tempoOption: 'kalender', kalenderDate: '' })).toMatch(/tanggal jatuh tempo/i);
    expect(validasiTransaksi({ ...base, tempoOption: 'kalender', kalenderDate: '2026-11-01' })).toBeNull();
  });

  it('does not ask for a date for the other options', () => {
    expect(validasiTransaksi({ ...base, tempoOption: 'gajian', kalenderDate: '' })).toBeNull();
  });
});

describe('validation · transaction: payment (cicilan)', () => {
  const bayar = { ...base, jenis: 'cicilan' as const };

  // Boundary: bayar = sisa utang (lolos) | bayar = sisa + 1 (gagal)
  it('allows paying exactly the remaining debt, and rejects 1 rupiah more', () => {
    expect(validasiTransaksi({ ...bayar, utangSebelumnya: 50000, nominal: 50000 })).toBeNull();
    expect(validasiTransaksi({ ...bayar, utangSebelumnya: 50000, nominal: 50001 })).toMatch(/melebihi sisa utang/i);
  });

  it('rejects any payment when there is no debt', () => {
    expect(validasiTransaksi({ ...bayar, utangSebelumnya: 0, nominal: 1000 })).toMatch(/melebihi sisa utang/i);
  });

  it('ignores the credit limit for payments', () => {
    expect(validasiTransaksi({ ...bayar, batasKasbon: 10, utangSebelumnya: 5000, nominal: 5000 })).toBeNull();
  });
});
