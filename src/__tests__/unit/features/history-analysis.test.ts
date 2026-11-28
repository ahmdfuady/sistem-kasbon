import { describe, it, expect } from 'vitest';
import { hitungStatusKasbon, hitungBarangFavorit, hitungPola } from '../../../features/dashboard/customers/detail/historyAnalysis';
import { saldoBerjalan } from '../../../lib/analytics';
import { mkTrans, jam } from '../../helpers/factories';

describe('unit · history analysis: status of each credit (payments are applied oldest-first)', () => {
  it('uses payments to settle the oldest credit first, then the next one', () => {
    const status = hitungStatusKasbon([
      mkTrans({ id: 'k2', jenis: 'kasbon', nominal: 30000, created_at: jam(21) }),
      mkTrans({ id: 'k1', jenis: 'kasbon', nominal: 50000, created_at: jam(20) }), // sengaja tidak urut
      mkTrans({ id: 'b1', jenis: 'cicilan', nominal: 60000, created_at: jam(22) }),
    ]);
    expect(status.get('k1')).toEqual({ terbayar: 50000, sisa: 0 }); // lunas
    expect(status.get('k2')).toEqual({ terbayar: 10000, sisa: 20000 }); // sisa Rp 20.000
  });

  it('leaves every credit unpaid when there are no payments, and never goes negative', () => {
    const belumBayar = hitungStatusKasbon([mkTrans({ id: 'k1', nominal: 40000 })]);
    expect(belumBayar.get('k1')).toEqual({ terbayar: 0, sisa: 40000 });

    const kelebihan = hitungStatusKasbon([
      mkTrans({ id: 'k1', jenis: 'kasbon', nominal: 10000, created_at: jam(20) }),
      mkTrans({ id: 'b1', jenis: 'cicilan', nominal: 99000, created_at: jam(21) }),
    ]);
    expect(kelebihan.get('k1')).toEqual({ terbayar: 10000, sisa: 0 });
  });
});

describe('unit · history analysis: favourite items of one customer', () => {
  it('ranks items by frequency, capitalises names and splits the amount evenly', () => {
    const favorit = hitungBarangFavorit([
      mkTrans({ id: 'a', barang: 'gas 3kg, telur', nominal: 40000 }),
      mkTrans({ id: 'b', barang: 'Gas 3kg', nominal: 22000 }), // huruf besar/kecil dianggap sama
      mkTrans({ id: 'c', jenis: 'cicilan', barang: 'gas 3kg', nominal: 99999 }), // pembayaran diabaikan
    ]);
    expect(favorit[0]).toEqual({ nama: 'Gas 3kg', jumlah: 2, nominal: 20000 + 22000 });
    expect(favorit[1]).toEqual({ nama: 'Telur', jumlah: 1, nominal: 20000 });
  });

  it('returns at most 3 items', () => {
    const favorit = hitungBarangFavorit([
      mkTrans({ id: 'a', barang: 'gula, kopi, teh, susu, roti' }),
    ]);
    expect(favorit).toHaveLength(3);
  });
});

describe('unit · history analysis: payment pattern and mini chart', () => {
  it('explains when there is not enough payment data yet', () => {
    expect(hitungPola([], new Map()).teks).toMatch(/Belum cukup data/);
    const satu = [mkTrans({ id: 'b1', jenis: 'cicilan', created_at: jam(20) })];
    expect(hitungPola(satu, saldoBerjalan(satu)).teks).toMatch(/Baru membayar 1 kali/);
  });

  it('reports the average number of days between payments', () => {
    const trans = [
      mkTrans({ id: 'k1', jenis: 'kasbon', nominal: 90000, created_at: jam(1) }),
      mkTrans({ id: 'b1', jenis: 'cicilan', nominal: 30000, created_at: jam(5) }),
      mkTrans({ id: 'b2', jenis: 'cicilan', nominal: 30000, created_at: jam(11) }), // 6 hari setelah b1
    ];
    expect(hitungPola(trans, saldoBerjalan(trans)).teks).toBe('Rata-rata membayar setiap 6 hari sekali');
  });

  it('draws a flat line without enough points, and a real line otherwise', () => {
    const datar = hitungPola([mkTrans({ id: 'k1' })], new Map());
    expect(datar.path).toBe('M0 15 L100 15');

    const trans = [
      mkTrans({ id: 'k1', jenis: 'kasbon', nominal: 50000, created_at: jam(1) }),
      mkTrans({ id: 'b1', jenis: 'cicilan', nominal: 50000, created_at: jam(2) }),
    ];
    const pola = hitungPola(trans, saldoBerjalan(trans));
    expect(pola.path.startsWith('M')).toBe(true);
    expect(pola.path).toContain('L');
    expect(pola.last.x).toBeCloseTo(98, 0); // titik terakhir ada di ujung kanan grafik
  });
});
