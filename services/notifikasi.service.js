// F-05 Notifikasi Status Cucian (US-04).
// Saat status menjadi "Siap Diambil", pelanggan diberi tahu lewat WhatsApp:
// - FONNTE_TOKEN diisi  -> pesan dikirim otomatis lewat WhatsApp gateway Fonnte.
// - FONNTE_TOKEN kosong -> dibuat link wa.me berisi pesan siap kirim untuk diklik pemilik.
// Selain itu, halaman Cek Status memeriksa status secara berkala (notifikasi in-app).
const config = require('../config');
const NotifikasiModel = require('../models/notifikasiModel');
const { formatRupiah } = require('../utils/format');

const buatPesanSiapDiambil = (pesanan) =>
  [
    `Halo ${pesanan.nama_pelanggan}, cucian kamu di ${config.appName} sudah SIAP DIAMBIL.`,
    '',
    `Kode pesanan: ${pesanan.kode}`,
    `Layanan: ${pesanan.nama_layanan}`,
    `Total: ${formatRupiah(pesanan.total)} (dibayar di outlet saat pengambilan)`,
    '',
    `Cek status: ${config.appUrl}/cek-status?kode=${pesanan.kode}`,
  ].join('\n');

const buatLinkWa = (nomor, pesan) => `https://wa.me/${nomor}?text=${encodeURIComponent(pesan)}`;

// Kirim lewat API Fonnte (https://fonnte.com). Melempar error jika gagal.
const kirimViaFonnte = async (tujuan, pesan) => {
  const { fonnteUrl, fonnteToken, timeoutMs } = config.notifikasi;
  const res = await fetch(fonnteUrl, {
    method: 'POST',
    headers: { Authorization: fonnteToken },
    body: new URLSearchParams({ target: tujuan, message: pesan }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status === false) {
    throw new Error(data.reason || `HTTP ${res.status}`);
  }
};

// Tidak pernah melempar error: kegagalan notifikasi tidak boleh membatalkan
// perubahan status yang sudah tersimpan di database.
const kirimNotifikasiSiapDiambil = async (pesanan) => {
  const tujuan = pesanan.no_whatsapp;
  const pesan = buatPesanSiapDiambil(pesanan);
  const link = buatLinkWa(tujuan, pesan);

  let status;
  let keterangan = null;
  if (config.notifikasi.fonnteToken) {
    try {
      await kirimViaFonnte(tujuan, pesan);
      status = 'terkirim';
    } catch (err) {
      status = 'gagal';
      keterangan = err.message;
      console.error(`[notifikasi] gagal kirim WA untuk ${pesanan.kode}: ${err.message}`);
    }
  } else {
    status = 'manual';
    keterangan = 'FONNTE_TOKEN belum diatur, kirim lewat link wa.me';
  }

  try {
    await NotifikasiModel.createNotifikasi({
      pesanan_id: pesanan.id,
      kanal: 'whatsapp',
      tujuan,
      pesan,
      status,
      keterangan,
    });
  } catch (err) {
    console.error(`[notifikasi] gagal mencatat riwayat untuk ${pesanan.kode}: ${err.message}`);
  }

  return { kanal: 'whatsapp', status, keterangan, link };
};

module.exports = { kirimNotifikasiSiapDiambil, buatPesanSiapDiambil, buatLinkWa };
