// Week 12: halaman lab untuk pengujian sanitasi & HTML escaping.
// Hanya aktif saat development (NODE_ENV bukan "production").
// Input pengguna ditampilkan dengan dua cara di views/lab-keamanan.ejs:
//   <%= input %>  -> auto-escape (AMAN)
//   <%- input %>  -> raw HTML (RENTAN, hanya untuk demonstrasi)
// Output raw tetap dilindungi CSP, sehingga atribut onerror/onload tidak dijalankan.
const { sanitasiTeks } = require('../utils/sanitize');

const MAKS = 300;

exports.keamanan = (req, res) => {
  const mentah = typeof req.query.input === 'string' ? req.query.input.slice(0, MAKS) : '';
  res.render('lab-keamanan', {
    judul: 'Lab Keamanan - Laundry Kilat',
    input: mentah,
    hasilSanitasi: sanitasiTeks(mentah),
    contoh: ['<b>apa gitu</b>', '<img src=x onerror=alert(1)>', '   Rizki Ramadan   ', "<script>alert('XSS dari ' + document.cookie)</script>"],
  });
};
