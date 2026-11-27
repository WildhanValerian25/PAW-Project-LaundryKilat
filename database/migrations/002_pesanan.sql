-- Pesanan pelanggan (F-02 Pelacak Status, F-03 Dasbor Pesanan, F-07 Laporan Pendapatan).
-- Nama layanan dan harga disalin saat pesanan dibuat, supaya total pesanan lama
-- tidak ikut berubah ketika harga layanan diubah atau layanannya dihapus.
CREATE TABLE IF NOT EXISTS pesanan (
  id SERIAL PRIMARY KEY,
  kode VARCHAR(12) NOT NULL UNIQUE,
  nama_pelanggan VARCHAR(100) NOT NULL,
  no_whatsapp VARCHAR(20) NOT NULL,
  produk_id INTEGER REFERENCES produk(id) ON DELETE SET NULL,
  nama_layanan VARCHAR(100) NOT NULL,
  harga_satuan NUMERIC(12, 2) NOT NULL,
  satuan VARCHAR(20),
  jumlah NUMERIC(10, 2) NOT NULL CHECK (jumlah > 0),
  total NUMERIC(14, 2) NOT NULL CHECK (total >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'Antre'
    CHECK (status IN ('Antre', 'Dicuci', 'Dijemur', 'Siap Diambil', 'Selesai')),
  catatan TEXT,
  estimasi_selesai TIMESTAMPTZ NOT NULL,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status_diubah_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  selesai_pada TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_pesanan_status ON pesanan (status);
CREATE INDEX IF NOT EXISTS idx_pesanan_selesai_pada ON pesanan (selesai_pada);
