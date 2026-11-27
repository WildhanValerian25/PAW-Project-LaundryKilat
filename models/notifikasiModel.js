const db = require('../config/db');

// Catat setiap notifikasi yang dikirim/disiapkan (F-05).
const createNotifikasi = async ({ pesanan_id, kanal, tujuan, pesan, status, keterangan }) => {
  const result = await db.query(
    `INSERT INTO notifikasi (pesanan_id, kanal, tujuan, pesan, status, keterangan)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [pesanan_id, kanal, tujuan, pesan, status, keterangan || null]
  );
  return result.rows[0];
};

const getNotifikasiByPesanan = async (pesananId) => {
  const result = await db.query(
    'SELECT * FROM notifikasi WHERE pesanan_id = $1 ORDER BY dibuat_pada DESC',
    [pesananId]
  );
  return result.rows;
};

module.exports = { createNotifikasi, getNotifikasiByPesanan };
