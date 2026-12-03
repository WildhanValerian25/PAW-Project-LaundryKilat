# Week 12 — Implementasi dan Pengujian Keamanan Aplikasi

Project: **Laundry Kilat** (Express.js + EJS + PostgreSQL + Gemini AI Assistant)

## Ringkasan

| No | Pengujian | Fitur yang diuji | Sebelum perbaikan | Sesudah perbaikan |
|---|---|---|---|---|
| 1 | Validasi input server-side | Form & API layanan `/api/produk` | ❌ **Rentan**: tidak ada validasi, error database bocor (500) | ✅ Aman: ditolak `400` dengan pesan jelas |
| 2 | Sanitasi input | Form layanan & pesanan | ❌ Spasi dan tag HTML disimpan apa adanya | ✅ Spasi & tag dibuang sebelum disimpan |
| 3 | HTML escaping | Halaman utama & `/lab/keamanan` | ❌ **Stored XSS**: data layanan dirender tanpa escape | ✅ Semua output di-escape + CSP |
| 4 | SQL injection | Pencarian layanan `/api/produk?q=` | ✅ Semua query sudah memakai parameter `$1` | ✅ Aman (pencarian baru juga berparameter) |
| 5 | XSS | Chat AI "Kilo" & daftar layanan | ⚠️ Chat aman, daftar layanan rentan | ✅ Aman + Content Security Policy |

Pengujian otomatis keamanan ada di [`tests/integration/security.test.js`](../tests/integration/security.test.js) (lima skenario di atas), ditambah unit test untuk sanitasi, validasi, dan header keamanan. Hasil: **379 test lulus**, coverage Statements 99.31%, Branches 97.39%, Functions 98.33%, Lines 99.41%.

## Cara Menjalankan Pengujian Manual

1. `npm run dev`, lalu buka http://localhost:5173
2. Untuk mengirim request yang **melewati validasi frontend**, buka DevTools (`F12`) → tab **Console**. Jika Chrome menolak paste, ketik `allow pasting` lalu Enter.
3. Halaman **`/lab/keamanan`** (hanya aktif saat development) menampilkan hasil sanitasi dan perbandingan `<%= %>` vs `<%- %>` untuk input apa pun.

---

## 1. Validasi Input Server-Side

**Lokasi kode:** [`middlewares/validateProduk.js`](../middlewares/validateProduk.js), dipasang di `routes/api.js` untuk `POST/PUT/DELETE /api/produk`.
Fitur pesanan (`/api/pesanan`) dan chat AI (`/api/chat`) sudah punya validasi sejak minggu sebelumnya.

### Skenario dan hasil

Dijalankan langsung ke API (melewati atribut `required`/`min` di form):

| Skenario | Input | Sebelum perbaikan | Sesudah perbaikan |
|---|---|---|---|
| Angka sangat besar | `harga: 1e30` | `500` `{"error":"numeric field overflow"}` | `400` "Harga harus lebih dari 0 dan maksimal Rp10.000.000." |
| Satu field tidak diisi | tanpa `nama` | `500` `{"error":"null value in column \"nama\" of relation \"produk\" violates not-null constraint"}` | `400` "Nama layanan wajib diisi." |
| Tipe data salah | `harga: "abc"` | `500` `{"error":"invalid input syntax for type numeric: \"abc\""}` | `400` "Harga harus berupa angka." |
| Input kosong | `{}` | `500` (pesan error database) | `400` "Nama layanan wajib diisi." |

Perintah di Console DevTools (contoh angka sangat besar):

```js
fetch('/api/produk', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ nama: 'Uji', kategori: 'Kiloan', harga: 999999999999, satuan: 'kg', estimasi: '2 hari' }),
}).then((r) => r.json()).then(console.log);
```

### Screenshot 1 — Validasi Input Server-Side

![Validasi server-side](img/week12-validasi.png)

### Analisis

