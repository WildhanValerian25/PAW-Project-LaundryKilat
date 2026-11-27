const db = require('../config/db');

// PostgreSQL mengembalikan NUMERIC sebagai string; ubah ke angka agar mudah dipakai.
const keAngka = (baris) =>
  baris && {
    ...baris,
    harga_satuan: Number(baris.harga_satuan),
    jumlah: Number(baris.jumlah),
    total: Number(baris.total),
  };

// CREATE (F-03: catat pesanan baru)
const createPesanan = async (data) => {
  const result = await db.query(
    `INSERT INTO pesanan
       (kode, nama_pelanggan, no_whatsapp, produk_id, nama_layanan, harga_satuan,
        satuan, jumlah, total, catatan, estimasi_selesai)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      data.kode,
      data.nama_pelanggan,
      data.no_whatsapp,
      data.produk_id,
      data.nama_layanan,
      data.harga_satuan,
      data.satuan,
      data.jumlah,
      data.total,
      data.catatan || null,
      data.estimasi_selesai,
    ]
  );
  return keAngka(result.rows[0]);
};

// READ BY KODE (F-02: cek status oleh pelanggan)
const getPesananByKode = async (kode) => {
  const result = await db.query('SELECT * FROM pesanan WHERE kode = $1', [kode]);
  return keAngka(result.rows[0]);
};

// READ BY ID
const getPesananById = async (id) => {
  const result = await db.query('SELECT * FROM pesanan WHERE id = $1', [id]);
  return keAngka(result.rows[0]);
};

// READ LIST (F-03: daftar pesanan di dasbor). Pesanan aktif tampil lebih dulu.
const getAllPesanan = async ({ status } = {}) => {
  const filter = status ? 'WHERE status = $1' : '';
  const result = await db.query(
    `SELECT * FROM pesanan ${filter}
     ORDER BY (status = 'Selesai') ASC, dibuat_pada DESC
     LIMIT 200`,
    status ? [status] : []
  );
  return result.rows.map(keAngka);
};

// UPDATE STATUS (F-03). selesai_pada diisi saat status "Selesai" (dasar laporan
// pendapatan F-07) dan dikosongkan lagi jika status dikembalikan.
const updateStatus = async (id, status) => {
  const result = await db.query(
    `UPDATE pesanan
     SET status = $1::varchar,
         status_diubah_pada = NOW(),
         selesai_pada = CASE WHEN $1::varchar = 'Selesai' THEN COALESCE(selesai_pada, NOW()) ELSE NULL END
     WHERE id = $2
     RETURNING *`,
    [status, id]
  );
  return keAngka(result.rows[0]);
};

// LAPORAN (F-07): total pendapatan pesanan "Selesai" pada satu tanggal (zona waktu toko).
const getLaporanHarian = async (tanggal, zonaWaktu) => {
  const result = await db.query(
    `SELECT COUNT(*)::int AS jumlah_pesanan, COALESCE(SUM(total), 0) AS total_pendapatan
     FROM pesanan
     WHERE status = 'Selesai' AND (selesai_pada AT TIME ZONE $2)::date = $1::date`,
    [tanggal, zonaWaktu]
  );
  const baris = result.rows[0];
  return { jumlah_pesanan: baris.jumlah_pesanan, total_pendapatan: Number(baris.total_pendapatan) };
};

// Pendapatan per hari selama N hari sampai tanggal tertentu (data grafik F-07).
const getPendapatanPerHari = async (tanggalAkhir, zonaWaktu, jumlahHari = 7) => {
  const result = await db.query(
    `SELECT to_char(hari, 'YYYY-MM-DD') AS tanggal,
            COUNT(p.id)::int AS jumlah_pesanan,
            COALESCE(SUM(p.total), 0) AS total_pendapatan
     FROM generate_series(($1::date - ($3::int - 1))::timestamp, $1::date::timestamp, INTERVAL '1 day') AS hari
     LEFT JOIN pesanan p
       ON p.status = 'Selesai' AND (p.selesai_pada AT TIME ZONE $2)::date = hari::date
     GROUP BY hari
     ORDER BY hari`,
    [tanggalAkhir, zonaWaktu, jumlahHari]
  );
  return result.rows.map((r) => ({ ...r, total_pendapatan: Number(r.total_pendapatan) }));
};

// Daftar pesanan yang selesai pada satu tanggal (rincian laporan F-07).
const getPesananSelesaiPada = async (tanggal, zonaWaktu) => {
  const result = await db.query(
    `SELECT * FROM pesanan
     WHERE status = 'Selesai' AND (selesai_pada AT TIME ZONE $2)::date = $1::date
     ORDER BY selesai_pada ASC`,
    [tanggal, zonaWaktu]
  );
  return result.rows.map(keAngka);
};

module.exports = {
  createPesanan,
  getPesananByKode,
  getPesananById,
  getAllPesanan,
  updateStatus,
  getLaporanHarian,
  getPendapatanPerHari,
  getPesananSelesaiPada,
};
