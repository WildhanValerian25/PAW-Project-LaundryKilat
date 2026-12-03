const ProdukModel = require('../models/produkModel');

// Week 12: detail error database (nama kolom, tabel, pesan PostgreSQL) hanya
// dicatat di terminal. Pengguna cukup menerima pesan umum.
const errorServer = (res, aksi, err) => {
  console.error(`[produk] gagal ${aksi}: ${err.message}`);
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server. Coba lagi nanti.' },
  });
};

const tidakDitemukan = (res) =>
  res.status(404).json({
    success: false,
    error: { code: 'PRODUK_NOT_FOUND', message: 'Layanan tidak ditemukan.' },
  });

// GET /api/produk           -> semua layanan
// GET /api/produk?q=kiloan  -> pencarian (Week 12, query berparameter)
exports.produk = async (req, res) => {
  try {
    const data = req.kataKunci
      ? await ProdukModel.searchProducts(req.kataKunci)
      : await ProdukModel.getAllProducts();
    res.json(data); // Kirim langsung array datanya agar frontend bisa melakukan .forEach()
  } catch (err) {
    errorServer(res, 'memuat layanan', err);
  }
};

// POST /api/produk (Menambah data baru). Data sudah divalidasi validateProduk.
exports.create = async (req, res) => {
  try {
    const data = await ProdukModel.createProduct(req.produkInput);
    res.status(201).json(data);
  } catch (err) {
    errorServer(res, 'menambah layanan', err);
  }
};

// PUT /api/produk/:id (Mengubah data)
exports.update = async (req, res) => {
  try {
    const data = await ProdukModel.updateProduct(req.produkId, req.produkInput);
    if (!data) return tidakDitemukan(res);
    res.json(data);
  } catch (err) {
    errorServer(res, 'mengubah layanan', err);
  }
};

// DELETE /api/produk/:id (Menghapus data)
exports.delete = async (req, res) => {
  try {
    const data = await ProdukModel.deleteProduct(req.produkId);
    if (!data) return tidakDitemukan(res);
    res.json({ message: 'Berhasil dihapus' });
  } catch (err) {
    errorServer(res, 'menghapus layanan', err);
  }
};