- **Sebelum:** backend tidak memeriksa data sama sekali. Data tidak valid langsung dikirim ke PostgreSQL, sehingga yang menolak adalah database dengan error `500`. Pesan error asli (nama tabel `produk`, nama kolom, tipe data) dikirim ke pengguna. Informasi ini berguna bagi penyerang untuk memetakan struktur database.
- **Sesudah:** setiap field diperiksa di server (wajib diisi, tipe data, rentang harga, panjang teks) **sebelum** menyentuh database. Data tidak valid ditolak `400` dengan pesan yang jelas, dan **tidak ada data yang tersimpan**. Error tak terduga hanya dicatat di terminal; pengguna menerima pesan umum.
- Validasi tetap berjalan walaupun validasi frontend dilewati, karena dicek di backend.

---

## 2. Sanitasi Input

**Lokasi kode:** [`utils/sanitize.js`](../utils/sanitize.js), dipakai di validasi layanan (nama, kategori, satuan, estimasi, deskripsi) dan pesanan (nama pelanggan, catatan).

| Input | Sebelum perbaikan (tersimpan) | Sesudah perbaikan (tersimpan) |
|---|---|---|
| `"   Rizki Ramadan   "` | `"   Rizki Ramadan   "` | `"Rizki Ramadan"` |
| `<b>tes</b>` | `<b>tes</b>` | `tes` |
| `<scr<script>ipt>alert(1)</script>` | apa adanya | `alert(1)` |
| `<img src=x onerror=alert(1)>` (sebagai nama) | tersimpan | ditolak: "Nama layanan tidak boleh hanya berisi tag HTML." |
| `harga < 10rb` | `harga < 10rb` | `harga < 10rb` (tidak berubah, bukan tag) |

**Cara menguji:** buka `/lab/keamanan`, isi `   Rizki Ramadan   ` lalu klik **Uji**. Bagian "Sebelum sanitasi" dan "Sesudah sanitasi" menampilkan nilainya dalam tanda kutip supaya spasi terlihat. Bisa juga lewat form **Tambah Layanan Baru** di halaman utama.

### Screenshot 2 — Sanitasi Input

![Sanitasi input](img/week12-sanitasi.png)

### Analisis

- Spasi di awal/akhir dan spasi ganda dibuang, karakter kontrol tak terlihat dihapus, dan tag HTML dibuang karena field seperti nama layanan memang tidak butuh HTML.
- Penghapusan tag diulang sampai tidak ada perubahan, sehingga trik memecah tag (`<scr<script>ipt>`) tidak lolos.
- Makna input yang valid tidak berubah: `harga < 10rb`, `O'Brien & Sons` tetap sama.
- Sanitasi **bukan** satu-satunya pertahanan. Saat ditampilkan, data tetap di-escape (pengujian 3), karena sanitasi bisa saja terlewat pada field lain atau data lama.

---

## 3. HTML Escaping

**Payload:**

```
<b>apa gitu</b>
<img src=x onerror=alert(1)>
```

**Lokasi kode:** [`views/lab-keamanan.ejs`](../views/lab-keamanan.ejs) menampilkan input yang sama dengan dua cara:

| Output | Kode EJS | Hasil `<b>apa gitu</b>` | Hasil `<img src=x onerror=alert(1)>` |
|---|---|---|---|
| Auto-escape | `<%= input %>` | Tampil sebagai teks `<b>apa gitu</b>` | Tampil sebagai teks, gambar tidak dibuat |
| Raw HTML | `<%- input %>` | Tulisan menjadi **tebal** | Elemen gambar dibuat browser (ikon gambar rusak). `alert` **diblokir CSP**, terlihat sebagai error merah di Console |

**Cara menguji:** buka `/lab/keamanan`, klik contoh payload `<b>apa gitu</b>` lalu `<img src=x onerror=alert(1)>`. Buka Console DevTools untuk melihat pesan pemblokiran CSP.

### Screenshot 3 — HTML Escaping

![HTML escaping](img/week12-escaping.png)

