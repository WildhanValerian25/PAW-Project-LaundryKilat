// Konfigurasi aplikasi. Port bisa diganti lewat environment variable PORT.
module.exports = {
  appName: 'Laundry Kilat',
  tagline: 'Cucian bersih, wangi, dan rapi tanpa repot',
  port: process.env.PORT || 5173,

  // Alamat aplikasi yang bisa dibuka pelanggan, dipakai di link notifikasi WhatsApp.
  appUrl: process.env.APP_URL || `http://localhost:${process.env.PORT || 5173}`,

  // Informasi toko yang dipakai AI Assistant sebagai sumber jawaban.
  // SESUAIKAN isinya dengan aturan laundry kalian. AI hanya akan menjawab
  // informasi toko berdasarkan daftar ini (dan data layanan di database).
  infoToko: [
    'Minimal order untuk layanan kiloan adalah 2 kg. Berat di bawah 2 kg tetap dihitung 2 kg.',
    'Berat cucian kiloan ditimbang di tempat, dan biaya dihitung dari hasil timbangan (dibulatkan ke 0,5 kg terdekat).',
    'Layanan satuan (misalnya sepatu atau bed cover) dihitung per item, tanpa minimal order.',
    'Pakaian berbahan sensitif (sutra, wol, kulit) sebaiknya memakai layanan satuan, bukan kiloan.',
  ],

  // Zona waktu toko, dipakai untuk laporan pendapatan harian dan tampilan jam.
  zonaWaktu: process.env.TZ_TOKO || 'Asia/Jakarta',

  // Aturan pesanan (F-02, F-03). Harus sama dengan aturan di infoToko di atas.
  pesanan: {
    minimalKg: 2, // berat kiloan di bawah ini tetap dihitung minimal
    pembulatanKg: 0.5, // berat kiloan dibulatkan ke kelipatan ini
    estimasiDefaultJam: 48, // dipakai jika estimasi layanan tidak bisa dibaca
    batasTanpaUpdateJam: 3, // dasbor menandai pesanan yang statusnya lama tidak diperbarui
  },

  // Notifikasi WhatsApp saat cucian "Siap Diambil" (F-05).
  // Jika FONNTE_TOKEN kosong, notifikasi tidak dikirim otomatis; dasbor
  // menampilkan link wa.me berisi pesan siap kirim untuk diklik pemilik.
  notifikasi: {
    fonnteToken: process.env.FONNTE_TOKEN || '',
    fonnteUrl: 'https://api.fonnte.com/send',
    timeoutMs: 10000,
  },

  // Login dasbor pemilik (HTTP Basic Auth). Kosongkan ADMIN_PASSWORD hanya
  // saat development lokal; dasbor menjadi terbuka tanpa password.
  admin: {
    username: process.env.ADMIN_USER || 'admin',
    password: process.env.ADMIN_PASSWORD || '',
  },
};