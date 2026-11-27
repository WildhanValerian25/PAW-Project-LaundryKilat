const pesananService = require('../services/pesanan.service');

const { PesananError } = pesananService;

// Error dari service sudah membawa status HTTP; error lain (misal database mati)
// dijawab 500 dengan pesan umum, detail teknis hanya di terminal.
const kirimError = (res, err) => {
  if (err instanceof PesananError) {
    return res.status(err.status).json({ success: false, error: { code: err.code, message: err.message } });
  }
  console.error(`[pesanan] ${err.message}`);
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server. Coba lagi nanti.' },
  });
};

// GET /api/pesanan/status/:kode (publik, F-02)
exports.cekStatus = async (req, res) => {
  try {
    res.json({ success: true, data: await pesananService.cekStatus(req.kodePesanan) });
  } catch (err) {
    kirimError(res, err);
  }
};

// GET /api/pesanan (dasbor, F-03)
exports.daftar = async (req, res) => {
  try {
    res.json({ success: true, data: await pesananService.daftarPesanan({ status: req.query.status }) });
  } catch (err) {
    kirimError(res, err);
  }
};

// POST /api/pesanan (dasbor, F-03)
exports.buat = async (req, res) => {
  try {
    res.status(201).json({ success: true, data: await pesananService.buatPesanan(req.pesananInput) });
  } catch (err) {
    kirimError(res, err);
  }
};

// PATCH /api/pesanan/:id/status (dasbor, F-03 + F-05)
exports.ubahStatus = async (req, res) => {
  try {
    res.json({ success: true, data: await pesananService.ubahStatus(req.pesananId, req.body.status) });
  } catch (err) {
    kirimError(res, err);
  }
};

// POST /api/pesanan/:id/notifikasi (dasbor, F-05)
exports.kirimNotifikasi = async (req, res) => {
  try {
    res.json({ success: true, data: await pesananService.kirimUlangNotifikasi(req.pesananId) });
  } catch (err) {
    kirimError(res, err);
  }
};

// GET /api/laporan/pendapatan?tanggal=YYYY-MM-DD (dasbor, F-07)
exports.laporanPendapatan = async (req, res) => {
  try {
    res.json({ success: true, data: await pesananService.laporanPendapatan(req.query.tanggal) });
  } catch (err) {
    kirimError(res, err);
  }
};
