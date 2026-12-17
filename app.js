require('dotenv').config(); // muat .env paling awal (DB & GEMINI_API_KEY)

const express = require('express');
const path = require('path');
const config = require('./config');
const logger = require('./middlewares/logger');
const securityHeaders = require('./middlewares/securityHeaders');
const routes = require('./routes');

const app = express();

// View engine EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Week 12: jangan beri tahu penyerang framework yang dipakai (header X-Powered-By: Express)
app.disable('x-powered-by');

// Middleware (logger dipasang paling awal agar semua request tercatat)
app.use(logger);
app.use(securityHeaders); // Week 12: CSP + header keamanan
app.use(express.json({ limit: '10kb' })); // batasi ukuran body request

// Routes
app.use('/', routes);

// 404 untuk URL yang tidak terdaftar
app.use((req, res) => {
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({ status: 'error', pesan: 'Endpoint tidak ditemukan' });
  }
  res.status(404).send('Halaman tidak ditemukan');
});

// Error handler: body JSON rusak atau terlalu besar
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_JSON', message: 'Format JSON pada body request tidak valid.' },
    });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Ukuran request terlalu besar.' },
    });
  }
  console.error(err);
  res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server.' } });
});

// Server hanya dinyalakan jika file ini dijalankan langsung (npm start).
// Saat di-require oleh file test (Supertest), app cukup diekspor saja.
if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`${config.appName} berjalan di http://localhost:${config.port}`);
    // Week 14: bot Telegram (long polling) berjalan di proses yang sama dengan web,
    // dan baru dinyalakan setelah server berhasil listen (bukan saat port bentrok).
    require('./bot/telegramBot').mulaiPolling();
  });
}

module.exports = app;
