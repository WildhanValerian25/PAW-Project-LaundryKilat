const express = require('express');
const webRoutes = require('./web');
const apiRoutes = require('./api');
const chatRoutes = require('./chat.routes');
const pesananRoutes = require('./pesanan.routes');
const laporanRoutes = require('./laporan.routes');

const router = express.Router();

router.use('/api/chat', chatRoutes); // Week 9: AI Assistant (Gemini)
router.use('/api/pesanan', pesananRoutes); // F-02, F-03, F-05: pesanan & notifikasi
router.use('/api/laporan', laporanRoutes); // F-07: laporan pendapatan
router.use('/api', apiRoutes);
router.use('/', webRoutes);

module.exports = router;