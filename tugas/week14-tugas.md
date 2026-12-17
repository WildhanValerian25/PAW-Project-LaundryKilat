# Week 14 — Implementasi Integrasi Telegram pada Aplikasi Web

Project: **Laundry Kilat** (Express.js + EJS + PostgreSQL + Gemini AI + Telegram Bot)

## Ringkasan

| Kebutuhan tugas | Implementasi di Laundry Kilat |
|---|---|
| Notifikasi otomatis dari proses bisnis | Saat **pesanan baru berhasil dicatat** (dasbor `/dasbor` → `POST /api/pesanan`), admin menerima pesan "PESANAN BARU" di Telegram |
| Minimal satu command yang mengambil data aplikasi | `/layanan`, `/cek`, `/pesanan`, `/laporan`, `/status`, semuanya mengambil atau mengubah data PostgreSQL |
| Command administratif dibatasi | `/pesanan`, `/laporan`, `/status` hanya untuk chat ID yang ada di `TELEGRAM_CHAT_ID` |
| Long polling | `bot/telegramBot.js` memanggil `getUpdates` dengan `timeout=30`, berjalan di proses yang sama dengan server web |
| DRY | Bot memakai service yang sama dengan halaman web: `pesanan.service` (cek status, daftar, ubah status + notifikasi WA, laporan) dan `produkModel` |

### Struktur file

| File | Isi |
|---|---|
| [`services/telegram.service.js`](../services/telegram.service.js) | Satu-satunya pintu ke Telegram Bot API: `kirimPesan`, `kirimKeAdmin`, `ambilUpdate`, `isAdmin` |
| [`utils/telegramPesan.js`](../utils/telegramPesan.js) | Format teks notifikasi & baris daftar pesanan (dipakai notifikasi dan command) |
| [`services/pesanan.service.js`](../services/pesanan.service.js) | `buatPesanan` memicu notifikasi admin; `ubahStatusByKode` untuk command `/status` |
| [`bot/telegramBot.js`](../bot/telegramBot.js) | Router command, hak akses admin, dan loop long polling |
| [`app.js`](../app.js) | Menyalakan bot setelah server web berjalan |
| [`config/index.js`](../config/index.js) | Konfigurasi `telegram` dibaca dari `.env` |

```
Halaman Dasbor ──POST /api/pesanan──► pesanan.service.buatPesanan ──► PostgreSQL
                                              │ (setelah tersimpan, tanpa menunggu)
                                              ▼
                                   telegram.service.kirimKeAdmin ──► Telegram admin

Telegram admin ──/pesanan──► getUpdates (long polling) ──► telegramBot.tanganiPesan
                                                             ├─ cek admin (TELEGRAM_CHAT_ID)
                                                             ├─ pesanan.service / produkModel
                                                             └─ telegram.service.kirimPesan ──► balasan
```

---

## 1. Pembuatan Bot

1. Buka Telegram, cari **@BotFather**.
2. Kirim `/newbot`, isi nama bot (misalnya `Laundry Kilat Admin`) dan username (harus diakhiri `bot`).
3. BotFather memberikan **token bot**, lalu token disimpan di `.env` (lihat bagian Konfigurasi).
4. Buka bot yang baru dibuat dan kirim `/start`.
5. **Chat ID** didapat langsung dari balasan bot: `/start` menampilkan `Chat ID kamu: ...`. Chat ID ini dimasukkan ke `TELEGRAM_CHAT_ID`, lalu server di-restart.

![Pembuatan bot di BotFather](img/week14-botfather.png)
_Screenshot: percakapan dengan @BotFather setelah `/newbot` (token disensor)._

## 2. Konfigurasi

Kredensial disimpan di `.env` (sudah ada di `.gitignore`, tidak ikut ter-upload ke GitHub). Contoh nilainya tanpa data asli ada di [`.env.example`](../.env.example):

