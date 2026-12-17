// Logika bisnis pesanan: F-02 (cek status), F-03 (catat & ubah status),
// F-05 (picu notifikasi), F-07 (laporan pendapatan harian).
const config = require('../config');
const PesananModel = require('../models/pesananModel');
const ProdukModel = require('../models/produkModel');
const notifikasiService = require('./notifikasi.service');
const telegramService = require('./telegram.service');
const { pesanPesananBaru } = require('../utils/telegramPesan');
const {
  STATUS_PESANAN,
  buatKodePesanan,
  hitungJumlahDitagih,
  hitungTotal,
  hitungEstimasiSelesai,
  perluDiperbarui,
  samarkanNama,
  tanggalHariIni,
} = require('../utils/pesanan');

// Error dengan kode dan status HTTP, supaya controller tinggal meneruskan.
class PesananError extends Error {
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const MAKS_PERCOBAAN_KODE = 5;

const denganPenanda = (pesanan) => ({ ...pesanan, perlu_diperbarui: perluDiperbarui(pesanan) });

// Data yang boleh dilihat publik (halaman Cek Status): tanpa nomor WhatsApp
// dan nama lengkap pelanggan.
const tampilanPublik = (p) => ({
  kode: p.kode,
  nama_pelanggan: samarkanNama(p.nama_pelanggan),
  nama_layanan: p.nama_layanan,
  jumlah: p.jumlah,
  satuan: p.satuan,
  total: p.total,
  status: p.status,
  urutan_status: STATUS_PESANAN,
  estimasi_selesai: p.estimasi_selesai,
  dibuat_pada: p.dibuat_pada,
  status_diubah_pada: p.status_diubah_pada,
  selesai_pada: p.selesai_pada,
});

// Week 14: kirim notifikasi Telegram ke admin tanpa menunggu (tidak di-await),
// supaya respons ke pengguna tidak tertahan dan kegagalan Telegram tidak
// membatalkan proses bisnis yang sudah berhasil.
const beritahuAdmin = (buatTeks) => {
  try {
    telegramService.kirimKeAdmin(buatTeks()).catch((err) => {
      console.error(`[telegram] ${err.message}`);
    });
  } catch (err) {
    console.error(`[telegram] gagal menyusun notifikasi: ${err.message}`);
  }
};

// F-03: catat pesanan baru. Harga dan estimasi diambil dari data layanan.
const buatPesanan = async (input) => {
  const produk = await ProdukModel.getProductById(input.produk_id);
  if (!produk) {
    throw new PesananError('PRODUK_NOT_FOUND', 'Layanan yang dipilih tidak ditemukan.', 400);
  }

  const jumlah = hitungJumlahDitagih(input.jumlah, produk.satuan);
  const data = {
    nama_pelanggan: input.nama_pelanggan,
    no_whatsapp: input.no_whatsapp,
    produk_id: produk.id,
    nama_layanan: produk.nama,
    harga_satuan: Number(produk.harga),
    satuan: produk.satuan,
    jumlah,
    total: hitungTotal(produk.harga, jumlah),
    catatan: input.catatan,
    estimasi_selesai: input.estimasi_selesai || hitungEstimasiSelesai(produk.estimasi),
  };

  // Kode acak bisa (sangat jarang) bentrok dengan kode lama: coba lagi dengan kode baru.
  for (let percobaan = 0; percobaan < MAKS_PERCOBAAN_KODE; percobaan += 1) {
    let pesanan;
    try {
      pesanan = denganPenanda(await PesananModel.createPesanan({ ...data, kode: buatKodePesanan() }));
    } catch (err) {
      const kodeBentrok = err.code === '23505' && String(err.constraint || '').includes('kode');
      if (!kodeBentrok) throw err;
      continue;
    }
    // Week 14: notifikasi Telegram ke admin, HANYA setelah pesanan tersimpan.
    beritahuAdmin(() => pesanPesananBaru(pesanan));
    return pesanan;
  }
  throw new PesananError('KODE_GAGAL', 'Gagal membuat kode pesanan unik. Coba lagi.', 500);
};

// F-02: pelanggan mengecek status dengan kode pesanan.
const cekStatus = async (kode) => {
  const pesanan = await PesananModel.getPesananByKode(kode);
  if (!pesanan) {
    throw new PesananError(
      'PESANAN_NOT_FOUND',
      'Pesanan dengan kode tersebut tidak ditemukan. Periksa kembali kode pada nota kamu.',
      404
    );
  }
  return tampilanPublik(pesanan);
};

// F-03: daftar pesanan untuk dasbor, dengan penanda "lama tidak diperbarui".
const daftarPesanan = async (filter = {}) =>
  (await PesananModel.getAllPesanan(filter)).map(denganPenanda);

const ambilPesanan = async (id) => {
  const pesanan = await PesananModel.getPesananById(id);
  if (!pesanan) throw new PesananError('PESANAN_NOT_FOUND', 'Pesanan tidak ditemukan.', 404);
  return pesanan;
};

// F-03 + F-05: ubah status; kirim notifikasi saat berubah menjadi "Siap Diambil".
const ubahStatus = async (id, status) => {
  const lama = await ambilPesanan(id);
  if (lama.status === status) {
    return { pesanan: denganPenanda(lama), notifikasi: null };
  }

  const baru = await PesananModel.updateStatus(id, status);
  const notifikasi =
    status === 'Siap Diambil' ? await notifikasiService.kirimNotifikasiSiapDiambil(baru) : null;

  return { pesanan: denganPenanda(baru), notifikasi };
};

// Week 14: ubah status berdasarkan kode (dipakai command Telegram /status).
// Memakai ubahStatus yang sama dengan dasbor, termasuk notifikasi WhatsApp (DRY).
const ubahStatusByKode = async (kode, status) => {
  const pesanan = await PesananModel.getPesananByKode(kode);
  if (!pesanan) throw new PesananError('PESANAN_NOT_FOUND', 'Pesanan tidak ditemukan.', 404);
  return ubahStatus(pesanan.id, status);
};

// F-05: kirim ulang notifikasi (misalnya pelanggan belum datang mengambil).
const kirimUlangNotifikasi = async (id) => {
  const pesanan = await ambilPesanan(id);
  if (pesanan.status !== 'Siap Diambil') {
    throw new PesananError(
      'STATUS_TIDAK_SESUAI',
      'Notifikasi hanya bisa dikirim untuk pesanan berstatus "Siap Diambil".',
      409
    );
  }
  return notifikasiService.kirimNotifikasiSiapDiambil(pesanan);
};

// F-07: laporan pendapatan dari pesanan yang selesai pada tanggal tertentu.
const laporanPendapatan = async (tanggal) => {
  const hari = tanggal || tanggalHariIni();
  const zona = config.zonaWaktu;
  const [ringkasan, grafik, pesanan] = await Promise.all([
    PesananModel.getLaporanHarian(hari, zona),
    PesananModel.getPendapatanPerHari(hari, zona, 7),
    PesananModel.getPesananSelesaiPada(hari, zona),
  ]);
  return { tanggal: hari, zona_waktu: zona, ...ringkasan, grafik, pesanan };
};

module.exports = {
  PesananError,
  buatPesanan,
  cekStatus,
  daftarPesanan,
  ubahStatus,
  ubahStatusByKode,
  kirimUlangNotifikasi,
  laporanPendapatan,
};
