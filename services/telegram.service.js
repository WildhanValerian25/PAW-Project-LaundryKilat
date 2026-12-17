// Week 14: komunikasi dengan Telegram Bot API (https://core.telegram.org/bots/api).
// Semua pemanggilan Telegram lewat file ini, sehingga notifikasi pesanan dan bot
// command memakai fungsi kirim yang sama (DRY). Token bot hanya dibaca dari .env
// dan tidak pernah ditulis ke log maupun respons.
const config = require('../config');

class TelegramError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const aktif = () => Boolean(config.telegram.botToken);

const isAdmin = (chatId) => config.telegram.adminChatIds.includes(String(chatId));

// Panggil satu method Bot API. Melempar TelegramError jika gagal.
const panggilApi = async (method, body, timeoutMs = config.telegram.timeoutMs) => {
  if (!aktif()) throw new TelegramError('TELEGRAM_BOT_TOKEN belum diatur', 0);

  let res;
  try {
    res = await fetch(`${config.telegram.apiUrl}/bot${config.telegram.botToken}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    // Pesan error fetch tidak memuat URL, jadi token tetap aman.
    throw new TelegramError(`Tidak dapat terhubung ke Telegram: ${err.message}`, 0);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok !== true) {
    throw new TelegramError(data.description || `HTTP ${res.status}`, res.status);
  }
  return data.result;
};

// Kirim teks biasa (tanpa parse_mode, supaya karakter dari data pengguna seperti
// _ * [ tidak merusak format atau disalahgunakan).
const kirimPesan = (chatId, teks) =>
  panggilApi('sendMessage', { chat_id: chatId, text: teks, disable_web_page_preview: true });

// Kirim ke semua admin. Tidak pernah melempar error: kegagalan Telegram tidak
// boleh membatalkan proses bisnis (misalnya pesanan yang sudah tersimpan).
const kirimKeAdmin = async (teks) => {
  if (!aktif() || config.telegram.adminChatIds.length === 0) {
    return { status: 'nonaktif', keterangan: 'TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID belum diatur' };
  }

  const hasil = await Promise.allSettled(config.telegram.adminChatIds.map((id) => kirimPesan(id, teks)));
  const gagal = hasil.filter((h) => h.status === 'rejected');
  gagal.forEach((h) => console.error(`[telegram] gagal kirim notifikasi admin: ${h.reason.message}`));

  if (gagal.length === 0) return { status: 'terkirim' };
  return {
    status: gagal.length === hasil.length ? 'gagal' : 'sebagian',
    keterangan: gagal[0].reason.message,
  };
};

// Long polling: Telegram menahan request sampai ada update atau timeout habis.
const ambilUpdate = (offset) => {
  const { pollingTimeoutDetik, timeoutMs } = config.telegram;
  return panggilApi(
    'getUpdates',
    { offset, timeout: pollingTimeoutDetik, allowed_updates: ['message'] },
    pollingTimeoutDetik * 1000 + timeoutMs
  );
};

module.exports = { TelegramError, aktif, isAdmin, panggilApi, kirimPesan, kirimKeAdmin, ambilUpdate };