```env
TELEGRAM_BOT_TOKEN=<token dari BotFather>
TELEGRAM_CHAT_ID=<chat ID admin, boleh beberapa dipisah koma>
```

| Variabel | Keterangan |
|---|---|
| `TELEGRAM_BOT_TOKEN` | Token bot. Jika kosong, integrasi Telegram nonaktif dan aplikasi web tetap berjalan normal |
| `TELEGRAM_CHAT_ID` | Daftar admin: menerima notifikasi dan boleh memakai command admin |

Keamanan token:
- Token hanya dibaca di backend (`config/index.js`), tidak pernah dikirim ke frontend dan tidak ditulis ke log.
- Pesan error jaringan dibuat tanpa URL (URL Bot API memuat token), dan ini diuji di `telegram.service.test.js`.
- Saat `npm test`, token dikosongkan di `tests/setup/test-setup.js` sehingga test tidak pernah mengirim pesan sungguhan.

## 3. Notifikasi Pesanan Baru

**Proses bisnis:** pemilik mencatat pesanan di halaman **Dasbor** (`/dasbor` → tombol tambah pesanan).

Aturan pengiriman ([`pesanan.service.js`](../services/pesanan.service.js)):
- Notifikasi dikirim **hanya setelah** pesanan berhasil tersimpan di database. Jika penyimpanan gagal, tidak ada notifikasi.
- Pengiriman **tidak di-await**, jadi respons ke halaman web tidak menunggu Telegram.
- `kirimKeAdmin` tidak pernah melempar error. Kegagalan Telegram hanya dicatat di log, dan pesanan tetap berhasil.
- Pesan dikirim sebagai teks biasa (tanpa `parse_mode`), supaya karakter dari input pelanggan seperti `_ * [` tidak merusak format.

Contoh isi pesan:

```
PESANAN BARU

Nomor Pesanan: LK-7K2QXM
Nama Pelanggan: Ali Subianto
No. WhatsApp: 6281234567890
Layanan: Cuci Komplit
Jumlah: 3 kg
Total: Rp 24.000
Estimasi Selesai: 19 Des 2026, 13.45
Catatan: Pisahkan baju putih

Status: Antre (berhasil dicatat)
Dasbor: http://localhost:5173/dasbor
```

![Mencatat pesanan di dasbor](img/week14-pesanan-web.png)
_Screenshot: pesanan LK-RXRA28 dicatat di Dasbor, dan notifikasi Telegram langsung muncul di pojok kanan bawah._

![Notifikasi di Telegram](img/week14-notifikasi-telegram.png)
_Screenshot: notifikasi "PESANAN BARU" yang diterima admin di Telegram._

## 4. Bot Command

| Command | Akses | Data yang dipakai | Fungsi |
|---|---|---|---|
| `/start`, `/help` | semua | konfigurasi admin | Petunjuk penggunaan + chat ID pengirim |
| `/layanan` | semua | `produkModel.getAllProducts` | Daftar layanan dan harga dari database |
| `/cek <kode>` | semua | `pesananService.cekStatus` | Status pesanan. Nama pelanggan disamarkan, sama seperti halaman Cek Status |
| `/pesanan [status]` | **admin** | `pesananService.daftarPesanan` | Pesanan yang belum selesai (maks. 15), ⚠️ untuk status yang lama tidak diperbarui |
| `/laporan [YYYY-MM-DD]` | **admin** | `pesananService.laporanPendapatan` | Pendapatan harian + 7 hari terakhir, sama dengan laporan di dasbor |
| `/status <kode> <status>` | **admin** | `pesananService.ubahStatusByKode` → `ubahStatus` | Mengubah status. Jika menjadi "Siap Diambil", notifikasi WhatsApp ke pelanggan ikut berjalan karena memakai fungsi yang sama dengan dasbor |

