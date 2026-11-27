import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { formatRupiah, formatWaktu } = require('../../../utils/format');

// Rupiah dari Intl memakai spasi tak-putus (U+00A0), dinormalkan agar mudah dibandingkan.
const normal = (teks) => teks.replace(/\s/g, ' ');

describe('utils/format - formatRupiah', () => {
  it('memformat angka menjadi Rupiah tanpa desimal', () => {
    expect(normal(formatRupiah(12000))).toMatch(/^Rp ?12\.000$/);
  });

  it('memformat angka besar dengan pemisah ribuan', () => {
    expect(normal(formatRupiah(1500000))).toMatch(/^Rp ?1\.500\.000$/);
  });

  it('memformat nol', () => {
    expect(normal(formatRupiah(0))).toMatch(/^Rp ?0$/);
  });
});

describe('utils/format - formatWaktu', () => {
  it('memformat tanggal menjadi "YYYY-MM-DD HH:mm:ss"', () => {
    const tanggal = new Date(2026, 9, 29, 13, 20, 5); // 29 Okt 2026 13:20:05
    expect(formatWaktu(tanggal)).toBe('2026-10-29 13:20:05');
  });

  it('menambahkan nol di depan untuk angka satu digit', () => {
    const tanggal = new Date(2026, 0, 5, 7, 8, 9);
    expect(formatWaktu(tanggal)).toBe('2026-01-05 07:08:09');
  });

  it('memakai waktu sekarang jika tanpa argumen', () => {
    expect(formatWaktu()).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });
});
