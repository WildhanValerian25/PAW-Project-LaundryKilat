const express = require('express');
const router = express.Router();
const apiController = require('../controllers/apiController');
const { validateProduk, validateIdProduk, validateCari } = require('../middlewares/validateProduk');

// Route khusus untuk status API (opsional)
router.get('/status', (req, res) => {
    res.json({ status: "API Berjalan Normal" });
});

// Endpoint CRUD utama. Week 12: data divalidasi di server sebelum ke controller.
router.get('/produk', validateCari, apiController.produk);                           // READ ALL / CARI (?q=)
router.post('/produk', validateProduk, apiController.create);                        // CREATE
router.put('/produk/:id', validateIdProduk, validateProduk, apiController.update);    // UPDATE
router.delete('/produk/:id', validateIdProduk, apiController.delete);                // DELETE

module.exports = router;