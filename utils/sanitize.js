// Week 12: sanitasi input teks dari pengguna.
// Dipakai untuk field teks biasa (nama layanan, kategori, nama pelanggan, catatan, dll.)
// yang memang tidak membutuhkan HTML. Sanitasi BUKAN pengganti escaping:
// saat ditampilkan, data tetap di-escape (lihat views/*.ejs).

// Karakter kontrol tak terlihat (kecuali tab, baris baru, carriage return).
const KARAKTER_KONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

// Tag HTML (<b>, </b>, <img ...>, <script>) dan komentar (<!-- -->).
// "<" yang tidak diikuti huruf, misalnya "harga < 10rb", tidak dianggap tag.
const TAG_HTML = /<\/?[a-z!][^<>]*>/gi;

// Diulang sampai tidak ada perubahan, supaya tag yang sengaja dipecah
// seperti "<scr<script>ipt>" tidak lolos setelah satu kali penghapusan.
const hapusTagHtml = (teks) => {
  let hasil = teks;
  let sebelum;
  do {
    sebelum = hasil;
    hasil = hasil.replace(TAG_HTML, '');
  } while (hasil !== sebelum);
  return hasil;
};

// "   Rizki   Ramadan  "  -> "Rizki Ramadan"
// "<b>tes</b>"            -> "tes"
// barisBaru: true -> baris baru dipertahankan (untuk deskripsi/catatan)
const sanitasiTeks = (nilai, { barisBaru = false } = {}) => {
  let teks = String(nilai ?? '').normalize('NFC').replace(KARAKTER_KONTROL, '');
  teks = hapusTagHtml(teks);
  if (barisBaru) {
    teks = teks
      .split(/\r?\n/)
      .map((baris) => baris.replace(/[ \t]+/g, ' ').trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n');
  } else {
    teks = teks.replace(/\s+/g, ' ');
  }
  return teks.trim();
};

module.exports = { sanitasiTeks, hapusTagHtml };
