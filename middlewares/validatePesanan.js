// Validasi input fitur pesanan. Request yang tidak valid ditolak di sini
// sebelum menyentuh database. Format error sama dengan endpoint chat.
const {
  STATUS_PESANAN,
  normalisasiKode,
  normalisasiNomorWa,
  tanggalValid,
} = require('../utils/pesanan');

const { sanitasiTeks } = require('../utils/sanitize');

const tolak = (res, status, code, message) =>
  res.status(status).json({ success: false, error: { code, message } });

// Week 12: teks disanitasi (spasi berlebih, karakter kontrol, dan tag HTML dibuang).
const teks = (nilai, opsi) => (typeof nilai === 'string' ? sanitasiTeks(nilai, opsi) : '');

// Terima 3, "3", atau "3,5".
const angka = (nilai) => {
  if (typeof nilai === 'number') return nilai;
  if (typeof nilai === 'string' && /^\s*\d+([.,]\d+)?\s*$/.test(nilai)) return Number(nilai.replace(',', '.'));
  return NaN;
};

const idValid = (nilai) => /^[1-9]\d{0,9}$/.test(String(nilai));

// POST /api/pesanan
const validateBuatPesanan = (req, res, next) => {
  const body = req.body || {};

  const nama = teks(body.nama_pelanggan);
  if (nama.length < 2 || nama.length > 100) {
    return tolak(res, 400, 'NAMA_INVALID', 'Nama pelanggan wajib diisi (2-100 karakter).');
  }

  const noWa = normalisasiNomorWa(body.no_whatsapp);
  if (!noWa) {
    return tolak(res, 400, 'NO_WA_INVALID', 'Nomor WhatsApp tidak valid. Contoh: 081234567890.');
  }

  if (!idValid(body.produk_id)) {
    return tolak(res, 400, 'PRODUK_INVALID', 'Layanan wajib dipilih.');
  }

  const jumlah = angka(body.jumlah);
  if (!(jumlah > 0) || jumlah > 1000) {
    return tolak(res, 400, 'JUMLAH_INVALID', 'Jumlah harus lebih dari 0 dan maksimal 1000.');
  }

  const catatan = teks(body.catatan, { barisBaru: true });
  if (catatan.length > 300) {
    return tolak(res, 400, 'CATATAN_INVALID', 'Catatan maksimal 300 karakter.');
  }

  let estimasi = null;
  if (body.estimasi_selesai) {
    estimasi = new Date(body.estimasi_selesai);
    if (Number.isNaN(estimasi.getTime())) {
      return tolak(res, 400, 'ESTIMASI_INVALID', 'Format estimasi selesai tidak valid.');
    }
  }

  req.pesananInput = {
    nama_pelanggan: nama,
    no_whatsapp: noWa,
    produk_id: Number(body.produk_id),
    jumlah,
    catatan: catatan || null,
    estimasi_selesai: estimasi,
  };
  next();
};

const validateIdPesanan = (req, res, next) => {
  if (!idValid(req.params.id)) {
    return tolak(res, 400, 'ID_INVALID', 'ID pesanan tidak valid.');
  }
  req.pesananId = Number(req.params.id);
  next();
};

// PATCH /api/pesanan/:id/status
const validateUbahStatus = (req, res, next) => {
  const { status } = req.body || {};
  if (!STATUS_PESANAN.includes(status)) {
    return tolak(res, 400, 'STATUS_INVALID', `Status harus salah satu dari: ${STATUS_PESANAN.join(', ')}.`);
  }
  next();
};

// GET /api/pesanan?status=...
const validateFilterStatus = (req, res, next) => {
  const { status } = req.query;
  if (status !== undefined && !STATUS_PESANAN.includes(status)) {
    return tolak(res, 400, 'STATUS_INVALID', `Status harus salah satu dari: ${STATUS_PESANAN.join(', ')}.`);
  }
  next();
};

// GET /api/pesanan/status/:kode
const validateKode = (req, res, next) => {
  const kode = normalisasiKode(req.params.kode);
  if (!kode) {
    return tolak(res, 400, 'KODE_INVALID', 'Format kode pesanan tidak valid. Contoh: LK-7K2QXM.');
  }
  req.kodePesanan = kode;
  next();
};

// GET /api/laporan/pendapatan?tanggal=YYYY-MM-DD
const validateTanggal = (req, res, next) => {
  const { tanggal } = req.query;
  if (tanggal !== undefined && !tanggalValid(tanggal)) {
    return tolak(res, 400, 'TANGGAL_INVALID', 'Format tanggal harus YYYY-MM-DD.');
  }
  next();
};

module.exports = {
  validateBuatPesanan,
  validateIdPesanan,
  validateUbahStatus,
  validateFilterStatus,
  validateKode,
  validateTanggal,
};
