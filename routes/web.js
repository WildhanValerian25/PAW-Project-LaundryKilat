const express = require('express');
const homeController = require('../controllers/homeController');
const pageController = require('../controllers/pageController');
const adminAuth = require('../middlewares/adminAuth');

const router = express.Router();

router.get('/', homeController.index);
router.get('/cek-status', pageController.cekStatus); // F-02 (pelanggan)
router.get('/dasbor', adminAuth, pageController.dasbor); // F-03, F-05, F-07 (pemilik)

module.exports = router;
