const express = require('express');
const pesananController = require('../controllers/pesanan.controller');
const adminAuth = require('../middlewares/adminAuth');
const { validateTanggal } = require('../middlewares/validatePesanan');

const router = express.Router();

// F-07 Laporan Pendapatan Harian (dasbor pemilik)
router.get('/pendapatan', adminAuth, validateTanggal, pesananController.laporanPendapatan);

module.exports = router;
