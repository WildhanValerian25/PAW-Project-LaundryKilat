// Fungsi bantuan untuk fitur pesanan (F-02, F-03, F-05, F-07).
// Semua fungsi di sini "murni" (tanpa database), sehingga mudah di-unit test.
const crypto = require('crypto');
const config = require('../config');

// Urutan status sesuai US-02.
const STATUS_PESANAN = ['Antre', 'Dicuci', 'Dijemur', 'Siap Diambil', 'Selesai'];

// Status yang masih dikerjakan di outlet (dipakai untuk penanda "lama tidak diperbarui").
const STATUS_PROSES = ['Antre', 'Dicuci', 'Dijemur'];

// Huruf/angka yang mudah dibaca: tanpa 0/O, 1/I/L agar pelanggan tidak salah ketik.
const KARAKTER_KODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const PANJANG_KODE = 6;
const POLA_KODE = new RegExp(`^LK-[${KARAKTER_KODE}]{${PANJANG_KODE}}$`);

// Contoh hasil: "LK-7K2QXM". Kode acak (bukan nomor urut) supaya pelanggan
// tidak bisa menebak kode pesanan orang lain.
const buatKodePesanan = () => {
  let kode = '';
  for (let i = 0; i < PANJANG_KODE; i += 1) {
    kode += KARAKTER_KODE[crypto.randomInt(KARAKTER_KODE.length)];
  }
  return `LK-${kode}`;
};

// Terima " lk-7k2qxm " atau "7K2QXM", kembalikan "LK-7K2QXM". null jika formatnya salah.
const normalisasiKode = (input) => {
  if (typeof input !== 'string') return null;
  let kode = input.trim().toUpperCase().replace(/\s+/g, '');
  if (!kode.startsWith('LK-')) {
    // "LK7K2QXM" -> "LK-7K2QXM"; "7K2QXM" -> "LK-7K2QXM" (huruf L tidak dipakai di kode acak)
    kode = kode.startsWith('LK') && kode.length === PANJANG_KODE + 2 ? `LK-${kode.slice(2)}` : `LK-${kode}`;
  }
  return POLA_KODE.test(kode) ? kode : null;
};

const satuanKiloan = (satuan) => /^(kg|kilo|kilogram)$/i.test(String(satuan || '').trim());

// Berat kiloan dibulatkan ke 0,5 kg terdekat dan minimal 2 kg (sesuai info toko).
// Layanan satuan dihitung apa adanya.
const hitungJumlahDitagih = (jumlah, satuan) => {
  const angka = Number(jumlah);
  if (!satuanKiloan(satuan)) return angka;
  const { minimalKg, pembulatanKg } = config.pesanan;
  const dibulatkan = Math.round(angka / pembulatanKg) * pembulatanKg;
  return Math.max(minimalKg, dibulatkan);
};

const hitungTotal = (hargaSatuan, jumlahDitagih) => Math.round(Number(hargaSatuan) * Number(jumlahDitagih));

// "2 hari" -> 48, "6 jam" -> 6, "1,5 hari" -> 36, "2" -> 48 (angka saja dianggap hari).
// Teks yang tidak bisa dibaca -> estimasi default.
const estimasiKeJam = (teks) => {
  const cocok = String(teks || '').match(/(\d+(?:[.,]\d+)?)\s*(jam|hari)?/i);
  if (!cocok) return config.pesanan.estimasiDefaultJam;
  const angka = Number(cocok[1].replace(',', '.'));
  if (!(angka > 0)) return config.pesanan.estimasiDefaultJam;
  return (cocok[2] || 'hari').toLowerCase() === 'jam' ? angka : angka * 24;
};

const hitungEstimasiSelesai = (teksEstimasi, dari = new Date()) =>
  new Date(dari.getTime() + estimasiKeJam(teksEstimasi) * 60 * 60 * 1000);

// Penanda risiko PRD: status masih "proses" tetapi tidak diperbarui > 3 jam.
const perluDiperbarui = (pesanan, sekarang = new Date()) => {
  if (!STATUS_PROSES.includes(pesanan.status)) return false;
  const terakhir = new Date(pesanan.status_diubah_pada).getTime();
  return sekarang.getTime() - terakhir > config.pesanan.batasTanpaUpdateJam * 60 * 60 * 1000;
};

// "0812-3456-7890" / "+62 812 3456 7890" / "812345678" -> "628123456789". null jika tidak valid.
const normalisasiNomorWa = (nomor) => {
  let angka = String(nomor || '').replace(/\D/g, '');
  if (angka.startsWith('0')) angka = `62${angka.slice(1)}`;
  else if (angka.startsWith('8')) angka = `62${angka}`;
  return /^628\d{7,12}$/.test(angka) ? angka : null;
};

// "Ali Subianto" -> "Ali S." (data pribadi pelanggan tidak ditampilkan penuh di halaman publik).
const samarkanNama = (nama) => {
  const bagian = String(nama || '').trim().split(/\s+/).filter(Boolean);
  if (bagian.length === 0) return '-';
  if (bagian.length === 1) return bagian[0];
  return `${bagian[0]} ${bagian[1][0].toUpperCase()}.`;
};

// Tanggal "YYYY-MM-DD" menurut zona waktu toko.
const tanggalHariIni = (sekarang = new Date(), zonaWaktu = config.zonaWaktu) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: zonaWaktu, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(sekarang);

const tanggalValid = (teks) => {
  if (typeof teks !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(teks)) return false;
  const tanggal = new Date(`${teks}T00:00:00Z`);
  return !Number.isNaN(tanggal.getTime()) && tanggal.toISOString().startsWith(teks);
};

module.exports = {
  STATUS_PESANAN,
  STATUS_PROSES,
  buatKodePesanan,
  normalisasiKode,
  hitungJumlahDitagih,
  hitungTotal,
  estimasiKeJam,
  hitungEstimasiSelesai,
  perluDiperbarui,
  normalisasiNomorWa,
  samarkanNama,
  tanggalHariIni,
  tanggalValid,
};