Detail:
- Input divalidasi dengan helper yang sudah ada: `normalisasiKode` (`/cek lk-7k2qxm` diterima), `tanggalValid`, dan `STATUS_PESANAN` (status tidak peka huruf besar/kecil).
- Command admin dari chat ID lain dibalas "Maaf, perintah ini hanya untuk admin." dan dicatat di log, tanpa menyentuh database.
- Error dari service (misalnya pesanan tidak ditemukan) dibalas dengan pesan ramah. Error teknis lain disamarkan menjadi "Terjadi kesalahan saat memproses perintah."

![Command /pesanan](img/week14-command-pesanan.png)
_Screenshot: `/pesanan`, `/layanan`, dan `/laporan` menampilkan data dari database._

![Command /status](img/week14-command-status.png)
_Screenshot: `/status LK-RXRA28 Siap Diambil` mengubah status lewat fungsi yang sama dengan dasbor, sehingga link notifikasi WhatsApp pelanggan ikut dibuat._

![Command ditolak](img/week14-command-ditolak.png)
_Screenshot: command admin dari akun non-admin ditolak._

## 5. Long Polling

[`bot/telegramBot.js`](../bot/telegramBot.js):

1. `getUpdates` dipanggil dengan `offset` dan `timeout=30`. Telegram menahan request sampai ada pesan baru atau 30 detik berlalu, jadi tidak ada request beruntun yang boros.
2. Setiap update diteruskan ke `tanganiPesan`, yang memilih handler sesuai command.
3. Balasan dikirim lewat `telegram.service.kirimPesan`.
4. `offset` dinaikkan ke `update_id + 1` **sebelum** update diproses, sehingga update yang error tidak diproses berulang kali.
5. Jika polling gagal (jaringan, 401 token salah, **409 konflik** karena ada proses polling lain atau webhook dengan token yang sama), error dicatat lalu dicoba lagi setelah 5 detik. Server web tetap berjalan.
6. Hanya satu loop polling per proses (flag `berjalan`). Jangan menjalankan dua server dengan token yang sama.

Long polling dipilih karena aplikasi berjalan di `localhost`, sedangkan webhook butuh URL publik HTTPS.

## 6. Pengujian

### Pengujian otomatis

`npm test` menghasilkan **443 test lulus**, termasuk 3 file test untuk Week 14:

| File | Yang diuji |
|---|---|
| [`tests/unit/services/telegram.service.test.js`](../tests/unit/services/telegram.service.test.js) | URL & body `sendMessage`, tanpa `parse_mode`, error Telegram, token tidak bocor, kirim ke banyak admin, status `sebagian/gagal/nonaktif`, parameter long polling |
| [`tests/unit/services/pesanan.service.test.js`](../tests/unit/services/pesanan.service.test.js) | Notifikasi dikirim sekali setelah pesanan tersimpan, tidak dikirim jika penyimpanan gagal, dan **pesanan tetap berhasil walaupun Telegram gagal** |
| [`tests/unit/bot/telegramBot.test.js`](../tests/unit/bot/telegramBot.test.js) | Parsing command, hak akses admin, setiap command, error handling, putaran polling & offset, retry setelah 409/401 |

Coverage `bot/telegramBot.js`: 98% statements, `telegram.service.js`: 100%.

### Pengujian manual (aplikasi + Telegram sungguhan)

Pengujian dilakukan pada 17 Desember 2026 dengan bot **@LaundryKilatAdmin_bot**.

