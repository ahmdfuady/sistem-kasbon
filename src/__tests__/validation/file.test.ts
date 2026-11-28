import { describe, it, expect } from 'vitest';
import { validasiFotoProfil, MAKS_FOTO_MB } from '../../validation';

// File asli tidak dibutuhkan: validasi hanya membaca `type` dan `size`.
const file = (type: string, size: number) => ({ type, size }) as File;
const MB = 1024 * 1024;

describe('validation · profile photo', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s', (type) => {
    expect(validasiFotoProfil(file(type, 100 * 1024))).toBeNull();
  });

  it.each(['application/pdf', 'text/plain', ''])('rejects a non-image type: "%s"', (type) => {
    expect(validasiFotoProfil(file(type, 100))).toMatch(/gambar/i);
  });

  // Boundary ukuran: tepat 2 MB lolos, 1 byte lebih gagal
  it('allows up to exactly 2 MB, and rejects 1 byte more', () => {
    expect(MAKS_FOTO_MB).toBe(2);
    expect(validasiFotoProfil(file('image/png', 2 * MB))).toBeNull();
    expect(validasiFotoProfil(file('image/png', 2 * MB + 1))).toMatch(/2 MB/);
  });

  it('checks the type before the size', () => {
    expect(validasiFotoProfil(file('application/pdf', 10 * MB))).toMatch(/gambar/i);
  });
});
