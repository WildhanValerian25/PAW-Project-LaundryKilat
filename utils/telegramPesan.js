// Week 14: format teks pesan Telegram untuk admin. Dipakai bersama oleh
// notifikasi otomatis (pesanan.service) dan bot command (bot/telegramBot.js).
const config = require('../config');
const { formatRupiah } = require('./format');

const formatTanggalJam = (tanggal) =>
  tanggal
    ? new Intl.DateTimeFormat('id-ID', {
        timeZone: config.zonaWaktu,
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(tanggal))
    : '-';

const formatJumlah = (p) => `${p.jumlah} ${p.satuan || ''}`.trim();

// Notifikasi otomatis saat pesanan baru berhasil dicatat (F-03).
const pesanPesananBaru = (p) =>
  [
    'PESANAN BARU',
    '',
    `Nomor Pesanan: ${p.kode}`,
    `Nama Pelanggan: ${p.nama_pelanggan}`,
    `No. WhatsApp: ${p.no_whatsapp}`,
    `Layanan: ${p.nama_layanan}`,
    `Jumlah: ${formatJumlah(p)}`,
    `Total: ${formatRupiah(p.total)}`,
    `Estimasi Selesai: ${formatTanggalJam(p.estimasi_selesai)}`,
    ...(p.catatan ? [`Catatan: ${p.catatan}`] : []),
    '',
    `Status: ${p.status || 'Antre'} (berhasil dicatat)`,
    `Dasbor: ${config.appUrl}/dasbor`,
  ].join('\n');

// Satu baris ringkas untuk daftar pesanan di command /pesanan.
const barisPesanan = (p) =>
  `${p.perlu_diperbarui ? '⚠️ ' : ''}${p.kode} | ${p.nama_pelanggan} | ${p.nama_layanan} ${formatJumlah(p)} | ` +
  `${formatRupiah(p.total)} | ${p.status}`;

module.exports = { pesanPesananBaru, barisPesanan, formatTanggalJam };
