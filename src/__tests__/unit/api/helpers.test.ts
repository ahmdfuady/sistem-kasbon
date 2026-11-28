import { describe, it, expect, vi, beforeEach } from 'vitest';

// api/helpers.ts memakai klien Supabase. Di unit test kita ganti dengan tiruan supaya
// tidak butuh internet, file .env.local, ataupun database sungguhan.
vi.mock('../../../lib/supabase', () => ({
  supabase: { auth: { getSession: vi.fn() } },
}));
import { supabase } from '../../../lib/supabase';
import { must, uid, num } from '../../../api/helpers';

describe('unit · api helpers: error handling (Supabase is mocked)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the data when the database reports no error', () => {
    expect(must({ id: 1 }, null)).toEqual({ id: 1 });
  });

  it('rewrites the database limit error into a readable Indonesian message', () => {
    const dbError = { message: 'Kasbon melebihi batas pelanggan (batas Rp 200000, utang sekarang Rp 150000)' };
    expect(() => must(null, dbError)).toThrow(
      'Kasbon melebihi batas pelanggan (batas Rp 200.000, utang sekarang Rp 150.000).'
    );
  });

  it('passes other database errors through unchanged', () => {
    expect(() => must(null, { message: 'permission denied' })).toThrow('permission denied');
  });

  it('refuses to query data when nobody is logged in', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: null }, error: null } as never);
    await expect(uid()).rejects.toThrow('Sesi login berakhir');
  });

  it('returns the logged-in account id used to filter every query', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { user: { id: 'akun-123' } } },
      error: null,
    } as never);
    await expect(uid()).resolves.toBe('akun-123');
  });

  it('converts database numbers (which can arrive as strings) safely', () => {
    expect(num('50000')).toBe(50000);
    expect(num(null)).toBe(0);
    expect(num(undefined)).toBe(0);
  });
});
