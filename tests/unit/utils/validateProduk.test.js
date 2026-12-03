import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { buatRes } from '../../setup/http-mocks.js';

const require = createRequire(import.meta.url);
const { validateProduk, validateIdProduk, validateCari } = require('../../../middlewares/validateProduk');

const valid = {
  nama: 'Cuci Kering Setrika',
  kategori: 'Kiloan',
  harga: 8000,
  satuan: 'kg',
  estimasi: '2 hari',
  deskripsi: 'Cuci, kering, setrika',
};

const jalankan = (body) => {
  const req = { body };
  const res = buatRes();
  const next = vi.fn();
  validateProduk(req, res, next);
  const error = res.json.mock.calls[0] && res.json.mock.calls[0][0].error;
  return { req, res, next, error };
};

describe('middlewares/validateProduk - Week 12 validasi server-side', () => {
  it('meloloskan data valid dan menyimpannya di req.produkInput', () => {
    const { req, next } = jalankan(valid);
    expect(next).toHaveBeenCalledOnce();
    expect(req.produkInput).toEqual(valid);
  });

  it('menerima harga berupa string angka dan deskripsi kosong menjadi null', () => {
    const { req } = jalankan({ ...valid, harga: '8000', deskripsi: '' });
    expect(req.produkInput.harga).toBe(8000);
    expect(req.produkInput.deskripsi).toBeNull();
  });

  it('deskripsi boleh tidak dikirim', () => {
    const { deskripsi, ...tanpaDeskripsi } = valid;
    expect(jalankan(tanpaDeskripsi).req.produkInput.deskripsi).toBeNull();
  });

  // Skenario 1: angka sangat besar
  it.each([[1e30], [10000001], [Number.MAX_SAFE_INTEGER], ['99999999999999999999']])(
    'menolak harga sangat besar: %s',
    (harga) => {
      const { next, res, error } = jalankan({ ...valid, harga });
      expect(next).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(400);
      expect(error).toMatchObject({ code: 'VALIDATION_ERROR', field: 'harga' });
    }
  );

  it.each([[0], [-5000]])('menolak harga nol atau negatif: %s', (harga) => {
    expect(jalankan({ ...valid, harga }).error.field).toBe('harga');
  });

  it('menolak harga desimal', () => {
    expect(jalankan({ ...valid, harga: 8000.5 }).error.message).toMatch(/bilangan bulat/);
  });

  // Skenario 2: satu field tidak diisi
  it.each(['nama', 'kategori', 'harga', 'satuan', 'estimasi'])('menolak jika field %s tidak diisi', (field) => {
    const body = { ...valid };
    delete body[field];
    const { error, next } = jalankan(body);
    expect(next).not.toHaveBeenCalled();
    expect(error.field).toBe(field);
    expect(error.message).toMatch(/wajib diisi/);
  });

  // Skenario 3: tipe data tidak sesuai
  it.each([
    ['harga', 'abc', /harus berupa angka/],
    ['harga', true, /harus berupa angka/],
    ['harga', [8000], /harus berupa angka/],
    ['nama', 12345, /harus berupa teks/],
    ['kategori', { a: 1 }, /harus berupa teks/],
    ['deskripsi', 99, /harus berupa teks/],
  ])('menolak %s bertipe salah (%j)', (field, nilai, pesan) => {
    const { error } = jalankan({ ...valid, [field]: nilai });
    expect(error.field).toBe(field);
    expect(error.message).toMatch(pesan);
  });

  // Skenario 4: input kosong
  it.each([[undefined], [null], [[]], ['teks biasa']])('menolak body kosong/tidak valid: %j', (body) => {
    expect(jalankan(body).error.field).toBe('body');
  });

  it('menolak body objek kosong (field pertama wajib diisi)', () => {
    expect(jalankan({}).error.field).toBe('nama');
  });

  it.each([['nama', '     '], ['satuan', '\n\t']])('menolak %s yang hanya berisi spasi', (field, nilai) => {
    expect(jalankan({ ...valid, [field]: nilai }).error.message).toMatch(/wajib diisi/);
  });

  it.each([
    ['nama', 'A'],
    ['nama', 'x'.repeat(101)],
    ['kategori', 'x'.repeat(51)],
    ['satuan', 'x'.repeat(21)],
    ['estimasi', 'x'.repeat(31)],
    ['deskripsi', 'x'.repeat(501)],
  ])('menolak %s dengan panjang di luar batas', (field, nilai) => {
    expect(jalankan({ ...valid, [field]: nilai }).error.field).toBe(field);
  });
});

describe('middlewares/validateProduk - sanitasi sebelum disimpan', () => {
  it('membuang spasi berlebih dan tag HTML', () => {
    const { req } = jalankan({
      ...valid,
      nama: '   Rizki Ramadan   ',
      kategori: '<b>tes</b>',
      deskripsi: '  Cuci   <i>bersih</i>  \n\n\n  wangi ',
    });
    expect(req.produkInput).toMatchObject({ nama: 'Rizki Ramadan', kategori: 'tes', deskripsi: 'Cuci bersih\n\nwangi' });
  });

  it('menolak nama yang hanya berisi tag HTML (payload XSS)', () => {
    const { error, next } = jalankan({ ...valid, nama: '<img src=x onerror=alert(1)>' });
    expect(next).not.toHaveBeenCalled();
    expect(error).toMatchObject({ field: 'nama', message: 'Nama layanan tidak boleh hanya berisi tag HTML.' });
  });

  it('panjang diperiksa setelah sanitasi', () => {
    // 1 huruf + tag -> setelah sanitasi hanya "A" (kurang dari 2 karakter)
    expect(jalankan({ ...valid, nama: '<b>A</b>' }).error.field).toBe('nama');
  });
});

describe('middlewares/validateProduk - validateIdProduk', () => {
  it('meloloskan id angka positif', () => {
    const req = { params: { id: '7' } };
    const next = vi.fn();
    validateIdProduk(req, buatRes(), next);
    expect(next).toHaveBeenCalledOnce();
    expect(req.produkId).toBe(7);
  });

  it.each(['0', '-1', 'abc', "1 OR 1=1", '1.5'])('menolak id %j', (id) => {
    const res = buatRes();
    const next = vi.fn();
    validateIdProduk({ params: { id } }, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });
});

describe('middlewares/validateProduk - validateCari (Week 12)', () => {
  const cari = (query) => {
    const req = { query };
    const res = buatRes();
    const next = vi.fn();
    validateCari(req, res, next);
    return { req, res, next };
  };

  it('tanpa ?q= diloloskan tanpa kata kunci', () => {
    const { req, next } = cari({});
    expect(next).toHaveBeenCalledOnce();
    expect(req.kataKunci).toBeUndefined();
  });

  it('kata kunci disanitasi, payload SQL injection tetap diteruskan sebagai teks biasa', () => {
    expect(cari({ q: '  kiloan  ' }).req.kataKunci).toBe('kiloan');
    expect(cari({ q: "' OR '1'='1" }).req.kataKunci).toBe("' OR '1'='1");
  });

  it('menolak q berupa array (?q=a&q=b)', () => {
    const { res, next } = cari({ q: ['a', 'b'] });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('menolak kata kunci lebih dari 100 karakter', () => {
    expect(cari({ q: 'x'.repeat(101) }).res.status).toHaveBeenCalledWith(400);
  });
});
