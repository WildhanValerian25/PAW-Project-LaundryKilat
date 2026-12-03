const express = require('express');
const homeController = require('../controllers/homeController');
const pageController = require('../controllers/pageController');
const adminAuth = require('../middlewares/adminAuth');
const labController = require('../controllers/labController');

const router = express.Router();

router.get('/', homeController.index);
router.get('/cek-status', pageController.cekStatus); // F-02 (pelanggan)
router.get('/dasbor', adminAuth, pageController.dasbor); // F-03, F-05, F-07 (pemilik)

// Week 12: lab pengujian sanitasi & HTML escaping. Sengaja memuat output raw
// (<%- %>) untuk demonstrasi, jadi TIDAK didaftarkan di mode production.
if (process.env.NODE_ENV !== 'production') {
  router.get('/lab/keamanan', labController.keamanan);
}

module.exports = router;
