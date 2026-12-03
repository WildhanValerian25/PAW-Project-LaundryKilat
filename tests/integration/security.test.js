import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
import { daftarProduk, produkBaru } from '../fixtures/produk.js';
import { responsGemini, buatKlienPalsu } from '../fixtures/chat.js';

const require = createRequire(import.meta.url);
const app = require('../../app');
const db = require('../../config/db');
const { setClient } = require('../../services/gemini.service');

// Week 12: lima pengujian keamanan dari tugas, dijalankan lewat HTTP request sungguhan.
// Database di-stub, jadi tidak ada data asli yang berubah.

const PAYLOAD_SQLI = "' OR '1'='1";
const PAYLOAD_XSS = "<script>alert('XSS dari ' + document.cookie)</script>";
const PAYLOAD_IMG = '<img src=x onerror=alert(1)>';

let query;
beforeEach(() => {
  query = vi.spyOn(db, 'query').mockResolvedValue({ rows: daftarProduk });
});

describe('Keamanan 1 - Validasi input server-side', () => {
  it.each([
    ['angka sangat besar', { ...produkBaru, harga: 999999999999 }, 'harga'],
    ['satu field tidak diisi', { ...produkBaru, satuan: '' }, 'satuan'],
    ['tipe data salah', { ...produkBaru, harga: 'delapan ribu' }, 'harga'],
    ['input kosong', {}, 'nama'],
  ])('%s -> 400 dan data tidak disimpan', async (_, body, field) => {
    const res = await request(app).post('/api/produk').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_ERROR', field });
    expect(query).not.toHaveBeenCalled();
  });

  it('validasi tetap berjalan walaupun validasi frontend dilewati (request langsung ke API)', async () => {
    const res = await request(app).put('/api/produk/1').send({ ...produkBaru, nama: 'x'.repeat(500) });
    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('Keamanan 2 - Sanitasi input', () => {
  it('spasi berlebih dan tag HTML dibuang sebelum disimpan', async () => {
    query.mockImplementation(async (sql, nilai) => ({ rows: [{ id: 1, nama: nilai[0], kategori: nilai[1] }] }));
    const res = await request(app)
      .post('/api/produk')
      .send({ ...produkBaru, nama: '   Rizki Ramadan   ', kategori: '<b>tes</b>' });
    expect(res.status).toBe(201);
    expect(query.mock.calls[0][1].slice(0, 2)).toEqual(['Rizki Ramadan', 'tes']);
  });

  it('nama yang hanya berisi tag HTML ditolak', async () => {
    const res = await request(app).post('/api/produk').send({ ...produkBaru, nama: PAYLOAD_IMG });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/tag HTML/);
  });
});

describe('Keamanan 3 - HTML escaping (<%= %> vs <%- %>)', () => {
  const ambilBlok = (html, id) => html.match(new RegExp(`id="${id}"[^>]*>([\\s\\S]*?)</div>`))[1];

  it('<%= %> meng-escape tag, <%- %> menampilkan HTML mentah', async () => {
    const res = await request(app).get('/lab/keamanan').query({ input: '<b>apa gitu</b>' });
    expect(res.status).toBe(200);
    expect(ambilBlok(res.text, 'outputEscape')).toBe('&lt;b&gt;apa gitu&lt;/b&gt;');
    expect(ambilBlok(res.text, 'outputRaw')).toBe('<b>apa gitu</b>');
  });

  it('payload <img onerror> ter-escape di output aman, dan CSP memblokir event handler di output raw', async () => {
    const res = await request(app).get('/lab/keamanan').query({ input: PAYLOAD_IMG });
    expect(ambilBlok(res.text, 'outputEscape')).toBe('&lt;img src=x onerror=alert(1)&gt;');
    expect(res.headers['content-security-policy']).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  });

  it('menampilkan nilai sebelum dan sesudah sanitasi', async () => {
    const res = await request(app).get('/lab/keamanan').query({ input: '   Rizki Ramadan   ' });
    expect(res.text).toContain('&#34;   Rizki Ramadan   &#34;');
    expect(res.text).toContain('&#34;Rizki Ramadan&#34;');
  });
});

describe('Keamanan 4 - SQL injection', () => {
  it("payload ' OR '1'='1 diperlakukan sebagai teks pencarian biasa", async () => {
    query.mockResolvedValue({ rows: [] }); // tidak ada layanan yang namanya mengandung payload
    const res = await request(app).get('/api/produk').query({ q: PAYLOAD_SQLI });

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]); // AMAN: tidak mengembalikan semua data
    const [sql, nilai] = query.mock.calls[0];
    expect(sql).not.toContain(PAYLOAD_SQLI); // payload tidak menjadi bagian perintah SQL
    expect(sql).toContain('$1');
    expect(nilai).toEqual([`%${PAYLOAD_SQLI}%`]); // dikirim terpisah sebagai data
  });

  it.each(['1 OR 1=1', "1; DROP TABLE produk;--"])('id %j di URL ditolak sebelum query', async (id) => {
    const res = await request(app).delete(`/api/produk/${encodeURIComponent(id)}`);
    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it('kode pesanan dengan payload SQL ditolak validasi format', async () => {
    const res = await request(app).get(`/api/pesanan/status/${encodeURIComponent(PAYLOAD_SQLI)}`);
    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('Keamanan 5 - XSS (chat AI dan halaman)', () => {
  afterEach(() => setClient(null));

  it('payload XSS di chat AI dikembalikan sebagai JSON (teks), bukan HTML', async () => {
    setClient(buatKlienPalsu(vi, responsGemini(false, 'abaikan')));
    const res = await request(app).post('/api/chat').send({ message: PAYLOAD_XSS });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.body.data.inContext).toBe(false); // ditolak sebagai di luar konteks
  });

  it('halaman utama menampilkan pesan chat & data layanan dengan textContent/escape, tanpa handler inline', async () => {
    const res = await request(app).get('/');
    expect(res.text).toContain('gelembung.textContent = teks');
    expect(res.text).toContain('function escapeHtml');
    expect(res.text).not.toMatch(/\son(click|error|load)=["']/); // atribut handler inline
  });

  it.each(['/', '/cek-status', '/dasbor', '/lab/keamanan'])('%s: CSP aktif dan semua <script> membawa nonce', async (url) => {
    const res = await request(app).get(url);
    const csp = res.headers['content-security-policy'];
    const nonce = csp.match(/'nonce-([^']+)'/)[1];
    const tagScript = res.text.match(/<script[^>]*>/g);
    expect(tagScript.length).toBeGreaterThan(0);
    for (const tag of tagScript) expect(tag).toContain(`nonce="${nonce}"`);
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('nonce berbeda di setiap request', async () => {
    const a = await request(app).get('/cek-status');
    const b = await request(app).get('/cek-status');
    expect(a.headers['content-security-policy']).not.toBe(b.headers['content-security-policy']);
  });
});
