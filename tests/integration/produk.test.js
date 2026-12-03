import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import { daftarProduk, produkBaru } from '../fixtures/produk.js';

const require = createRequire(import.meta.url);
const app = require('../../app');
const db = require('../../config/db');

// Alur yang diuji: HTTP request -> route -> controller -> model -> database (di-stub).
// Hanya db.query yang dipalsukan, sehingga SQL dari model benar-benar dijalankan.
describe('Integration: CRUD /api/produk', () => {
  let query;

  beforeEach(() => {
    query = vi.spyOn(db, 'query');
  });

  it('GET /api/produk -> 200 dan daftar layanan', async () => {
    query.mockResolvedValue({ rows: daftarProduk });

    const res = await request(app).get('/api/produk');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body).toHaveLength(2);
    expect(res.body[0].nama).toBe('Cuci Kering Setrika');
    expect(query).toHaveBeenCalledWith('SELECT * FROM produk ORDER BY id ASC');
  });

  it('POST /api/produk -> 201 dan data baru tersimpan', async () => {
    query.mockResolvedValue({ rows: [{ id: 3, ...produkBaru }] });

    const res = await request(app).post('/api/produk').send(produkBaru);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 3, nama: 'Bed Cover' });
    const [sql, nilai] = query.mock.calls[0];
    expect(sql).toMatch(/INSERT INTO produk/);
    expect(nilai).toEqual(['Bed Cover', 'Satuan', 'Cuci bed cover ukuran besar', 35000, 'buah', '3 hari']);
  });

  it('PUT /api/produk/:id -> 200 dan id dari URL diteruskan ke query', async () => {
    query.mockResolvedValue({ rows: [{ id: 1, ...produkBaru, harga: 40000 }] });

    const res = await request(app).put('/api/produk/1').send({ ...produkBaru, harga: 40000 });

    expect(res.status).toBe(200);
    expect(res.body.harga).toBe(40000);
    expect(query.mock.calls[0][1][6]).toBe(1);
  });

  it('DELETE /api/produk/:id -> 200 dan pesan berhasil', async () => {
    query.mockResolvedValue({ rows: [daftarProduk[0]] });

    const res = await request(app).delete('/api/produk/1');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Berhasil dihapus' });
    expect(query).toHaveBeenCalledWith('DELETE FROM produk WHERE id = $1 RETURNING *', [1]);
  });

  it('GET /api/produk -> 500 jika database gagal', async () => {
    query.mockRejectedValue(new Error('connect ECONNREFUSED'));

    const res = await request(app).get('/api/produk');

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('ECONNREFUSED'); // Week 12: detail tidak bocor
  });

  it.each([
    ['harga sangat besar', { harga: 1e30 }, 'harga'],
    ['nama tidak diisi', { nama: undefined }, 'nama'],
    ['harga bukan angka', { harga: 'abc' }, 'harga'],
  ])('POST /api/produk %s -> 400 dan tidak sampai ke database (Week 12)', async (_, ubah, field) => {
    const res = await request(app).post('/api/produk').send({ ...produkBaru, ...ubah });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_ERROR', field });
    expect(query).not.toHaveBeenCalled();
  });

  it('POST /api/produk menyimpan data yang sudah disanitasi (Week 12)', async () => {
    query.mockImplementation(async (sql, nilai) => ({ rows: [{ id: 9, nama: nilai[0], kategori: nilai[1] }] }));

    const res = await request(app)
      .post('/api/produk')
      .send({ ...produkBaru, nama: '   Rizki Ramadan   ', kategori: '<b>tes</b>' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ nama: 'Rizki Ramadan', kategori: 'tes' });
    expect(query.mock.calls[0][1].slice(0, 2)).toEqual(['Rizki Ramadan', 'tes']);
  });

  it('PUT/DELETE dengan id tidak ada -> 404, id tidak valid -> 400', async () => {
    query.mockResolvedValue({ rows: [] });
    expect((await request(app).put('/api/produk/99').send(produkBaru)).status).toBe(404);
    expect((await request(app).delete('/api/produk/99')).status).toBe(404);
    expect((await request(app).delete('/api/produk/abc')).status).toBe(400);
  });

  it('POST /api/produk dengan JSON rusak -> 400 INVALID_JSON (tidak sampai ke database)', async () => {
    const res = await request(app)
      .post('/api/produk')
      .set('Content-Type', 'application/json')
      .send('{"nama": "Bed Cover",');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
    expect(query).not.toHaveBeenCalled();
  });
});

describe('Integration: halaman & endpoint umum', () => {
  it('GET / -> 200 dan merender halaman utama (EJS)', async () => {
    const query = vi.spyOn(db, 'query').mockResolvedValue({ rows: daftarProduk });

    const res = await request(app).get('/');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(res.text).toContain('Laundry Kilat');
    expect(res.text).toContain("'/api/produk'"); // halaman memuat data layanan lewat API
    expect(query).toHaveBeenCalledOnce();
  });

  it('GET / -> 500 jika database gagal', async () => {
    vi.spyOn(db, 'query').mockRejectedValue(new Error('database mati'));

    const res = await request(app).get('/');

    expect(res.status).toBe(500);
    expect(res.text).not.toContain('database mati'); // Week 12: detail tidak bocor
  });

  it('GET /api/status -> 200', async () => {
    const res = await request(app).get('/api/status');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'API Berjalan Normal' });
  });

  it('GET /api/tidak-ada -> 404 JSON', async () => {
    const res = await request(app).get('/api/tidak-ada');
    expect(res.status).toBe(404);
    expect(res.body.pesan).toBe('Endpoint tidak ditemukan');
  });

  it('GET /halaman-tidak-ada -> 404 teks', async () => {
    const res = await request(app).get('/halaman-tidak-ada');
    expect(res.status).toBe(404);
    expect(res.text).toBe('Halaman tidak ditemukan');
  });

  it('error tak terduga di middleware -> 500 INTERNAL_ERROR', async () => {
    // Charset tidak didukung membuat express.json() melempar error selain JSON rusak/terlalu besar
    const res = await request(app)
      .post('/api/produk')
      .set('Content-Type', 'application/json; charset=klingon')
      .send('{}');

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
  });

  it('body lebih dari 10kb -> 413 PAYLOAD_TOO_LARGE', async () => {
    const res = await request(app)
      .post('/api/produk')
      .send({ deskripsi: 'x'.repeat(11 * 1024) });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
