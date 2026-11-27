import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const u = require('../../../utils/pesanan');

const JAM = 60 * 60 * 1000;

describe('utils/pesanan - kode pesanan', () => {
  it('buatKodePesanan menghasilkan format LK-XXXXXX tanpa karakter membingungkan', () => {
    for (let i = 0; i < 50; i += 1) {
      const kode = u.buatKodePesanan();
      expect(kode).toMatch(/^LK-[A-Z2-9]{6}$/);
      expect(kode.slice(3)).not.toMatch(/[01OIL]/);
    }
  });

  it.each([
    ['LK-7K2QXM', 'LK-7K2QXM'],
    [' lk-7k2qxm ', 'LK-7K2QXM'],
    ['7K2QXM', 'LK-7K2QXM'],
    ['LK7K2QXM', 'LK-7K2QXM'],
    ['LK-7K2 QXM', 'LK-7K2QXM'],
  ])('normalisasiKode(%j) -> %s', (input, hasil) => {
    expect(u.normalisasiKode(input)).toBe(hasil);
  });

  it.each([['LK-123'], ['LK-0OIL11'], ['abc'], [''], [null], [123]])('normalisasiKode(%j) -> null', (input) => {
    expect(u.normalisasiKode(input)).toBeNull();
  });
});

describe('utils/pesanan - perhitungan biaya', () => {
  it.each([
    [3.2, 'kg', 3],
    [3.3, 'kg', 3.5],
    [1.3, 'kg', 2], // di bawah minimal 2 kg
    [0.5, 'Kg', 2],
    [5, 'kilogram', 5],
    [1, 'pasang', 1], // satuan tidak dibulatkan
    [3, 'pcs', 3],
  ])('hitungJumlahDitagih(%d, %s) -> %d', (jumlah, satuan, hasil) => {
    expect(u.hitungJumlahDitagih(jumlah, satuan)).toBe(hasil);
  });

  it('hitungTotal mengalikan harga dan jumlah lalu membulatkan', () => {
    expect(u.hitungTotal(8000, 3.5)).toBe(28000);
    expect(u.hitungTotal('7500.50', 2)).toBe(15001);
  });
});

describe('utils/pesanan - estimasi waktu', () => {
  it.each([
    ['2 hari', 48],
    ['6 jam', 6],
    ['1,5 hari', 36],
    ['2', 48],
    ['Kilat 24 Jam', 24],
    ['secepatnya', 48], // tidak terbaca -> default
    ['0 hari', 48],
    [null, 48],
  ])('estimasiKeJam(%j) -> %d jam', (teks, jam) => {
    expect(u.estimasiKeJam(teks)).toBe(jam);
  });

  it('hitungEstimasiSelesai menambahkan estimasi ke waktu awal', () => {
    const dari = new Date('2026-11-27T08:00:00Z');
    expect(u.hitungEstimasiSelesai('6 jam', dari).toISOString()).toBe('2026-11-27T14:00:00.000Z');
  });

  it('hitungEstimasiSelesai memakai waktu sekarang jika tanpa argumen', () => {
    const selisih = u.hitungEstimasiSelesai('1 jam').getTime() - Date.now();
    expect(selisih).toBeGreaterThan(JAM - 1000);
    expect(selisih).toBeLessThanOrEqual(JAM);
  });
});

describe('utils/pesanan - perluDiperbarui (risiko PRD: status lama tidak diperbarui)', () => {
  const sekarang = new Date('2026-11-27T12:00:00Z');
  const pesanan = (status, jamLalu) => ({ status, status_diubah_pada: new Date(sekarang - jamLalu * JAM) });

  it('true jika status proses tidak diperbarui lebih dari 3 jam', () => {
    expect(u.perluDiperbarui(pesanan('Dicuci', 3.5), sekarang)).toBe(true);
  });

  it('false jika baru diperbarui', () => {
    expect(u.perluDiperbarui(pesanan('Antre', 2), sekarang)).toBe(false);
  });

  it.each(['Siap Diambil', 'Selesai'])('false untuk status %s walaupun sudah lama', (status) => {
    expect(u.perluDiperbarui(pesanan(status, 10), sekarang)).toBe(false);
  });

  it('memakai waktu sekarang jika argumen tidak diberikan', () => {
    expect(u.perluDiperbarui({ status: 'Dijemur', status_diubah_pada: new Date(Date.now() - 4 * JAM) })).toBe(true);
  });
});

describe('utils/pesanan - data pelanggan', () => {
  it.each([
    ['081234567890', '6281234567890'],
    ['0812-3456-7890', '6281234567890'],
    ['+62 812 3456 7890', '6281234567890'],
    ['81234567890', '6281234567890'],
  ])('normalisasiNomorWa(%s) -> %s', (input, hasil) => {
    expect(u.normalisasiNomorWa(input)).toBe(hasil);
  });

  it.each([['12345'], ['0212345678'], ['abc'], [''], [undefined]])('normalisasiNomorWa(%j) -> null', (input) => {
    expect(u.normalisasiNomorWa(input)).toBeNull();
  });

  it.each([
    ['Ali Subianto', 'Ali S.'],
    ['  ali   subianto rahman ', 'ali S.'],
    ['Hardin', 'Hardin'],
    ['', '-'],
  ])('samarkanNama(%j) -> %s', (nama, hasil) => {
    expect(u.samarkanNama(nama)).toBe(hasil);
  });
});

describe('utils/pesanan - tanggal', () => {
  it('tanggalHariIni memakai zona waktu toko', () => {
    // 27 Nov 20:00 UTC = 28 Nov 03:00 WIB
    expect(u.tanggalHariIni(new Date('2026-11-27T20:00:00Z'), 'Asia/Jakarta')).toBe('2026-11-28');
  });

  it('tanggalHariIni tanpa argumen mengembalikan format YYYY-MM-DD', () => {
    expect(u.tanggalHariIni()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it.each([['2026-11-27', true], ['2024-02-29', true], ['2026-02-30', false], ['27-11-2026', false], [undefined, false]])(
    'tanggalValid(%j) -> %s',
    (teks, hasil) => {
      expect(u.tanggalValid(teks)).toBe(hasil);
    }
  );
});