### Analisis

- `<%= %>` mengubah `<` `>` `&` `"` `'` menjadi entity HTML (`&lt;` dst.), sehingga browser menampilkannya sebagai teks. Ini **default yang benar** untuk semua input pengguna.
- `<%- %>` mengirim HTML mentah. Browser memprosesnya sebagai elemen sungguhan; tanpa CSP, `onerror=alert(1)` akan dijalankan. Karena itu `<%- %>` hanya dipakai untuk konten yang dibuat sendiri (misalnya `include` partial), tidak pernah untuk input pengguna.
- **Kerentanan yang ditemukan di aplikasi:** halaman utama merender daftar layanan di browser dengan `innerHTML` dan template string tanpa escape (setara `<%- %>`):
  ```js
  // SEBELUM (rentan)
  `<h3>${p.nama}</h3>`
  `<button onclick="editProduct(${p.id}, '${escapeQuotes(p.nama)}', ...)">`
  ```
  Nama layanan `<img src=x onerror=alert(1)>` yang tersimpan di database akan dijalankan setiap kali halaman dibuka (**stored XSS**), dan `escapeQuotes` tidak cukup untuk atribut `onclick`.
  ```js
  // SESUDAH (aman)
  `<h3>${escapeHtml(p.nama)}</h3>`
  `<button data-aksi="edit" data-id="${Number(p.id)}">`   // + addEventListener
  ```

---

## 4. SQL Injection

**Payload:** `' OR '1'='1`

**Lokasi kode:** fitur pencarian baru di halaman utama → `GET /api/produk?q=` → [`models/produkModel.js`](../models/produkModel.js) `searchProducts()`.

```js
// Query berparameter: kata kunci dikirim TERPISAH dari perintah SQL
db.query(
  `SELECT * FROM produk
   WHERE nama ILIKE $1 OR kategori ILIKE $1 OR deskripsi ILIKE $1`,
  [`%${kata}%`]
);
```

| Pencarian | Hasil |
|---|---|
| `kiloan` | 1 layanan (Cuci Komplit) |
| `' OR '1'='1` | **0 hasil** — AMAN, tidak mengembalikan semua data |
| `%` | 0 hasil (wildcard di-escape, dicari sebagai karakter `%`) |

**Cara menguji:** di halaman utama, ketik `' OR '1'='1` di kotak **Cari layanan** lalu klik **Cari**. Muncul "0 hasil untuk ..." dan "Tidak ada layanan yang cocok."

### Screenshot 4 — SQL Injection

![SQL injection](img/week12-sql-injection.png)

### Analisis

- **Aman**, karena backend memakai **parameterized query**. PostgreSQL menerima perintah SQL dan nilainya secara terpisah, sehingga payload diperlakukan sebagai teks yang dicari (`%' OR '1'='1%`), bukan bagian logika query.
- Jika query disusun dengan menggabungkan string, payload akan mengubah logika menjadi selalu benar dan **semua data** dikembalikan:
  ```js
  // RENTAN — jangan dilakukan
  db.query(`SELECT * FROM produk WHERE nama ILIKE '%${kata}%'`);
  // menjadi: ... WHERE nama ILIKE '%' OR '1'='1%'
  ```
- Seluruh query di aplikasi (`produkModel`, `pesananModel`, `notifikasiModel`) sudah memakai `$1, $2, ...`.
- Lapisan tambahan: `id` di URL divalidasi sebagai angka sebelum query (`/api/produk/1 OR 1=1` → `400`), kode pesanan divalidasi formatnya, dan wildcard LIKE `%` `_` di-escape.

---

## 5. XSS (Cross-Site Scripting)

**Payload:**

```html
<script>alert('XSS dari ' + document.cookie)</script>
```

**Cara menguji:** buka chat **Tanya Kilo** di halaman utama, kirim payload di atas.

