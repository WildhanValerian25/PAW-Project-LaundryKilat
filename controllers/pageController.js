const config = require('../config');
const { STATUS_PESANAN } = require('../utils/pesanan');

// GET /dasbor (F-03) - dasbor pemilik, dilindungi adminAuth.
exports.dasbor = (req, res) => {
  res.render('dasbor', {
    judul: `Dasbor Pemilik - ${config.appName}`,
    namaApp: config.appName,
    statusList: STATUS_PESANAN,
    zonaWaktu: config.zonaWaktu,
    aturan: config.pesanan,
  });
};
