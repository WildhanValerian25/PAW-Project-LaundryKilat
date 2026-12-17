// Week 14: Telegram Bot "Laundry Kilat" dengan Long Polling.
//
// Alur: bot meminta update ke Telegram (getUpdates, ditahan maks. 30 detik),
// setiap pesan diteruskan ke handler sesuai command, lalu balasan dikirim
// lewat telegram.service. Semua data diambil dari service/model aplikasi yang
// sama dengan halaman web (DRY), bukan data statis.
const config = require('../config');
const telegram = require('../services/telegram.service');
const pesananService = require('../services/pesanan.service');
const ProdukModel = require('../models/produkModel');
const { formatRupiah } = require('../utils/format');
const { STATUS_PESANAN, normalisasiKode, tanggalValid } = require('../utils/pesanan');
const { barisPesanan, formatTanggalJam } = require('../utils/telegramPesan');

const MAKS_DAFTAR_PESANAN = 15;

// ---------- Handler command ----------
// Setiap handler menerima { args, chatId, admin } dan mengembalikan teks balasan.

const bantuan = ({ chatId, admin }) =>
  [
    `Halo! Ini bot ${config.appName}.`,
    '',
    'Perintah umum:',
    '/layanan - daftar layanan & harga',
    '/cek <kode> - cek status pesanan, contoh: /cek LK-7K2QXM',
    ...(admin
      ? [
          '',
          'Perintah admin:',
          '/pesanan [status] - pesanan yang sedang diproses',
          '/laporan [YYYY-MM-DD] - laporan pendapatan harian',
          `/status <kode> <status> - ubah status (${STATUS_PESANAN.join(', ')})`,
        ]
      : []),
    '',
    `Chat ID kamu: ${chatId}${admin ? ' (admin)' : ''}`,
  ].join('\n');

const layanan = async () => {
  const daftar = await ProdukModel.getAllProducts();
  if (!daftar.length) return 'Belum ada layanan yang terdaftar.';
  return [
    'DAFTAR LAYANAN',
    '',
    ...daftar.map(
      (p) => `- ${p.nama} (${p.kategori || '-'}): ${formatRupiah(Number(p.harga))} per ${p.satuan || '-'}, estimasi ${p.estimasi || '-'}`
    ),
  ].join('\n');
};

const cek = async ({ args }) => {
  const kode = normalisasiKode(args[0] || '');
  if (!kode) return 'Format: /cek <kode pesanan>\nContoh: /cek LK-7K2QXM';
  const p = await pesananService.cekStatus(kode); // data publik (nama disamarkan)
  return [
    `Pesanan ${p.kode}`,
    `Pelanggan: ${p.nama_pelanggan}`,
    `Layanan: ${p.nama_layanan} (${p.jumlah} ${p.satuan})`,
    `Total: ${formatRupiah(p.total)}`,
    `Status: ${p.status}`,
    `Estimasi selesai: ${formatTanggalJam(p.estimasi_selesai)}`,
  ].join('\n');
};

// Cocokkan teks status tanpa peduli huruf besar/kecil ("siap diambil" -> "Siap Diambil").
const cariStatus = (teks) => STATUS_PESANAN.find((s) => s.toLowerCase() === teks.trim().toLowerCase());

const pesanan = async ({ args }) => {
  const teksStatus = args.join(' ');
  const status = teksStatus ? cariStatus(teksStatus) : null;
  if (teksStatus && !status) return `Status tidak dikenal. Pilihan: ${STATUS_PESANAN.join(', ')}`;

  const semua = await pesananService.daftarPesanan(status ? { status } : {});
  const daftar = status ? semua : semua.filter((p) => p.status !== 'Selesai');
  if (!daftar.length) return status ? `Tidak ada pesanan berstatus "${status}".` : 'Tidak ada pesanan yang sedang diproses.';

  const judul = status ? `PESANAN "${status.toUpperCase()}"` : 'PESANAN DIPROSES';
  return [
    `${judul} (${daftar.length})`,
    '',
    ...daftar.slice(0, MAKS_DAFTAR_PESANAN).map(barisPesanan),
    ...(daftar.length > MAKS_DAFTAR_PESANAN ? [`... dan ${daftar.length - MAKS_DAFTAR_PESANAN} lainnya (lihat dasbor)`] : []),
    ...(daftar.some((p) => p.perlu_diperbarui) ? ['', '⚠️ = status lama tidak diperbarui'] : []),
  ].join('\n');
};

const laporan = async ({ args }) => {
  if (args[0] && !tanggalValid(args[0])) return 'Format tanggal: YYYY-MM-DD\nContoh: /laporan 2026-12-17';
  const l = await pesananService.laporanPendapatan(args[0]);
  return [
    `LAPORAN ${l.tanggal}`,
    '',
    `Pesanan selesai: ${l.jumlah_pesanan}`,
    `Total pendapatan: ${formatRupiah(l.total_pendapatan)}`,
    '',
    '7 hari terakhir:',
    ...l.grafik.map((g) => `${g.tanggal}: ${g.jumlah_pesanan} pesanan, ${formatRupiah(g.total_pendapatan)}`),
  ].join('\n');
};

