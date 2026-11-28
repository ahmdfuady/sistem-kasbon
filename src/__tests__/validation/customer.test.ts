import { describe, it, expect } from 'vitest';
import { validasiPelanggan, MAKS_NOMINAL } from '../../validation';

const valid = { nama: 'Budi', whatsapp: '081234567890', batasKasbon: 200000 as number | null };

describe('validation · customer', () => {
  it('accepts a complete, valid customer', () => {
    expect(validasiPelanggan(valid)).toBeNull();
  });

  it('only needs a name: phone and limit are optional', () => {
    expect(validasiPelanggan({ nama: 'Budi', whatsapp: '', batasKasbon: null })).toBeNull();
  });

  it('requires the name', () => {
    expect(validasiPelanggan({ ...valid, nama: '' })).toMatch(/Nama pelanggan/);
    expect(validasiPelanggan({ ...valid, nama: '   ' })).toMatch(/Nama pelanggan/);
  });

  it('rejects an invalid phone number', () => {
    expect(validasiPelanggan({ ...valid, whatsapp: '12' })).toMatch(/WhatsApp/);
  });

  // Boundary untuk batas kasbon: -1 (gagal) | 0 (lolos) | MAKS (lolos) | MAKS+1 (gagal)
  it('validates the credit limit boundaries', () => {
    expect(validasiPelanggan({ ...valid, batasKasbon: -1 })).toMatch(/Batas kasbon/);
    expect(validasiPelanggan({ ...valid, batasKasbon: 0 })).toBeNull();
    expect(validasiPelanggan({ ...valid, batasKasbon: MAKS_NOMINAL })).toBeNull();
    expect(validasiPelanggan({ ...valid, batasKasbon: MAKS_NOMINAL + 1 })).toMatch(/Batas kasbon/);
  });

  it('reports errors in a fixed order: name, then phone, then limit', () => {
    expect(validasiPelanggan({ nama: '', whatsapp: '12', batasKasbon: -1 })).toMatch(/Nama pelanggan/);
    expect(validasiPelanggan({ nama: 'Budi', whatsapp: '12', batasKasbon: -1 })).toMatch(/WhatsApp/);
  });
});
