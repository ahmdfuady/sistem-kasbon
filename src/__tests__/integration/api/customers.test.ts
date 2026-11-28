import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fakeQuery, ok, fail } from '../../helpers/fake-db';

const db = vi.hoisted(() => ({ from: vi.fn(), getSession: vi.fn() }));
vi.mock('../../../lib/supabase', () => ({
  supabase: { from: db.from, auth: { getSession: db.getSession } },
}));

import { listSaldo, getSaldo, createPelanggan, updatePelanggan, deletePelanggan } from '../../../api';

const pakaiDb = (result: ReturnType<typeof ok>) => {
  const q = fakeQuery(result);
  db.from.mockReturnValue(q.builder);
  return q;
};

beforeEach(() => {
  db.getSession.mockResolvedValue({ data: { session: { user: { id: 'warung-A' } } }, error: null });
});

describe('integration · api/customers: balances', () => {
  const row = {
    pelanggan_id: 'p1', warung_id: 'warung-A', kode: 'PLG-0001', nama: 'Pak Budi', whatsapp: null,
    batas_kasbon: '200000', total_kasbon: '150000', total_bayar: '50000', sisa_utang: '100000',
    jatuh_tempo_terakhir: '2026-10-30', hari_telat: '3',
  };

  it('reads from the balance view, filtered by shop and sorted by name', async () => {
    const q = pakaiDb(ok([row]));
    await listSaldo();
    expect(db.from).toHaveBeenCalledWith('v_saldo_pelanggan');
    expect(q.has('eq', 'warung_id', 'warung-A')).toBe(true);
    expect(q.has('order', 'nama', { ascending: true })).toBe(true);
  });

  it('turns every numeric string into a number', async () => {
    pakaiDb(ok([row]));
    const [saldo] = await listSaldo();
    expect(saldo).toMatchObject({
      batas_kasbon: 200000, total_kasbon: 150000, total_bayar: 50000, sisa_utang: 100000, hari_telat: 3,
    });
  });

  it('keeps "no limit" as null instead of turning it into 0', async () => {
    pakaiDb(ok([{ ...row, batas_kasbon: null }]));
    const [saldo] = await listSaldo();
    expect(saldo.batas_kasbon).toBeNull();
  });

  it('getSaldo returns null for an unknown customer', async () => {
    const q = pakaiDb(ok(null));
    await expect(getSaldo('tidak-ada')).resolves.toBeNull();
    expect(q.has('eq', 'pelanggan_id', 'tidak-ada')).toBe(true);
  });
});

describe('integration · api/customers: create, update, delete', () => {
  it('createPelanggan stamps the logged-in shop on the new customer', async () => {
    const q = pakaiDb(ok({ id: 'p9', nama: 'Bu Sari', batas_kasbon: null }));
    const hasil = await createPelanggan({ nama: 'Bu Sari', batas_kasbon: null });
    expect(db.from).toHaveBeenCalledWith('pelanggan');
    expect(q.argsOf('insert')).toEqual([{ nama: 'Bu Sari', batas_kasbon: null, warung_id: 'warung-A' }]);
    expect(hasil.batas_kasbon).toBeNull();
  });

  it('updatePelanggan filters by shop AND id', async () => {
    const q = pakaiDb(ok({ id: 'p9', nama: 'Bu Sari Baru', batas_kasbon: '300000' }));
    const hasil = await updatePelanggan('p9', { nama: 'Bu Sari Baru' });
    expect(q.argsOf('update')).toEqual([{ nama: 'Bu Sari Baru' }]);
    expect(q.has('eq', 'warung_id', 'warung-A')).toBe(true);
    expect(q.has('eq', 'id', 'p9')).toBe(true);
    expect(hasil.batas_kasbon).toBe(300000);
  });

  it('deletePelanggan filters by shop AND id, and throws on failure', async () => {
    const q = pakaiDb(ok(null));
    await deletePelanggan('p9');
    expect(q.has('eq', 'warung_id', 'warung-A')).toBe(true);
    expect(q.has('eq', 'id', 'p9')).toBe(true);

    pakaiDb(fail('foreign key violation'));
    await expect(deletePelanggan('p9')).rejects.toThrow('foreign key violation');
  });
});
