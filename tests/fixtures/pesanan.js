// Data contoh pesanan untuk pengujian fitur F-02, F-03, F-05, F-07.
export const inputPesanan = {
  nama_pelanggan: 'Ali Subianto',
  no_whatsapp: '0812-3456-7890',
  produk_id: 1,
  jumlah: 3.2,
  catatan: 'Pisahkan baju putih',
};

export const contohPesanan = (ubah = {}) => ({
  id: 10,
  kode: 'LK-7K2QXM',
  nama_pelanggan: 'Ali Subianto',
  no_whatsapp: '6281234567890',
  produk_id: 1,
  nama_layanan: 'Cuci Kering Setrika',
  harga_satuan: 8000,
  satuan: 'kg',
  jumlah: 3,
  total: 24000,
  status: 'Antre',
  catatan: null,
  estimasi_selesai: new Date('2026-11-29T10:00:00Z'),
  dibuat_pada: new Date('2026-11-27T10:00:00Z'),
  status_diubah_pada: new Date(),
  selesai_pada: null,
  ...ubah,
});

// Database palsu di memori untuk integration test: menjawab query SQL dari
// model (produkModel, pesananModel, notifikasiModel) tanpa PostgreSQL.
export const buatDbPalsu = (produk) => {
  const pesanan = [];
  const notifikasi = [];
  let idBerikut = 1;

  const query = async (sql, params = []) => {
    if (/FROM produk WHERE id = \$1/.test(sql)) {
      return { rows: produk.filter((p) => String(p.id) === String(params[0])) };
    }
    if (/INSERT INTO pesanan/.test(sql)) {
      const [kode, nama_pelanggan, no_whatsapp, produk_id, nama_layanan, harga_satuan, satuan, jumlah, total, catatan, estimasi_selesai] = params;
      const sekarang = new Date();
      const baris = {
        id: idBerikut++, kode, nama_pelanggan, no_whatsapp, produk_id, nama_layanan,
        harga_satuan: String(harga_satuan), satuan, jumlah: String(jumlah), total: String(total),
        status: 'Antre', catatan, estimasi_selesai, dibuat_pada: sekarang, status_diubah_pada: sekarang, selesai_pada: null,
      };
      pesanan.push(baris);
      return { rows: [baris] };
    }
    if (/FROM pesanan WHERE kode = \$1/.test(sql)) {
      return { rows: pesanan.filter((p) => p.kode === params[0]) };
    }
    if (/FROM pesanan WHERE id = \$1/.test(sql)) {
      return { rows: pesanan.filter((p) => p.id === params[0]) };
    }
    if (/UPDATE pesanan/.test(sql)) {
      const baris = pesanan.find((p) => p.id === params[1]);
      if (!baris) return { rows: [] };
      baris.status = params[0];
      baris.status_diubah_pada = new Date();
      baris.selesai_pada = params[0] === 'Selesai' ? baris.selesai_pada || new Date() : null;
      return { rows: [baris] };
    }
    if (/INSERT INTO notifikasi/.test(sql)) {
      const [pesanan_id, kanal, tujuan, pesan, status, keterangan] = params;
      const baris = { id: notifikasi.length + 1, pesanan_id, kanal, tujuan, pesan, status, keterangan };
      notifikasi.push(baris);
      return { rows: [baris] };
    }
    if (/FROM pesanan .*ORDER BY \(status = 'Selesai'\)/s.test(sql)) {
      return { rows: params[0] ? pesanan.filter((p) => p.status === params[0]) : [...pesanan] };
    }
    if (/COUNT\(\*\)::int AS jumlah_pesanan/.test(sql)) {
      const selesai = pesanan.filter((p) => p.status === 'Selesai');
      const total = selesai.reduce((n, p) => n + Number(p.total), 0);
      return { rows: [{ jumlah_pesanan: selesai.length, total_pendapatan: String(total) }] };
    }
    if (/generate_series/.test(sql)) {
      return { rows: [{ tanggal: params[0], jumlah_pesanan: 0, total_pendapatan: '0' }] };
    }
    if (/WHERE status = 'Selesai' AND \(selesai_pada/.test(sql)) {
      return { rows: pesanan.filter((p) => p.status === 'Selesai') };
    }
    throw new Error(`Query tidak dikenali oleh database palsu: ${sql}`);
  };

  return { query, pesanan, notifikasi };
};
