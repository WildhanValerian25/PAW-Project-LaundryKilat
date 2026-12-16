# Week 11 — Unit Testing, Integration Testing & Code Coverage

Project: **Laundry Kilat** (Express.js + EJS + PostgreSQL + Gemini AI Assistant)

## Tools

| Tool | Fungsi |
| --- | --- |
| Vitest | Test runner untuk unit & integration testing |
| Supertest | Mengirim HTTP request ke aplikasi Express tanpa menyalakan server |
| @vitest/coverage-v8 | Mengukur code coverage (Statements, Branches, Functions, Lines) |

```bash
npm install --save-dev vitest supertest @vitest/coverage-v8
```

## Perintah

```bash
npm test                  # semua test
npm run test:unit         # unit test saja
npm run test:integration  # integration test saja
npm run coverage          # semua test + laporan coverage (HTML di folder coverage/)
```

Pengujian **tidak membutuhkan PostgreSQL maupun API key Gemini**: `db.query` dan klien Gemini diganti dengan mock/stub, sehingga data aplikasi utama tidak tersentuh dan kuota Gemini tidak terpakai.

## Struktur Folder Testing

```
tests/
├── unit/
│   ├── controllers/   apiController, homeController, chat.controller
│   ├── services/      gemini.service
│   ├── models/        produkModel (db.query di-stub)
│   └── utils/         format, promptGuard, middleware validateChatInput, chatRateLimiter, logger
├── integration/
│   ├── produk.test.js CRUD /api/produk, halaman utama, 404, JSON rusak, payload terlalu besar
│   └── chat.test.js   alur fitur Chat AI POST /api/chat
├── fixtures/
│   ├── produk.js      data contoh layanan laundry
│   └── chat.js        respons palsu Gemini
└── setup/
    ├── test-setup.js  NODE_ENV=test, API key palsu, bungkam log terminal
    └── http-mocks.js  objek res palsu untuk unit test controller/middleware
vitest.config.js       konfigurasi Vitest + coverage
```

## Perubahan Kode agar Aplikasi Bisa Diuji

- `app.js` — `app` diekspor (`module.exports = app`) dan `app.listen()` hanya dijalankan jika file dijalankan langsung (`npm start`), sehingga Supertest bisa memakai `app`.
- `config/db.js` — cek koneksi `SELECT 1` dilewati saat `NODE_ENV=test`.
- `services/gemini.service.js` — ditambah `setClient()` untuk menyuntikkan klien Gemini palsu (mock) saat testing.

## Unit Testing

Target yang diuji secara terpisah (kondisi normal dan kondisi gagal):

- **utils/format** — `formatRupiah` (perhitungan/format harga) dan `formatWaktu`.
- **utils/promptGuard** — pembersihan pesan dan deteksi prompt injection.
- **middleware validateChatInput** — validasi input pengguna (wajib diisi, harus teks, tidak kosong, maksimal 500 karakter, prompt injection).
- **middleware chatRateLimiter** — batas request per IP, header `Retry-After`, reset setelah jendela waktu (fake timers).
- **middleware logger** — pencatatan method, URL, status, durasi.
- **models/produkModel** — query SQL & urutan parameter CRUD (dengan stub `db.query`).
- **services/gemini.service** — context dari database, pembungkusan pesan, penolakan di luar konteks, kebocoran instruksi, dan semua jenis error (timeout, API error, respons kosong/tidak valid, API key belum diisi).
- **controllers** — respons sukses dan pemetaan error ke status HTTP.
- **utils/pesanan** — kode pesanan, pembulatan berat & minimal 2 kg, perhitungan total, estimasi selesai, penanda status > 3 jam, normalisasi nomor WhatsApp, tanggal laporan.
- **middleware validatePesanan & adminAuth** — validasi data pesanan/status/tanggal dan login dasbor pemilik.
- **services/pesanan & notifikasi** — catat pesanan, cek status (data publik tanpa nomor WA), ubah status, notifikasi WhatsApp (Fonnte di-mock dengan `vi.stubGlobal('fetch')`), laporan pendapatan.

### Screenshot 1 — Unit Testing

Perintah: `npm run test:unit`

![Hasil Unit Testing](img/week11-unit-testing.png)

## Integration Testing

Komponen diuji bersama melalui HTTP request sungguhan (Supertest). Hanya database dan Gemini yang dipalsukan; route, middleware, controller, service, dan model memakai kode asli.

- **CRUD Data** — Request API → route → controller → model → database (stub) → response.
  `GET/POST/PUT/DELETE /api/produk`, database gagal (500), JSON rusak (400), body > 10kb (413), endpoint tidak ada (404).
- **Fitur Chat AI** — Request chat → rate limiter → validasi input → controller → service Gemini → response.
  Jawaban sukses, context layanan terkirim ke Gemini, pertanyaan di luar konteks, input tidak valid (Gemini tidak dipanggil), database gagal (503), timeout (504), kuota habis (429), rate limit (429).
- **Pesanan & Notifikasi** (`tests/integration/pesanan.test.js`) — Catat pesanan → cek status pelanggan → ubah status → "Siap Diambil" memicu notifikasi WhatsApp → "Selesai" → laporan pendapatan. Memakai database palsu di memori, termasuk uji login dasbor (401 tanpa password).

### Screenshot 2 — Integration Testing

Perintah: `npm run test:integration`

![Hasil Integration Testing](img/week11-integration-testing.png)

## Code Coverage

### Screenshot 3 — Code Coverage

Perintah: `npm run coverage`

![Hasil Code Coverage](img/week11-code-coverage.png)

Hasil: **277 test lulus** (238 unit, 39 integration), coverage Statements 99.17%, Branches 97.11%, Functions 98.03%, Lines 99.3%.

Bagian yang belum tercakup (sengaja):

- `app.js` — `app.listen()` hanya berjalan saat server dinyalakan dengan `npm start`, bukan saat testing.
- `config/db.js` — cek koneksi PostgreSQL saat server menyala, dilewati saat testing karena database di-mock.
