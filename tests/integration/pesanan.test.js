import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import { daftarProduk } from '../fixtures/produk.js';
import { inputPesanan, buatDbPalsu } from '../fixtures/pesanan.js';

const require = createRequire(import.meta.url);
const app = require('../../app');
const db = require('../../config/db');
const config = require('../../config');

// Alur yang diuji: HTTP request -> route -> adminAuth -> validasi -> controller
// -> service -> model -> database palsu di memori (tests/fixtures/pesanan.js).
describe('Integration: alur pesanan (F-02, F-03, F-05)', () => {
  let dbPalsu;

  beforeEach(() => {
    dbPalsu = buatDbPalsu(daftarProduk);
    vi.spyOn(db, 'query').mockImplementation(dbPalsu.query);
  });

  const buatPesanan = (body = inputPesanan) => request(app).post('/api/pesanan').send(body);
  const ubahStatus = (id, status) => request(app).patch(`/api/pesanan/${id}/status`).send({ status });

  it('POST /api/pesanan -> 201, harga dari layanan, berat dibulatkan, kode dibuat', async () => {
    const res = await buatPesanan({ ...inputPesanan, jumlah: 3.2 });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      nama_layanan: 'Cuci Kering Setrika',
      no_whatsapp: '6281234567890',
      jumlah: 3,
      total: 24000,
      status: 'Antre',
      perlu_diperbarui: false,
    });
    expect(res.body.data.kode).toMatch(/^LK-[A-Z2-9]{6}$/);
    expect(dbPalsu.pesanan).toHaveLength(1);
  });

  it('POST /api/pesanan dengan input tidak valid -> 400 dan tidak menyentuh database', async () => {
    const res = await buatPesanan({ ...inputPesanan, no_whatsapp: '123' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NO_WA_INVALID');
    expect(db.query).not.toHaveBeenCalled();
  });

  it('POST /api/pesanan dengan layanan yang tidak ada -> 400 PRODUK_NOT_FOUND', async () => {
    const res = await buatPesanan({ ...inputPesanan, produk_id: 999 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PRODUK_NOT_FOUND');
  });

  it('alur lengkap: catat -> cek status -> Dicuci -> Siap Diambil (notifikasi) -> Selesai', async () => {
    const { body: dibuat } = await buatPesanan();
    const { id, kode } = dibuat.data;

    // Pelanggan cek status (kode boleh huruf kecil)
    let res = await request(app).get(`/api/pesanan/status/${kode.toLowerCase()}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ kode, status: 'Antre', nama_pelanggan: 'Ali S.' });
    expect(res.body.data).not.toHaveProperty('no_whatsapp');

    // Pemilik ubah status -> langsung terlihat di Cek Status (US-03)
    res = await ubahStatus(id, 'Dicuci');
    expect(res.status).toBe(200);
    expect(res.body.data.notifikasi).toBeNull();
    res = await request(app).get(`/api/pesanan/status/${kode}`);
    expect(res.body.data.status).toBe('Dicuci');

    // Siap Diambil -> notifikasi WhatsApp disiapkan & dicatat (US-04)
    res = await ubahStatus(id, 'Siap Diambil');
    expect(res.body.data.notifikasi).toMatchObject({ kanal: 'whatsapp', status: 'manual' });
    expect(res.body.data.notifikasi.link).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/);
    expect(dbPalsu.notifikasi).toHaveLength(1);

    // Kirim ulang notifikasi
    res = await request(app).post(`/api/pesanan/${id}/notifikasi`);
    expect(res.status).toBe(200);
    expect(dbPalsu.notifikasi).toHaveLength(2);

    // Selesai -> selesai_pada terisi (dasar laporan pendapatan)
    res = await ubahStatus(id, 'Selesai');
    expect(res.body.data.pesanan.status).toBe('Selesai');
    expect(res.body.data.pesanan.selesai_pada).not.toBeNull();

    // Kirim ulang setelah selesai ditolak
    res = await request(app).post(`/api/pesanan/${id}/notifikasi`);
    expect(res.status).toBe(409);
  });

  it('GET /api/pesanan/status/:kode -> 404 jika kode tidak terdaftar', async () => {
    const res = await request(app).get('/api/pesanan/status/LK-AAAAAA');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('PESANAN_NOT_FOUND');
  });

  it('GET /api/pesanan/status/:kode -> 400 jika format kode salah', async () => {
    const res = await request(app).get('/api/pesanan/status/abc');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('KODE_INVALID');
  });

  it('GET /api/pesanan -> daftar dengan filter status', async () => {
    const { body } = await buatPesanan();
    await buatPesanan();
    await ubahStatus(body.data.id, 'Dicuci');

    let res = await request(app).get('/api/pesanan');
    expect(res.body.data).toHaveLength(2);
    res = await request(app).get('/api/pesanan?status=Dicuci');
    expect(res.body.data).toHaveLength(1);
    res = await request(app).get('/api/pesanan?status=Hilang');
    expect(res.status).toBe(400);
  });

  it('PATCH status dengan status tidak valid -> 400, id tidak ada -> 404', async () => {
    expect((await ubahStatus(1, 'Hilang')).status).toBe(400);
    expect((await ubahStatus(999, 'Dicuci')).status).toBe(404);
  });

  it('database mati -> 500 INTERNAL_ERROR', async () => {
    db.query.mockRejectedValue(new Error('connect ECONNREFUSED'));
    const res = await request(app).get('/api/pesanan/status/LK-7K2QXM');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
  });
});

describe('Integration: laporan pendapatan (F-07)', () => {
  beforeEach(() => {
    const dbPalsu = buatDbPalsu(daftarProduk);
    vi.spyOn(db, 'query').mockImplementation(dbPalsu.query);
  });

  it('GET /api/laporan/pendapatan -> total dari pesanan yang Selesai', async () => {
    const { body: a } = await request(app).post('/api/pesanan').send({ ...inputPesanan, jumlah: 3 });
    await request(app).post('/api/pesanan').send({ ...inputPesanan, jumlah: 5 }); // belum selesai
    await request(app).patch(`/api/pesanan/${a.data.id}/status`).send({ status: 'Selesai' });

    const res = await request(app).get('/api/laporan/pendapatan?tanggal=2026-11-27');

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ tanggal: '2026-11-27', jumlah_pesanan: 1, total_pendapatan: 24000 });
    expect(res.body.data.pesanan).toHaveLength(1);
    expect(res.body.data.grafik).toBeInstanceOf(Array);
  });

  it('tanggal salah format -> 400 TANGGAL_INVALID', async () => {
    const res = await request(app).get('/api/laporan/pendapatan?tanggal=kemarin');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TANGGAL_INVALID');
  });
});

describe('Integration: halaman & login dasbor', () => {
  const asli = { ...config.admin };

  afterEach(() => Object.assign(config.admin, asli));

  it('GET /cek-status -> 200 halaman publik', async () => {
    const res = await request(app).get('/cek-status?kode=lk-7k2qxm');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Cek Status Cucian');
    expect(res.text).toContain('"LK-7K2QXM"');
  });

  it('GET /dasbor -> 200 jika ADMIN_PASSWORD kosong', async () => {
    const res = await request(app).get('/dasbor');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Dasbor Pemilik');
    expect(res.text).toContain('Laporan Pendapatan');
  });

  it('dengan ADMIN_PASSWORD: dasbor & API pemilik butuh login, cek status tetap publik', async () => {
    config.admin.password = 'rahasia';
    vi.spyOn(db, 'query').mockResolvedValue({ rows: [] });

    expect((await request(app).get('/dasbor')).status).toBe(401);
    expect((await request(app).get('/api/pesanan')).status).toBe(401);
    expect((await request(app).post('/api/pesanan').send(inputPesanan)).status).toBe(401);
    expect((await request(app).get('/api/laporan/pendapatan')).status).toBe(401);
    expect((await request(app).get('/dasbor').auth('admin', 'salah')).status).toBe(401);

    expect((await request(app).get('/dasbor').auth('admin', 'rahasia')).status).toBe(200);
    expect((await request(app).get('/api/pesanan').auth('admin', 'rahasia')).status).toBe(200);
    expect((await request(app).get('/api/pesanan/status/LK-AAAAAA')).status).toBe(404); // publik, tanpa login
  });
});
