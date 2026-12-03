const ProdukModel = require('../models/produkModel');
const config = require('../config');

// GET / -> render halaman utama dengan data produk dari PostgreSQL
exports.index = async (req, res) => {
  try {
    const produkData = await ProdukModel.getAllProducts();
    
    res.render('index', {
      judul: 'Laundry Kilat - Integrasi Database & CRUD',
      namaApp: 'Laundry Kilat',
      tagline: 'Cucian Bersih dan Rapi',
      produk: produkData || []
    });
  } catch (err) {
    // Week 12: detail error hanya di terminal. Sebelumnya err.message disisipkan
    // mentah ke HTML, sehingga membocorkan info database (dan berisiko XSS).
    console.error('Gagal memuat halaman utama:', err);
    res.status(500).send(`
      <h2>Terjadi Kesalahan pada Server</h2>
      <p>Halaman belum bisa dimuat. Coba lagi beberapa saat lagi.</p>
      <hr>
      <p>Admin: cek terminal VS Code atau pastikan PostgreSQL sudah berjalan dan tabel sudah dibuat (npm run db:migrate).</p>
    `);
  }
};