const config = require('../config');
const { STATUS_PESANAN, normalisasiKode } = require('../utils/pesanan');

// GET /cek-status (F-02) - halaman publik untuk pelanggan.
// Data diambil lewat fetch ke /api/pesanan/status/:kode di browser.
exports.cekStatus = (req, res) => {
  res.render('cek-status', {
    judul: `Cek Status Cucian - ${config.appName}`,
    namaApp: config.appName,
    kodeAwal: normalisasiKode(req.query.kode) || '',
    statusList: STATUS_PESANAN,
    zonaWaktu: config.zonaWaktu,
  });
};

// GET /dasbor (F-03, F-05, F-07) - dasbor pemilik, dilindungi adminAuth.
exports.dasbor = (req, res) => {
  res.render('dasbor', {
    judul: `Dasbor Pemilik - ${config.appName}`,
    namaApp: config.appName,
    statusList: STATUS_PESANAN,
    zonaWaktu: config.zonaWaktu,
    aturan: config.pesanan,
  });
};
