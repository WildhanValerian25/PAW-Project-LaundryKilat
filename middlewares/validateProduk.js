// Week 12: validasi server-side untuk CRUD layanan (/api/produk).
// Frontend boleh punya atribut required/min/maxlength, tetapi itu bisa dilewati
// (misalnya lewat Postman/curl). Karena itu backend tetap memeriksa semua data,
// dan data yang tidak valid ditolak SEBELUM menyentuh database.
// Teks juga disanitasi (spasi berlebih & tag HTML dibuang) sebelum diperiksa panjangnya.
const { sanitasiTeks } = require('../utils/sanitize');

const LABEL = {
  nama: 'Nama layanan',
  kategori: 'Kategori',
  harga: 'Harga',
  satuan: 'Satuan',
  estimasi: 'Estimasi',
  deskripsi: 'Deskripsi',
};

// [panjang minimal, panjang maksimal] setelah dibersihkan
const BATAS_TEKS = {
  nama: [2, 100],
  kategori: [1, 50],
  satuan: [1, 20],
  estimasi: [1, 30],
};
const MAKS_DESKRIPSI = 500;
const HARGA_MAKS = 10000000; // Rp10.000.000

const tolak = (res, field, message, status = 400) =>
  res.status(status).json({ success: false, error: { code: 'VALIDATION_ERROR', field, message } });

// Pesan untuk teks yang kosong setelah disanitasi: hanya spasi -> "wajib diisi",
// hanya tag HTML (misal "<img src=x onerror=...>") -> ditolak dengan pesan khusus.
const pesanKosong = (field, asli) =>
  asli.trim() ? `${LABEL[field]} tidak boleh hanya berisi tag HTML.` : `${LABEL[field]} wajib diisi.`;

const kosong = (nilai) => nilai === undefined || nilai === null || nilai === '';

// Terima 8000 atau "8000". Tolak "abc", true, [], 1e30, dll.
const keAngka = (nilai) => {
  if (typeof nilai === 'number') return nilai;
  if (typeof nilai === 'string' && /^\s*\d+\s*$/.test(nilai)) return Number(nilai);
  return NaN;
};

// POST /api/produk dan PUT /api/produk/:id
const validateProduk = (req, res, next) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return tolak(res, 'body', 'Data layanan wajib dikirim dalam format JSON.');
  }

  const data = {};

  for (const field of ['nama', 'kategori', 'harga', 'satuan', 'estimasi']) {
    const nilai = body[field];
    if (kosong(nilai)) return tolak(res, field, `${LABEL[field]} wajib diisi.`);

    if (field === 'harga') {
      const harga = keAngka(nilai);
      if (!Number.isFinite(harga)) return tolak(res, field, 'Harga harus berupa angka.');
      if (!Number.isInteger(harga)) return tolak(res, field, 'Harga harus bilangan bulat (rupiah).');
      if (harga <= 0 || harga > HARGA_MAKS) {
        return tolak(res, field, 'Harga harus lebih dari 0 dan maksimal Rp10.000.000.');
      }
      data.harga = harga;
      continue;
    }

    if (typeof nilai !== 'string') return tolak(res, field, `${LABEL[field]} harus berupa teks.`);
    const bersih = sanitasiTeks(nilai);
    const [min, maks] = BATAS_TEKS[field];
    if (bersih.length === 0) return tolak(res, field, pesanKosong(field, nilai));
    if (bersih.length < min || bersih.length > maks) {
      return tolak(res, field, `${LABEL[field]} harus ${min}-${maks} karakter.`);
    }
    data[field] = bersih;
  }

  // Deskripsi opsional
  let deskripsi = body.deskripsi;
  if (kosong(deskripsi)) deskripsi = '';
  if (typeof deskripsi !== 'string') return tolak(res, 'deskripsi', 'Deskripsi harus berupa teks.');
  deskripsi = sanitasiTeks(deskripsi, { barisBaru: true });
  if (deskripsi.length > MAKS_DESKRIPSI) {
    return tolak(res, 'deskripsi', `Deskripsi maksimal ${MAKS_DESKRIPSI} karakter.`);
  }
  data.deskripsi = deskripsi || null;

  req.produkInput = data;
  next();
};

// PUT/DELETE /api/produk/:id
const validateIdProduk = (req, res, next) => {
  if (!/^[1-9]\d{0,9}$/.test(String(req.params.id))) {
    return tolak(res, 'id', 'ID layanan tidak valid.');
  }
  req.produkId = Number(req.params.id);
  next();
};

// GET /api/produk?q=kata (pencarian layanan)
const MAKS_KATA_KUNCI = 100;
const validateCari = (req, res, next) => {
  const { q } = req.query;
  if (q === undefined) return next();
  // ?q=a&q=b membuat q berupa array; hanya satu kata kunci teks yang diterima.
  if (typeof q !== 'string') return tolak(res, 'q', 'Kata kunci pencarian harus berupa teks.');
  const kata = sanitasiTeks(q);
  if (kata.length > MAKS_KATA_KUNCI) {
    return tolak(res, 'q', `Kata kunci maksimal ${MAKS_KATA_KUNCI} karakter.`);
  }
  req.kataKunci = kata;
  next();
};

module.exports = { validateProduk, validateIdProduk, validateCari, HARGA_MAKS };
