const express = require('express');
const pesananController = require('../controllers/pesanan.controller');
const adminAuth = require('../middlewares/adminAuth');
const {
  validateBuatPesanan,
  validateIdPesanan,
  validateUbahStatus,
  validateFilterStatus,
  validateKode,
} = require('../middlewares/validatePesanan');

const router = express.Router();

// Publik (pelanggan) - F-02 Pelacak Status Cucian
router.get('/status/:kode', validateKode, pesananController.cekStatus);

// Dasbor pemilik - F-03 Dasbor Manajemen Pesanan & F-05 Notifikasi
router.get('/', adminAuth, validateFilterStatus, pesananController.daftar);
router.post('/', adminAuth, validateBuatPesanan, pesananController.buat);
router.patch('/:id/status', adminAuth, validateIdPesanan, validateUbahStatus, pesananController.ubahStatus);
router.post('/:id/notifikasi', adminAuth, validateIdPesanan, pesananController.kirimNotifikasi);

module.exports = router;
