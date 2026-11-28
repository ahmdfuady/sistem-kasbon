import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fakeQuery, ok, fail } from '../../helpers/fake-db';

// Batas "luar" yang kita tiru = klien Supabase. Semua kode di dalam api/
// (uid -> query -> must -> mapping angka) berjalan ASLI dan bekerja sama.
const db = vi.hoisted(() => ({ from: vi.fn(), getSession: vi.fn() }));
vi.mock('../../../lib/supabase', () => ({
  supabase: { from: db.from, auth: { getSession: db.getSession } },
}));

import { listTransaksi, createTransaksi, deleteTransaksi, nextNoKwitansi } from '../../../api';

const loginSebagai = (id: string | null) =>
  db.getSession.mockResolvedValue({ data: { session: id ? { user: { id } } : null }, error: null });

const pakaiDb = (result: ReturnType<typeof ok>) => {
  const q = fakeQuery(result);
  db.from.mockReturnValue(q.builder);
  return q;
};

beforeEach(() => loginSebagai('warung-A'));

describe('integration · api/transactions: listTransaksi', () => {
  it('only asks for rows of the logged-in shop, newest first', async () => {
    const q = pakaiDb(ok([]));
    await listTransaksi();
    expect(db.from).toHaveBeenCalledWith('transaksi');
    expect(q.has('eq', 'warung_id', 'warung-A')).toBe(true);
    expect(q.has('order', 'created_at', { ascending: false })).toBe(true);
  });

  it('adds the optional filters only when they are given', async () => {
    const q = pakaiDb(ok([]));
    await listTransaksi({ pelangganId: 'p9', fromISO: '2026-10-01', toISO: '2026-11-01', limit: 50 });
    expect(q.has('eq', 'pelanggan_id', 'p9')).toBe(true);
    expect(q.has('gte', 'created_at', '2026-10-01')).toBe(true);
    expect(q.has('lt', 'created_at', '2026-11-01')).toBe(true);
    expect(q.has('limit', 50)).toBe(true);

    const polos = pakaiDb(ok([]));
    await listTransaksi();
    expect(polos.has('eq', 'pelanggan_id')).toBe(false);
    expect(polos.has('limit', 5000)).toBe(true); // batas bawaan
  });

  it('converts amounts that the database returns as strings into numbers', async () => {
    pakaiDb(ok([{ id: 't1', nominal: '50000.00', jenis: 'kasbon' }]));
    const hasil = await listTransaksi();
    expect(hasil[0].nominal).toBe(50000);
    expect(typeof hasil[0].nominal).toBe('number');
  });

  it('throws the database message when the query fails', async () => {
    pakaiDb(fail('permission denied'));
    await expect(listTransaksi()).rejects.toThrow('permission denied');
  });
});

describe('integration · api/transactions: createTransaksi', () => {
  const input = { pelanggan_id: 'p1', jenis: 'kasbon' as const, nominal: 25000, barang: 'Gula' };

  it('saves the transaction under the logged-in shop', async () => {
    const q = pakaiDb(ok({ id: 't1', ...input, warung_id: 'warung-A', nominal: '25000' }));
    const hasil = await createTransaksi(input);
    expect(db.from).toHaveBeenCalledWith('transaksi');
    expect(q.argsOf('insert')).toEqual([{ ...input, warung_id: 'warung-A' }]);
    expect(hasil.nominal).toBe(25000);
  });

  it('SECURITY: cannot be tricked into saving under another shop', async () => {
    const q = pakaiDb(ok({ id: 't1', nominal: 1 }));
    await createTransaksi({ ...input, warung_id: 'warung-LAIN' } as never);
    expect((q.argsOf('insert')?.[0] as { warung_id: string }).warung_id).toBe('warung-A');
  });

  it('shows a readable message when the database blocks a credit over the limit', async () => {
    pakaiDb(fail('Kasbon melebihi batas pelanggan (batas Rp 200000, utang sekarang Rp 180000)'));
    await expect(createTransaksi(input)).rejects.toThrow(
      'Kasbon melebihi batas pelanggan (batas Rp 200.000, utang sekarang Rp 180.000).'
    );
  });
});

describe('integration · api/transactions: deleteTransaksi', () => {
  it('deletes by id AND shop, so one shop can never delete another shop\'s row', async () => {
    const q = pakaiDb(ok(null));
    await deleteTransaksi('t7');
    expect(q.has('delete')).toBe(true);
    expect(q.has('eq', 'warung_id', 'warung-A')).toBe(true);
    expect(q.has('eq', 'id', 't7')).toBe(true);
  });

  it('throws when the database refuses', async () => {
    pakaiDb(fail('row not found'));
    await expect(deleteTransaksi('x')).rejects.toThrow('row not found');
  });
});

describe('integration · api/transactions: nextNoKwitansi', () => {
  it('starts at KWT-0001 when there is no receipt yet', async () => {
    pakaiDb(ok([]));
    await expect(nextNoKwitansi()).resolves.toBe('KWT-0001');
  });

  it('continues from the highest existing number', async () => {
    pakaiDb(ok([{ no_kwitansi: 'KWT-0009' }]));
    await expect(nextNoKwitansi()).resolves.toBe('KWT-0010');
  });

  it('handles numbers bigger than 4 digits', async () => {
    pakaiDb(ok([{ no_kwitansi: 'KWT-9999' }]));
    await expect(nextNoKwitansi()).resolves.toBe('KWT-10000');
  });

  it('only looks at payments (cicilan) of this shop', async () => {
    const q = pakaiDb(ok([]));
    await nextNoKwitansi();
    expect(q.has('eq', 'jenis', 'cicilan')).toBe(true);
    expect(q.has('eq', 'warung_id', 'warung-A')).toBe(true);
  });
});

describe('integration · api: nobody is logged in', () => {
  it('every function refuses BEFORE touching the database', async () => {
    loginSebagai(null);
    await expect(listTransaksi()).rejects.toThrow('Sesi login berakhir');
    await expect(createTransaksi({ pelanggan_id: 'p', jenis: 'kasbon', nominal: 1 })).rejects.toThrow('Sesi login berakhir');
    await expect(deleteTransaksi('x')).rejects.toThrow('Sesi login berakhir');
    await expect(nextNoKwitansi()).rejects.toThrow('Sesi login berakhir');
    expect(db.from).not.toHaveBeenCalled();
  });
});
