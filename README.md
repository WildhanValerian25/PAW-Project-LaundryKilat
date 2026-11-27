# PAW-Project-LaundryKilat

Aplikasi web **Laundry Kilat** untuk Praktikum Pemrograman Aplikasi Web (PAW). Project ini dikembangkan bertahap setiap minggu dengan Node.js, Express.js, EJS, Tailwind CSS (CDN), PostgreSQL, dan pola Model-View-Controller (MVC).

| Minggu | Fokus | Status |
|---|---|---|
| Week 7 | Express.js + MVC, endpoint API, middleware logger | ✅ Selesai |
| Week 8 | Integrasi database PostgreSQL dan CRUD layanan | ✅ Selesai |
| Week 9 | AI Assistant dengan Google Gemini | ✅ Selesai |
| Week 11 | Unit testing, integration testing, dan code coverage | ✅ Selesai |

## Daftar Isi

- [Teknologi](#teknologi)
- [Cara Menjalankan](#cara-menjalankan)
- [Daftar Endpoint](#daftar-endpoint)
- [Struktur Folder](#struktur-folder)
- [Week 7: Express.js, MVC, dan Logger](#week-7-expressjs-mvc-dan-logger)
- [Week 8: Database PostgreSQL dan CRUD](#week-8-database-postgresql-dan-crud)
- [Week 9: AI Assistant dengan Google Gemini](#week-9-ai-assistant-dengan-google-gemini)
- [Week 11: Unit Testing, Integration Testing, dan Code Coverage](#week-11-unit-testing-integration-testing-dan-code-coverage)

---

## Teknologi

| Bagian | Teknologi |
|---|---|
| Backend | Node.js 20+ dan Express.js |
| View engine | EJS |
| Styling | Tailwind CSS via CDN |
| Database | PostgreSQL (`pg`) |
| AI | Google Gemini API (`@google/genai`) |
| Testing | Vitest, Supertest, `@vitest/coverage-v8` |
| Arsitektur | MVC + service layer |

## Cara Menjalankan

1. **Install dependency**
   ```bash
   npm install
   ```

2. **Siapkan file `.env`.** Salin `.env.example` menjadi `.env`, lalu isi nilainya:
   ```
   DB_USER=postgres
   DB_PASSWORD=password_postgres_kamu
   DB_HOST=localhost
   DB_NAME=laundry_db
   DB_PORT=5432

   GEMINI_API_KEY=api_key_gemini_kamu
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
   API key Gemini bisa dibuat di https://aistudio.google.com/apikey. File `.env` **tidak di-commit** ke GitHub.

3. **Siapkan database.** Buat database `laundry_db` di PostgreSQL, lalu jalankan:
   ```sql
   CREATE TABLE produk (
     id SERIAL PRIMARY KEY,
     nama VARCHAR(100) NOT NULL,
     kategori VARCHAR(50),
     deskripsi TEXT,
     harga NUMERIC NOT NULL,
     satuan VARCHAR(20),
     estimasi VARCHAR(30)
   );
   ```

4. **Jalankan server**
   ```bash
   npm run dev      # atau: npm start
   ```

5. Buka **http://localhost:5173**

### Menjalankan test

```bash
npx vitest run tests/unit          # unit testing
npx vitest run tests/integration   # integration testing
npx vitest run --coverage          # semua test + laporan code coverage
```

Test tidak membutuhkan PostgreSQL maupun API key Gemini asli, karena database dan Gemini API diganti dengan mock.

## Daftar Endpoint

| Method | URL | Keterangan | Minggu |
|---|---|---|---|
| GET | `/` | Halaman frontend (EJS) | Week 7 |
| GET | `/api/status` | Status API | Week 7 |
| GET | `/api/produk` | Daftar semua layanan | Week 7, 8 |
| POST | `/api/produk` | Tambah layanan | Week 8 |
| PUT | `/api/produk/:id` | Ubah layanan | Week 8 |
| DELETE | `/api/produk/:id` | Hapus layanan | Week 8 |
| POST | `/api/chat` | Kirim pertanyaan ke AI Assistant | Week 9 |

## Struktur Folder

```
project/
├── config/
│   ├── index.js                  konfigurasi aplikasi (nama, port)
│   ├── db.js                     koneksi PostgreSQL                         (Week 8)
│   └── gemini.js                 konfigurasi Gemini dari .env               (Week 9)
├── controllers/
│   ├── homeController.js         render halaman utama
│   ├── apiController.js          CRUD layanan                               (Week 8)
│   └── chat.controller.js        request dan response chat AI               (Week 9)
├── middlewares/
│   ├── logger.js                 logger request HTTP                        (Week 7)
│   ├── validateChatInput.js      validasi input dan prompt injection        (Week 9)
│   └── chatRateLimiter.js        pembatas jumlah request chat               (Week 9)
├── models/
│   └── produkModel.js            query tabel produk                         (Week 8)
├── routes/
│   ├── index.js                  penggabung semua route
│   ├── web.js                    route halaman
│   ├── api.js                    route API dan CRUD
│   └── chat.routes.js            route AI Assistant                         (Week 9)
├── services/
│   └── gemini.service.js         komunikasi Gemini dan pemrosesan context   (Week 9)
├── utils/
│   ├── format.js                 format rupiah dan waktu
│   └── promptGuard.js            pembersih teks dan pola prompt injection   (Week 9)
├── views/                        template EJS (CRUD + widget chat)
├── tests/                        unit test, integration test, fixtures, setup (Week 11)
├── tugas/                        dokumentasi tugas, termasuk week11-tugas.md  (Week 11)
├── vitest.config.js              konfigurasi Vitest dan coverage             (Week 11)
├── .env.example                  contoh isi .env tanpa nilai rahasia
├── app.js                        entry point aplikasi
└── package.json
```

---

## Week 7: Express.js, MVC, dan Logger

Melanjutkan tampilan Laundry Kilat dari Week 6 ke dalam aplikasi Express.js dengan struktur MVC.

### Yang dikerjakan

- Halaman frontend dirender dengan EJS dan berjalan di localhost
- Data layanan laundry dikirim dari backend ke halaman EJS
- Endpoint `GET /api/status` dan `GET /api/produk` dalam format JSON
- Middleware logger mencatat waktu, method, endpoint, status, dan durasi setiap request:
  ```
  [2026-10-29 13:20:05] GET /api/produk 200 - 3ms
  ```

### Checklist Week 7

- [x] Halaman frontend berhasil ditampilkan melalui localhost
- [x] Endpoint `/api/status` mengirimkan JSON
- [x] Endpoint `/api/produk` mengirimkan data array JSON
- [x] Middleware logger mencatat request yang masuk
- [x] Repository GitHub dibuat sesuai ketentuan kelas
- [x] Anggota kelompok telah diundang ke repository bersama
- [x] Perubahan kode telah di-commit dan di-push ke GitHub

### Bukti pengerjaan Week 7

<details open>
<summary><b>Lihat screenshot</b></summary>
<br>
