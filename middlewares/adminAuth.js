// Melindungi dasbor pemilik dengan HTTP Basic Auth (browser menampilkan
// kotak login bawaan). Username/password diambil dari .env (ADMIN_USER, ADMIN_PASSWORD).
// Jika ADMIN_PASSWORD kosong, dasbor dibiarkan terbuka (hanya untuk development lokal).
const crypto = require('crypto');
const config = require('../config');

// Bandingkan dengan waktu konstan agar password tidak bisa ditebak dari lama respons.
const sama = (a, b) => {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
};

const bacaKredensial = (header) => {
  const [skema, isi] = String(header || '').split(' ');
  if (skema !== 'Basic' || !isi) return null;
  const teks = Buffer.from(isi, 'base64').toString('utf8');
  const pemisah = teks.indexOf(':');
  if (pemisah < 0) return null;
  return { username: teks.slice(0, pemisah), password: teks.slice(pemisah + 1) };
};

const adminAuth = (req, res, next) => {
  const { username, password } = config.admin;
  if (!password) return next();

  const kredensial = bacaKredensial(req.headers.authorization);
  // Operator & (bukan &&) supaya kedua perbandingan selalu dijalankan.
  if (kredensial && (sama(kredensial.username, username) & sama(kredensial.password, password))) {
    return next();
  }

  res.set('WWW-Authenticate', 'Basic realm="Dasbor Laundry Kilat", charset="UTF-8"');
  if (req.originalUrl.startsWith('/api')) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Login pemilik diperlukan.' },
    });
  }
  return res.status(401).send('Login pemilik diperlukan untuk membuka dasbor.');
};

module.exports = adminAuth;
