import { describe, it, expect, vi, afterEach } from 'vitest';
import { validasiTransaksi } from '../../../validation';
import { saldoBerjalan, sum, daftarTelat, daftarPerluDitagih } from '../../../lib/analytics';
import { hitungStatusKasbon } from '../../../features/dashboard/customers/detail/historyAnalysis';
import { buildKwitansi, buildNotaKasbon, buildPesanTagihan, buildWaLink } from '../../../lib/utils';
import { mkSaldo, mkTrans, jam } from '../../helpers/factories';
import type { Transaksi } from '../../../lib/types';

// Satu "perjalanan" (user journey): beberapa modul asli bekerja bersama, tanpa tiruan apa pun.
// validation + analytics + historyAnalysis + utils (currency/whatsapp/date)

const utangSekarang = (list: Transaksi[]) => sum(list, 'kasbon') - sum(list, 'cicilan');

const form = (utang: number, over: Partial<Parameters<typeof validasiTransaksi>[0]> = {}) => ({
  pelangganDipilih: true,
  jenis: 'kasbon' as const,
  nominal: 0,
  utangSebelumnya: utang,
  batasKasbon: 100000 as number | null,
  terkunci: false,
  tempoOption: '1minggu' as const,
  kalenderDate: '',
  ...over,
});

afterEach(() => vi.useRealTimers());

describe('integration · flow: life of one customer debt (limit Rp 100.000)', () => {
  it('credit -> blocked by limit -> partial payment -> too-large payment rejected -> paid off', () => {
    const riwayat: Transaksi[] = [];

    // 1. Pak Budi ngutang 60.000: lolos validasi, masuk buku, nota tampil total utang yang benar
    expect(validasiTransaksi(form(0, { nominal: 60000 }))).toBeNull();
    riwayat.push(mkTrans({ id: 'k1', jenis: 'kasbon', nominal: 60000, barang: 'Beras', created_at: jam(20) }));
    expect(utangSekarang(riwayat)).toBe(60000);
    const nota = buildNotaKasbon({ namaWarga: 'Pak Budi', namaWarung: 'Warung Soenda', barang: 'Beras', nominal: 60000, totalUtang: utangSekarang(riwayat) });
    expect(nota).toContain('Total utang sekarang: Rp 60.000');

    // 2. Mau ngutang lagi 50.000 -> 60.000 + 50.000 melebihi batas 100.000 -> ditolak
    expect(validasiTransaksi(form(60000, { nominal: 50000 }))).toMatch(/melebihi batas/i);

    // 3. Bayar 30.000 (cicilan): lolos, utang turun jadi 30.000
    expect(validasiTransaksi(form(60000, { jenis: 'cicilan', nominal: 30000 }))).toBeNull();
    riwayat.push(mkTrans({ id: 'b1', jenis: 'cicilan', nominal: 30000, metode_bayar: 'tunai', created_at: jam(22) }));
    expect(utangSekarang(riwayat)).toBe(30000);
    expect(hitungStatusKasbon(riwayat).get('k1')).toEqual({ terbayar: 30000, sisa: 30000 });
    expect(saldoBerjalan(riwayat).get('b1')).toEqual({ sebelum: 60000, sesudah: 30000 });

    // 4. Mau bayar 50.000 padahal sisa 30.000 -> ditolak
    expect(validasiTransaksi(form(30000, { jenis: 'cicilan', nominal: 50000 }))).toMatch(/melebihi sisa utang/i);

    // 5. Bayar pas 30.000 -> lunas, kwitansi bertuliskan LUNAS, status kasbon sisa 0
    expect(validasiTransaksi(form(30000, { jenis: 'cicilan', nominal: 30000 }))).toBeNull();
    riwayat.push(mkTrans({ id: 'b2', jenis: 'cicilan', nominal: 30000, metode_bayar: 'qris', created_at: jam(25) }));
    expect(utangSekarang(riwayat)).toBe(0);
    expect(hitungStatusKasbon(riwayat).get('k1')).toEqual({ terbayar: 60000, sisa: 0 });
    expect(buildKwitansi({ namaWarga: 'Pak Budi', namaWarung: 'Warung Soenda', nominal: 30000, metode: 'qris', sisaUtang: utangSekarang(riwayat) })).toContain('LUNAS');
  });

  it('a customer who is already locked can pay but cannot take new credit', () => {
    expect(validasiTransaksi(form(80000, { nominal: 10000, terkunci: true }))).toMatch(/ditangguhkan/i);
    expect(validasiTransaksi(form(80000, { jenis: 'cicilan', nominal: 80000, terkunci: true }))).toBeNull();
  });
});

describe('integration · flow: collecting overdue debts through WhatsApp', () => {
  it('overdue customers are listed, and the reminder link carries the right number and amount', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 30, 9, 0, 0));

    const saldos = [
      mkSaldo({ pelanggan_id: 'a', nama: 'Pak Budi', whatsapp: '0812-3456-7890', sisa_utang: 75000, hari_telat: 4, jatuh_tempo_terakhir: '2026-10-26' }),
      mkSaldo({ pelanggan_id: 'b', nama: 'Bu Sari', sisa_utang: 20000, hari_telat: 0, jatuh_tempo_terakhir: '2026-10-30' }), // jatuh tempo hari ini
      mkSaldo({ pelanggan_id: 'c', nama: 'Pak Joko', sisa_utang: 0, hari_telat: 9 }), // sudah lunas -> tidak ditagih
    ];

    expect(daftarTelat(saldos).map((s) => s.nama)).toEqual(['Pak Budi']);
    const perluDitagih = daftarPerluDitagih(saldos);
    expect(perluDitagih.map((s) => s.nama)).toEqual(['Pak Budi', 'Bu Sari']);

    const budi = perluDitagih[0];
    const pesan = buildPesanTagihan({
      template: 'santun', namaWarga: budi.nama, namaWarung: 'Warung Soenda', namaPemilik: 'Billy',
      nominal: budi.sisa_utang, jatuhTempo: budi.jatuh_tempo_terakhir,
    });
    const link = buildWaLink(budi.whatsapp, pesan);

    expect(link.startsWith('https://wa.me/6281234567890?text=')).toBe(true);
    expect(decodeURIComponent(link)).toContain('Rp 75.000');
    expect(decodeURIComponent(link)).toContain('Pak Budi');
  });
});