| No | Skenario | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| 1 | Aplikasi & bot berjalan | `npm run dev` | Log `[telegram] bot berjalan (long polling).` | ✅ Bot membalas `/start` dengan petunjuk dan `Chat ID kamu: 7262366355` |
| 2 | Notifikasi pesanan baru | Catat pesanan di `/dasbor` | Pesan "PESANAN BARU" masuk ke Telegram admin | ✅ LK-WRT8TR (Budi Santoso) dan LK-RXRA28 (Zaky Indomie, dicatat dari form dasbor) langsung masuk ke Telegram; respons web 66 ms |
| 3 | Command data umum | `/layanan` | Data sama dengan halaman web | ✅ Cuci Komplit Rp8.000/kg dan Cuci Sepatu Rp8.000, sesuai database |
| 4 | Command admin | `/pesanan`, `/laporan` | Daftar pesanan & laporan dari database | ✅ `/pesanan` menampilkan 2 pesanan berstatus Antre; `/laporan` menampilkan pendapatan 7 hari (Rp0 karena belum ada pesanan Selesai) |
| 5 | Ubah status dari bot | `/status <kode> Siap Diambil` | Status berubah di dasbor + info notifikasi WhatsApp | ✅ `/status LK-RXRA28 Siap Diambil` dibalas "Status LK-RXRA28 (Zaky Indomie) sekarang: Siap Diambil" beserta link wa.me berisi pesan siap kirim (FONNTE_TOKEN kosong, jadi notifikasi manual). Sebelumnya `/status LK-RXRA28` tanpa nama status dibalas contoh format (validasi argumen berjalan) |
| 6 | Hak akses | `/pesanan` dari akun Telegram lain (chat ID 6513926330) | "Maaf, perintah ini hanya untuk admin." | ✅ Ditolak; `/start` untuk akun itu tidak menampilkan perintah admin |
| 7 | Notifikasi gagal | Server kedua di port 5199 dengan token salah, catat pesanan LK-GMYU7V | Pesanan **tetap tersimpan**, kegagalan hanya dicatat di log | ✅ `POST /api/pesanan 201 - 100ms` lalu `[telegram] gagal kirim notifikasi admin: Unauthorized`; polling mencoba lagi tiap 5 detik (`token bot tidak valid (401)`) tanpa membuat server crash |
| 8 | Telegram nonaktif | Kosongkan `TELEGRAM_BOT_TOKEN` | Log `TELEGRAM_BOT_TOKEN kosong...`, web berjalan normal | ✅ `GET /` 200 |

![Chat ID dari /start](img/week14-start-chat-id.png)
_Screenshot: `/start` dari admin menampilkan chat ID yang dipakai di `TELEGRAM_CHAT_ID`._

Log terminal server uji (token salah):

```
[2026-12-17 14:10:59] POST /api/pesanan 201 - 100ms
[telegram] gagal kirim notifikasi admin: Unauthorized
[telegram] polling gagal: token bot tidak valid (401). Mencoba lagi...
```

![Pengujian notifikasi gagal](img/week14-notifikasi-gagal.png)
_Screenshot: dasbor di server uji (port 5199, token salah) tetap menyimpan pesanan LK-GMYU7V._

### Analisis & kendala

- **Kegagalan Telegram tidak boleh memengaruhi pesanan.** Karena itu notifikasi tidak di-await dan `kirimKeAdmin` tidak pernah melempar error. Konsekuensinya, admin tidak mendapat tanda di web jika notifikasi gagal. Kegagalan hanya tercatat di log server.
- **Konflik 409.** Menjalankan dua server (misalnya `npm run dev` di dua terminal) dengan token yang sama membuat Telegram menolak salah satu polling. Bot mencatatnya dan mencoba lagi, jadi pastikan hanya satu server yang aktif.
- **Bot berhenti jika server mati**, karena polling berjalan di proses yang sama dengan web. Untuk produksi, webhook atau proses bot terpisah bisa dipertimbangkan.
- **Hak akses berdasarkan chat ID.** Siapa pun bisa menemukan bot, tetapi command admin hanya dijalankan untuk chat ID di `.env`.
- **Data layanan kurang rapi ikut terbawa ke Telegram.** Cuci Sepatu masih tersimpan dengan `satuan: '1'` dan `estimasi: '2'`, sehingga bot menampilkan "Rp 8.000 per 1, estimasi 2" dan dasbor menampilkan "Jumlah 2 1". Ini bukan bug integrasi, tetapi data perlu dirapikan lewat halaman Layanan (satuan `pasang`, estimasi `2 hari`).
