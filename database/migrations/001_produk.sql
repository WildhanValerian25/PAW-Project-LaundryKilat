-- Week 8: tabel layanan laundry (F-01, F-04).
-- IF NOT EXISTS: aman dijalankan ulang walaupun tabel sudah ada.
CREATE TABLE IF NOT EXISTS produk (
  id SERIAL PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  kategori VARCHAR(50),
  deskripsi TEXT,
  harga NUMERIC NOT NULL,
  satuan VARCHAR(20),
  estimasi VARCHAR(30)
);
