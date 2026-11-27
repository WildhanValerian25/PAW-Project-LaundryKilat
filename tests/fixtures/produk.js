// Data contoh layanan laundry yang dipakai selama pengujian
// (menggantikan data dari tabel "produk" di PostgreSQL).
export const daftarProduk = [
  {
    id: 1,
    nama: 'Cuci Kering Setrika',
    kategori: 'Kiloan',
    deskripsi: 'Cuci, kering, dan setrika rapi',
    harga: '8000',
    satuan: 'kg',
    estimasi: '2 hari',
  },
  {
    id: 2,
    nama: 'Cuci Sepatu',
    kategori: 'Satuan',
    deskripsi: 'Cuci sepatu sneakers',
    harga: '25000',
    satuan: 'pasang',
    estimasi: '3 hari',
  },
];

export const produkBaru = {
  nama: 'Bed Cover',
  kategori: 'Satuan',
  deskripsi: 'Cuci bed cover ukuran besar',
  harga: 35000,
  satuan: 'buah',
  estimasi: '3 hari',
};
