// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Pelanggan } from '../../../lib/types';

const api = vi.hoisted(() => ({ createPelanggan: vi.fn(), updatePelanggan: vi.fn() }));
const auth = vi.hoisted(() => ({ useAuth: vi.fn() }));
vi.mock('../../../api', () => api);
vi.mock('../../../features/auth/AuthContext', () => auth);

import AddCustomerModal from '../../../components/AddCustomerModal';

const NAMA = 'contoh: Pak Joko (Bengkel Depan)';
const WA = 'contoh: 081234567890';
const BATAS = 'Kosongkan = tanpa batas';

const pelanggan = (over: Partial<Pelanggan> = {}): Pelanggan => ({
  id: 'p1', warung_id: 'w1', kode: 'PLG-0001', nama: 'Pak Budi', whatsapp: '081234567890',
  alamat: 'Samping bengkel', catatan_pribadi: null, batas_kasbon: 150000, created_at: '2026-10-01T00:00:00Z', ...over,
});

function tampilkan(opts: { plafonDefault?: number | null; initial?: Pelanggan | null } = {}) {
  auth.useAuth.mockReturnValue({ warung: { plafon_default: opts.plafonDefault ?? null } });
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const user = userEvent.setup();
  render(<AddCustomerModal initial={opts.initial} onClose={onClose} onSaved={onSaved} />);
  return { user, onClose, onSaved };
}

afterEach(cleanup);

describe('integration · AddCustomerModal: new customer', () => {
  it('pre-fills the credit limit from the shop default', () => {
    tampilkan({ plafonDefault: 200000 });
    expect(screen.getByPlaceholderText(BATAS)).toHaveValue('200.000');
  });

  it('shows an error and does not save when the name is empty', async () => {
    const { user, onSaved } = tampilkan();
    await user.click(screen.getByRole('button', { name: /simpan/i }));
    expect(await screen.findByText('Nama pelanggan wajib diisi.')).toBeInTheDocument();
    expect(api.createPelanggan).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('shows an error for an invalid WhatsApp number', async () => {
    const { user } = tampilkan();
    await user.type(screen.getByPlaceholderText(NAMA), 'Budi');
    await user.type(screen.getByPlaceholderText(WA), '12');
    await user.click(screen.getByRole('button', { name: /simpan/i }));
    expect(await screen.findByText(/WhatsApp tidak valid/)).toBeInTheDocument();
    expect(api.createPelanggan).not.toHaveBeenCalled();
  });

  it('formats the limit with dots while typing and drops non-digits', async () => {
    const { user } = tampilkan();
    const batas = screen.getByPlaceholderText(BATAS);
    await user.type(batas, '15a0000');
    expect(batas).toHaveValue('150.000');
  });

  it('sends a clean payload (trimmed, empty -> null, limit as number) and reports the saved customer', async () => {
    const tersimpan = pelanggan({ id: 'baru' });
    api.createPelanggan.mockResolvedValue(tersimpan);
    const { user, onSaved } = tampilkan({ plafonDefault: 200000 });

    await user.type(screen.getByPlaceholderText(NAMA), '  Budi  ');
    await user.type(screen.getByPlaceholderText(WA), '081234567890');
    await user.click(screen.getByRole('button', { name: /simpan/i }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(tersimpan));
    expect(api.createPelanggan).toHaveBeenCalledWith({
      nama: 'Budi',
      whatsapp: '081234567890',
      alamat: null,
      catatan_pribadi: null,
      batas_kasbon: 200000,
    });
    expect(api.updatePelanggan).not.toHaveBeenCalled();
  });

  it('saves "no limit" as null when the limit field is cleared', async () => {
    api.createPelanggan.mockResolvedValue(pelanggan());
    const { user } = tampilkan({ plafonDefault: 200000 });
    await user.type(screen.getByPlaceholderText(NAMA), 'Budi');
    await user.clear(screen.getByPlaceholderText(BATAS));
    await user.click(screen.getByRole('button', { name: /simpan/i }));
    await waitFor(() => expect(api.createPelanggan).toHaveBeenCalled());
    expect(api.createPelanggan.mock.calls[0][0].batas_kasbon).toBeNull();
  });

  it('shows the server error and stays open so the user can retry', async () => {
    api.createPelanggan.mockRejectedValue(new Error('Koneksi terputus'));
    const { user, onSaved } = tampilkan();
    await user.type(screen.getByPlaceholderText(NAMA), 'Budi');
    await user.click(screen.getByRole('button', { name: /simpan/i }));
    expect(await screen.findByText('Koneksi terputus')).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /simpan/i })).toBeEnabled();
  });

  it('closes without saving when "Batal" is clicked', async () => {
    const { user, onClose } = tampilkan();
    await user.click(screen.getByRole('button', { name: 'Batal' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(api.createPelanggan).not.toHaveBeenCalled();
  });
});

describe('integration · AddCustomerModal: edit mode', () => {
  it('shows the existing data and updates instead of creating', async () => {
    const diubah = pelanggan({ nama: 'Pak Budi Santoso' });
    api.updatePelanggan.mockResolvedValue(diubah);
    const { user, onSaved } = tampilkan({ initial: pelanggan() });

    expect(screen.getByText('Ubah Data Pelanggan')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(NAMA)).toHaveValue('Pak Budi');
    expect(screen.getByPlaceholderText(BATAS)).toHaveValue('150.000');

    await user.type(screen.getByPlaceholderText(NAMA), ' Santoso');
    await user.click(screen.getByRole('button', { name: /simpan/i }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(diubah));
    expect(api.updatePelanggan).toHaveBeenCalledWith('p1', expect.objectContaining({ nama: 'Pak Budi Santoso' }));
    expect(api.createPelanggan).not.toHaveBeenCalled();
  });
});