| Bagian | Hasil |
|---|---|
| Gelembung pesan pengguna | Payload tampil sebagai **teks biasa**, script tidak dijalankan |
| Jawaban AI | Pertanyaan ditolak sebagai di luar konteks; jawaban ditampilkan sebagai teks |
| Daftar layanan (halaman utama) | Sebelum: **rentan** stored XSS (lihat pengujian 3). Sesudah: di-escape |

### Screenshot 5 — XSS

![XSS chat AI](img/week12-xss.png)

### Analisis

- **Chat AI sudah aman sejak Week 9:** pesan pengguna dan jawaban AI dimasukkan dengan `textContent` (bukan `innerHTML`), sehingga browser tidak pernah memprosesnya sebagai HTML. Output AI juga diperlakukan sebagai data tidak tepercaya.
- **Daftar layanan rentan** sebelum perbaikan, dan sudah diperbaiki dengan `escapeHtml()` + event listener.
- **Perlindungan tambahan — Content Security Policy** ([`middlewares/securityHeaders.js`](../middlewares/securityHeaders.js)):
  ```
  script-src 'self' 'nonce-<acak per request>' https://cdn.tailwindcss.com
  ```
  Browser hanya menjalankan `<script>` yang membawa nonce milik request tersebut. Script sisipan dan atribut `onerror`/`onclick` tidak punya nonce, sehingga **diblokir**, walaupun suatu saat ada celah escaping yang terlewat. Semua `onclick` inline di halaman sudah diganti `addEventListener`.
- Header lain: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (cegah clickjacking), `Referrer-Policy`, dan `X-Powered-By` dimatikan.

---

## Analisis Hasil Pengujian

**Input yang berhasil ditolak atau diproses dengan aman**
- Data tidak valid ke `/api/produk`, `/api/pesanan`, `/api/chat` ditolak `400` sebelum menyentuh database atau Gemini.
- Payload SQL injection diperlakukan sebagai teks pencarian biasa.
- Payload XSS di chat ditampilkan sebagai teks.

**Kerentanan yang ditemukan dan sudah diperbaiki**

| Kerentanan | Penyebab | Perbaikan |
|---|---|---|
| Tidak ada validasi server-side di CRUD layanan | Controller langsung meneruskan `req.body` ke database | Middleware `validateProduk` |
| Kebocoran informasi database | `res.json({ error: err.message })` dan `${err.message}` di halaman error | Pesan umum ke pengguna, detail hanya di terminal |
| Stored XSS di daftar layanan | Template string + `innerHTML` tanpa escape, data disisipkan ke `onclick` | `escapeHtml()`, `data-id` + `addEventListener` |
| Belum ada perlindungan tambahan XSS | Tidak ada CSP | CSP dengan nonce + header keamanan |
| Layanan yang tidak ada dianggap sukses saat diubah/dihapus | Hasil query kosong tidak dicek | Membalas `404` |

**Yang masih bisa ditingkatkan**
- CRUD layanan di halaman utama belum memerlukan login (dasbor pesanan sudah memakai `ADMIN_PASSWORD`). Sebaiknya endpoint `POST/PUT/DELETE /api/produk` juga dilindungi login pemilik.
- `style-src` masih mengizinkan `'unsafe-inline'` karena Tailwind CDN menyisipkan `<style>` sendiri. Jika Tailwind di-build sebagai file CSS, ini bisa diperketat.

## Pengujian Otomatis

| File | Isi |
|---|---|
| `tests/integration/security.test.js` | 5 skenario keamanan lewat HTTP (validasi, sanitasi, escaping, SQL injection, XSS + CSP) |
| `tests/unit/utils/sanitize.test.js` | Spasi, tag HTML, tag dipecah, karakter kontrol, input valid tidak berubah |
| `tests/unit/utils/validateProduk.test.js` | Angka besar, field kosong, tipe salah, body kosong, pencarian |
| `tests/unit/utils/securityHeaders.test.js` | Nonce acak, isi CSP, header keamanan |

```bash
npx vitest run tests/integration/security.test.js
```
