import { describe, it, expect } from 'vitest';
import { infoStatus, monthKey, rb, PER_HALAMAN } from '../../../features/dashboard/reports/helpers';
import { saldoBerjalan } from '../../../lib/analytics';
import { mkTrans, jam } from '../../helpers/factories';

describe('unit · report: report table labels', () => {
  const trans = [
    mkTrans({ id: 'k1', jenis: 'kasbon', nominal: 100000, tempo_option: '1minggu', created_at: jam(1) }),
    mkTrans({ id: 'b1', jenis: 'cicilan', nominal: 50000, metode_bayar: 'transfer', created_at: jam(2) }),
    mkTrans({ id: 'b2', jenis: 'cicilan', nominal: 50000, metode_bayar: 'qris', created_at: jam(3) }),
  ];
  const saldo = saldoBerjalan(trans);

  it('labels a credit with its due-date option', () => {
    expect(infoStatus(trans[0], saldo).teks).toBe('Tempo 1 Minggu');
  });

  it('labels a partial payment with its percentage of the debt', () => {
    expect(infoStatus(trans[1], saldo).teks).toBe('Cicilan 50%');
  });

  it('labels the payment that clears the debt as LUNAS with its method', () => {
    expect(infoStatus(trans[2], saldo).teks).toBe('Lunas QRIS');
  });

  it('formats chart axis labels and month keys', () => {
    expect(rb(150000)).toBe('150rb');
    expect(rb(500)).toBe('500');
    expect(monthKey(new Date(2026, 9, 5, 10).toISOString())).toBe('2026-10');
    expect(PER_HALAMAN).toBe(10);
  });
});
