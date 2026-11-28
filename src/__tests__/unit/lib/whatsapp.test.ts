import { describe, it, expect } from 'vitest';
import {
  normalizeWa, buildWaLink, buildPesanTagihan, buildKwitansi, buildNotaKasbon,
} from '../../../lib/utils';

describe('unit · whatsapp: numbers, links and message templates', () => {
  it('normalizes Indonesian numbers to the 62 format', () => {
    expect(normalizeWa('0812-3456-7890')).toBe('6281234567890');
    expect(normalizeWa('81234567890')).toBe('6281234567890');
    expect(normalizeWa('+62 812 3456 7890')).toBe('6281234567890');
    expect(normalizeWa('')).toBeNull();
    expect(normalizeWa(null)).toBeNull();
  });

  it('builds a wa.me link with the message URL-encoded', () => {
    const link = buildWaLink('081234567890', 'Halo Pak & Bu');
    expect(link.startsWith('https://wa.me/6281234567890?text=')).toBe(true);
    expect(link).toContain(encodeURIComponent('Halo Pak & Bu'));
  });

  it('writes the polite and the formal reminder templates', () => {
    const p = { namaWarga: 'Pak Budi', namaWarung: 'Warung Soenda', namaPemilik: 'Billy', nominal: 75000 };
    const santun = buildPesanTagihan({ ...p, template: 'santun' });
    const formal = buildPesanTagihan({ ...p, template: 'formal', catatanStruk: 'Terima kasih' });
    expect(santun).toContain("Assalamu'alaikum Pak Budi");
    expect(santun).toContain('Rp 75.000');
    expect(formal).toContain('Yth. Bapak/Ibu Pak Budi');
    expect(formal).toContain('Terima kasih');
  });

  it('marks a receipt as LUNAS only when no debt remains', () => {
    const k = { namaWarga: 'Budi', namaWarung: 'W', nominal: 20000, metode: 'qris' };
    expect(buildKwitansi({ ...k, sisaUtang: 0 })).toContain('LUNAS');
    expect(buildKwitansi({ ...k, sisaUtang: 5000 })).toContain('Sisa utang: Rp 5.000');
    expect(buildKwitansi({ ...k, sisaUtang: 0 })).toContain('QRIS');
  });

  it('includes the items and total debt in the credit note', () => {
    const nota = buildNotaKasbon({ namaWarga: 'Budi', namaWarung: 'W', barang: 'Gula 1kg', nominal: 15000, totalUtang: 65000 });
    expect(nota).toContain('Barang: Gula 1kg');
    expect(nota).toContain('Total utang sekarang: Rp 65.000');
  });
});