const status = async ({ args }) => {
  const kode = normalisasiKode(args[0] || '');
  const statusBaru = cariStatus(args.slice(1).join(' '));
  if (!kode || !statusBaru) {
    return `Format: /status <kode> <status>\nContoh: /status LK-7K2QXM Siap Diambil\nStatus: ${STATUS_PESANAN.join(', ')}`;
  }

  const { pesanan: p, notifikasi } = await pesananService.ubahStatusByKode(kode, statusBaru);
  const baris = [`Status ${p.kode} (${p.nama_pelanggan}) sekarang: ${p.status}`];
  if (notifikasi) {
    const ket = {
      terkirim: 'terkirim otomatis ke pelanggan',
      manual: `kirim manual lewat link: ${notifikasi.link}`,
      gagal: `gagal (${notifikasi.keterangan}), kirim manual: ${notifikasi.link}`,
    }[notifikasi.status];
    baris.push(`Notifikasi WhatsApp: ${ket}`);
  }
  return baris.join('\n');
};

const COMMAND = {
  start: { handler: bantuan },
  help: { handler: bantuan },
  layanan: { handler: layanan },
  cek: { handler: cek },
  pesanan: { handler: pesanan, admin: true },
  laporan: { handler: laporan, admin: true },
  status: { handler: status, admin: true },
};

// ---------- Router ----------

// "/cek@LaundryKilatBot LK-123" -> { nama: 'cek', args: ['LK-123'] }
const uraiCommand = (teks) => {
  const cocok = /^\/([a-z_]+)(?:@\w+)?(?:\s+(.*))?$/is.exec((teks || '').trim());
  if (!cocok) return null;
  return { nama: cocok[1].toLowerCase(), args: (cocok[2] || '').split(/\s+/).filter(Boolean) };
};

// Menentukan balasan untuk satu pesan Telegram. Tidak pernah melempar error.
const tanganiPesan = async (message) => {
  const chatId = message.chat.id;
  const admin = telegram.isAdmin(chatId);
  const cmd = uraiCommand(message.text);

  if (!cmd) return 'Kirim /help untuk melihat daftar perintah.';
  const def = COMMAND[cmd.nama];
  if (!def) return `Perintah /${cmd.nama} tidak dikenal. Kirim /help untuk melihat daftar perintah.`;
  if (def.admin && !admin) {
    console.warn(`[telegram] akses ditolak: /${cmd.nama} dari chat ${chatId}`);
    return 'Maaf, perintah ini hanya untuk admin.';
  }

  try {
    return await def.handler({ args: cmd.args, chatId, admin });
  } catch (err) {
    // Error yang sudah punya pesan ramah (PesananError) diteruskan; error lain disamarkan.
    if (err instanceof pesananService.PesananError) return err.message;
    console.error(`[telegram] error /${cmd.nama}: ${err.message}`);
    return 'Terjadi kesalahan saat memproses perintah. Coba lagi nanti.';
  }
};

// ---------- Long polling ----------

let berjalan = false;

const tunggu = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const prosesUpdate = async (update) => {
  const message = update.message;
  if (!message || typeof message.text !== 'string') return;
  console.log(`[telegram] ${message.text.split(/\s/)[0]} dari chat ${message.chat.id}`);
  const balasan = await tanganiPesan(message);
  try {
    await telegram.kirimPesan(message.chat.id, balasan);
  } catch (err) {
    console.error(`[telegram] gagal membalas chat ${message.chat.id}: ${err.message}`);
  }
};

// Satu putaran polling. Mengembalikan offset berikutnya.
const pollSekali = async (offset) => {
  const updates = await telegram.ambilUpdate(offset);
  let berikutnya = offset;
  for (const update of updates) {
    // offset dinaikkan dulu supaya update yang error tidak diproses berulang-ulang
    berikutnya = update.update_id + 1;
    await prosesUpdate(update);
  }
  return berikutnya;
};

const mulaiPolling = async () => {
  if (!telegram.aktif()) {
    console.log('[telegram] TELEGRAM_BOT_TOKEN kosong, bot Telegram tidak dijalankan.');
    return;
  }
  // Hanya boleh ada satu proses polling untuk satu token.
  if (berjalan) return;
  berjalan = true;
  if (config.telegram.adminChatIds.length === 0) {
    console.warn('[telegram] TELEGRAM_CHAT_ID kosong: notifikasi admin & command admin tidak aktif.');
  }
  console.log('[telegram] bot berjalan (long polling).');

  let offset = 0;
  while (berjalan) {
    try {
      offset = await pollSekali(offset);
    } catch (err) {
      if (!berjalan) break;
      const pesan =
        err.status === 409
          ? 'konflik 409: ada proses polling/webhook lain dengan token yang sama'
          : err.status === 401
            ? 'token bot tidak valid (401)'
            : err.message;
      console.error(`[telegram] polling gagal: ${pesan}. Mencoba lagi...`);
      await tunggu(config.telegram.jedaGagalMs);
    }
  }
};

const hentikanPolling = () => {
  berjalan = false;
};

module.exports = { mulaiPolling, hentikanPolling, pollSekali, tanganiPesan, uraiCommand };
