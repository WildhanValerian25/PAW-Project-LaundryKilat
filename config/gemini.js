// Konfigurasi integrasi Google Gemini.
// API Key WAJIB diambil dari environment variable (file .env), tidak boleh
// ditulis langsung di kode dan tidak boleh dikirim ke frontend.
require('dotenv').config();

module.exports = {
  apiKey: process.env.GEMINI_API_KEY,

  // Model bisa diganti lewat .env tanpa mengubah kode.
  model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',

  // Suhu rendah supaya jawaban konsisten dan tidak "mengarang".
  temperature: 0.2,

  // Batas panjang jawaban (jangan di bawah 512 agar JSON tidak terpotong).
  maxOutputTokens: 512,

  // Batas waktu SATU percobaan ke Gemini (milidetik). 10000 = 10 detik.
  // Week 13: diturunkan dari 20 detik karena respons normal < 6 detik; sisa waktu
  // dipakai untuk satu kali retry, sehingga total tunggu tetap sekitar 21 detik.
  timeoutMs: 10000,

  // Week 13: retry otomatis untuk error sementara (timeout, 503, jaringan).
  maxRetries: 1,
  retryDelayMs: 1000,

  // Batas input pengguna (dipakai middleware validateChatInput).
  maxMessageLength: 500,

  // Batas request chat per IP (dipakai middleware chatRateLimiter).
  rateLimit: {
    windowMs: 60 * 1000, // 1 menit
    maxRequests: 10,
  },
};