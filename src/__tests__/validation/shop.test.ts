import { describe, it, expect } from 'vitest';
import { validasiProfilWarung } from '../../validation';

const valid = { namaWarung: 'Warung Soenda', namaPemilik: 'Billy', whatsapp: '081234567890' };

describe('validation · shop profile', () => {
  it('accepts a complete profile, and a profile without phone number', () => {
    expect(validasiProfilWarung(valid)).toBeNull();
    expect(validasiProfilWarung({ ...valid, whatsapp: '' })).toBeNull();
  });

  it('validates in order: shop name, owner name, phone', () => {
    expect(validasiProfilWarung({ namaWarung: '', namaPemilik: '', whatsapp: '1' })).toMatch(/Nama warung/);
    expect(validasiProfilWarung({ namaWarung: 'W', namaPemilik: '', whatsapp: '1' })).toMatch(/Nama pemilik/);
    expect(validasiProfilWarung({ namaWarung: 'W', namaPemilik: 'A', whatsapp: '1' })).toMatch(/WhatsApp/);
  });

  it('rejects names longer than 100 characters', () => {
    expect(validasiProfilWarung({ ...valid, namaWarung: 'a'.repeat(101) })).toMatch(/maksimal 100/);
    expect(validasiProfilWarung({ ...valid, namaPemilik: 'a'.repeat(101) })).toMatch(/maksimal 100/);
  });
});
