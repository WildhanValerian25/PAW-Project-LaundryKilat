// Week 12: header keamanan HTTP, termasuk Content Security Policy (CSP).
//
// CSP adalah lapisan pertahanan TAMBAHAN terhadap XSS. Walaupun suatu saat ada
// input berbahaya yang lolos ke halaman, browser hanya mau menjalankan:
// - <script> yang membawa nonce acak milik request ini (nonce="<%= cspNonce %>")
// - script dari domain sendiri dan CDN Tailwind
// Script sisipan seperti <script>alert(1)</script> atau atribut onerror="..."
// tidak punya nonce, sehingga DIBLOKIR browser.
const crypto = require('crypto');

const buatCsp = (nonce) =>
  [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' https://cdn.tailwindcss.com`,
    // Tailwind CDN menyisipkan <style> sendiri, dan beberapa elemen memakai atribut style.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');

const securityHeaders = (req, res, next) => {
  const nonce = crypto.randomBytes(16).toString('base64');
  res.locals.cspNonce = nonce; // otomatis tersedia di semua view EJS

  res.set({
    'Content-Security-Policy': buatCsp(nonce),
    'X-Content-Type-Options': 'nosniff', // jangan tebak tipe file (mis. JSON dijalankan sebagai HTML)
    'X-Frame-Options': 'DENY', // cegah halaman dimuat di <iframe> situs lain (clickjacking)
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  next();
};

module.exports = securityHeaders;
module.exports.buatCsp = buatCsp;
