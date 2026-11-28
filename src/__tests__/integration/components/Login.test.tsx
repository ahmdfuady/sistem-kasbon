// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Yang ditiru hanya "pintu ke luar": modul api (yang bicara ke Supabase).
// Komponen Login, aturan validasi, dan AuthContext berjalan ASLI.
const api = vi.hoisted(() => ({
  loginDenganSandi: vi.fn(),
  getWarung: vi.fn(),
  ensureWarung: vi.fn(),
}));
vi.mock('../../../api', () => api);
vi.mock('../../../lib/supabase', () => ({ supabase: {} }));

import Login from '../../../features/auth/Login';
import { REMEMBER_KEY } from '../../../features/auth/AuthContext';

const EMAIL = 'contoh: busiti.warung@gmail.com';
const SANDI = 'Masukkan kata sandi warung';

function tampilkan(props: Parameters<typeof Login>[0] = {}) {
  const user = userEvent.setup();
  render(<Login {...props} />);
  return {
    user,
    email: screen.getByPlaceholderText(EMAIL),
    sandi: screen.getByPlaceholderText(SANDI),
    masuk: screen.getByRole('button', { name: /masuk ke akun warung|memeriksa/i }),
  };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

describe('integration · Login page: client-side validation', () => {
  it('shows the email format error and never calls the server', async () => {
    const { user, email, sandi, masuk } = tampilkan();
    await user.type(email, 'budi@warung'); // lolos cek browser, tapi tidak lolos aturan aplikasi
    await user.type(sandi, 'rahasia123');
    await user.click(masuk);

    expect(await screen.findByText('Format email tidak valid.')).toBeInTheDocument();
    expect(api.loginDenganSandi).not.toHaveBeenCalled();
  });
});

describe('integration · Login page: signing in', () => {
  it('sends the credentials and tells the parent when login succeeds', async () => {
    api.loginDenganSandi.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    const onLoginSuccess = vi.fn();
    const { user, email, sandi, masuk } = tampilkan({ onLoginSuccess });

    await user.type(email, 'budi@warung.id');
    await user.type(sandi, 'rahasia123');
    await user.click(masuk);

    await waitFor(() => expect(onLoginSuccess).toHaveBeenCalledTimes(1));
    expect(api.loginDenganSandi).toHaveBeenCalledWith('budi@warung.id', 'rahasia123');
  });

  it('shows a friendly message for wrong credentials and does not log in', async () => {
    api.loginDenganSandi.mockResolvedValue({ data: { user: null }, error: { message: 'Invalid login credentials' } });
    const onLoginSuccess = vi.fn();
    const { user, email, sandi, masuk } = tampilkan({ onLoginSuccess });

    await user.type(email, 'budi@warung.id');
    await user.type(sandi, 'salahsalah');
    await user.click(masuk);

    expect(await screen.findByText(/Email atau kata sandi salah/)).toBeInTheDocument();
    expect(onLoginSuccess).not.toHaveBeenCalled();
  });

  it('explains when the email has not been confirmed yet', async () => {
    api.loginDenganSandi.mockResolvedValue({ data: { user: null }, error: { message: 'Email not confirmed' } });
    const { user, email, sandi, masuk } = tampilkan();
    await user.type(email, 'budi@warung.id');
    await user.type(sandi, 'rahasia123');
    await user.click(masuk);
    expect(await screen.findByText(/Email belum dikonfirmasi/)).toBeInTheDocument();
  });

  it('shows the raw server message for any other error', async () => {
    api.loginDenganSandi.mockRejectedValue(new Error('Network down'));
    const { user, email, sandi, masuk } = tampilkan();
    await user.type(email, 'budi@warung.id');
    await user.type(sandi, 'rahasia123');
    await user.click(masuk);
    expect(await screen.findByText('Network down')).toBeInTheDocument();
  });

  it('disables the button and shows "Memeriksa..." while waiting, then recovers', async () => {
    let selesai!: (v: unknown) => void;
    api.loginDenganSandi.mockReturnValue(new Promise((r) => (selesai = r)));
    const { user, email, sandi, masuk } = tampilkan();
    await user.type(email, 'budi@warung.id');
    await user.type(sandi, 'rahasia123');
    await user.click(masuk);

    expect(await screen.findByText('Memeriksa...')).toBeInTheDocument();
    expect(masuk).toBeDisabled();

    selesai({ data: { user: null }, error: { message: 'Invalid login credentials' } });
    await waitFor(() => expect(masuk).toBeEnabled());
    expect(screen.getByText('Masuk ke Akun Warung')).toBeInTheDocument();
  });
});

describe('integration · Login page: small interactions', () => {
  it('the eye button toggles the password between hidden and visible', async () => {
    const { user, sandi } = tampilkan();
    expect(sandi).toHaveAttribute('type', 'password');
    await user.click(sandi.parentElement!.querySelector('button')!);
    expect(sandi).toHaveAttribute('type', 'text');
    await user.click(sandi.parentElement!.querySelector('button')!);
    expect(sandi).toHaveAttribute('type', 'password');
  });

  it('remembers "do not keep me signed in" after a successful login', async () => {
    api.loginDenganSandi.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    const { user, email, sandi, masuk } = tampilkan({ onLoginSuccess: vi.fn() });
    await user.click(screen.getByRole('checkbox')); // default tercentang -> matikan
    await user.type(email, 'budi@warung.id');
    await user.type(sandi, 'rahasia123');
    await user.click(masuk);
    await waitFor(() => expect(localStorage.getItem(REMEMBER_KEY)).toBe('0'));
  });

  it('the links call the navigation callbacks', async () => {
    const onForgotPassword = vi.fn();
    const onNavigateToRegister = vi.fn();
    const { user } = tampilkan({ onForgotPassword, onNavigateToRegister });
    await user.click(screen.getByRole('button', { name: 'Lupa Kata Sandi?' }));
    await user.click(screen.getByRole('button', { name: 'Daftar Warung Baru' }));
    expect(onForgotPassword).toHaveBeenCalledTimes(1);
    expect(onNavigateToRegister).toHaveBeenCalledTimes(1);
  });
});
