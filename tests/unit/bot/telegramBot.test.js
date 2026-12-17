import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'node:module';
import { daftarProduk } from '../../fixtures/produk.js';
import { contohPesanan } from '../../fixtures/pesanan.js';

const require = createRequire(import.meta.url);
const config = require('../../../config');
const telegram = require('../../../services/telegram.service');
const pesananService = require('../../../services/pesanan.service');
const ProdukModel = require('../../../models/produkModel');
const bot = require('../../../bot/telegramBot');

const ADMIN = 111;
const TAMU = 999;
const pesan = (text, chatId = ADMIN) => ({ chat: { id: chatId }, text });

describe('bot/telegramBot (Week 14)', () => {
  const asli = { ...config.telegram };

  beforeEach(() => {
    config.telegram.botToken = '123:abc';
    config.telegram.adminChatIds = [String(ADMIN)];
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    Object.assign(config.telegram, asli);
    vi.restoreAllMocks();
  });

  describe('uraiCommand', () => {
    it.each([
      ['/start', { nama: 'start', args: [] }],
      ['/cek LK-7K2QXM', { nama: 'cek', args: ['LK-7K2QXM'] }],
      ['/CEK@LaundryKilatBot  lk-7k2qxm ', { nama: 'cek', args: ['lk-7k2qxm'] }],
      ['/status LK-7K2QXM Siap Diambil', { nama: 'status', args: ['LK-7K2QXM', 'Siap', 'Diambil'] }],
    ])('%s', (teks, hasil) => expect(bot.uraiCommand(teks)).toEqual(hasil));

    it('bukan command -> null', () => {
      expect(bot.uraiCommand('halo')).toBeNull();
      expect(bot.uraiCommand(undefined)).toBeNull();
    });
  });

  describe('/start dan /help', () => {
    it('admin melihat perintah admin dan chat ID-nya', async () => {
      const teks = await bot.tanganiPesan(pesan('/start'));
      expect(teks).toContain('/pesanan');
      expect(teks).toContain('Chat ID kamu: 111 (admin)');
    });

    it('pengguna biasa tidak melihat perintah admin', async () => {
      const teks = await bot.tanganiPesan(pesan('/help', TAMU));
      expect(teks).not.toContain('/pesanan');
      expect(teks).toContain('Chat ID kamu: 999');
    });
  });

  it('pesan biasa dan command tidak dikenal dibalas petunjuk', async () => {
    expect(await bot.tanganiPesan(pesan('halo'))).toContain('/help');
    expect(await bot.tanganiPesan(pesan('/hapus'))).toContain('/hapus tidak dikenal');
  });

  it('/layanan mengambil data dari database', async () => {
    vi.spyOn(ProdukModel, 'getAllProducts').mockResolvedValue(daftarProduk);
    const teks = await bot.tanganiPesan(pesan('/layanan', TAMU));
    expect(teks).toMatch(/Cuci Kering Setrika \(Kiloan\): Rp\s?8\.000 per kg/);
    expect(teks).toContain('Cuci Sepatu');
  });

  it('/layanan saat tabel kosong', async () => {
    vi.spyOn(ProdukModel, 'getAllProducts').mockResolvedValue([]);
    expect(await bot.tanganiPesan(pesan('/layanan'))).toContain('Belum ada layanan');
  });

  describe('/cek', () => {
    it('memakai cekStatus (data publik) dengan kode yang dinormalisasi', async () => {
      const cek = vi.spyOn(pesananService, 'cekStatus').mockResolvedValue({
        kode: 'LK-7K2QXM', nama_pelanggan: 'Ali S****', nama_layanan: 'Cuci Kering Setrika',
        jumlah: 3, satuan: 'kg', total: 24000, status: 'Dicuci', estimasi_selesai: null,
      });
      const teks = await bot.tanganiPesan(pesan('/cek lk-7k2qxm', TAMU));
      expect(cek).toHaveBeenCalledWith('LK-7K2QXM');
      expect(teks).toContain('Status: Dicuci');
      expect(teks).toContain('Ali S****');
    });

    it('format kode salah', async () => {
      expect(await bot.tanganiPesan(pesan('/cek'))).toContain('Format: /cek');
    });

    it('pesanan tidak ditemukan -> pesan ramah dari PesananError', async () => {
      vi.spyOn(pesananService, 'cekStatus').mockRejectedValue(
        new pesananService.PesananError('PESANAN_NOT_FOUND', 'Pesanan dengan kode tersebut tidak ditemukan.', 404)
      );
      expect(await bot.tanganiPesan(pesan('/cek LK-7K2QXM'))).toContain('tidak ditemukan');
    });
  });

  describe('hak akses admin', () => {
    it.each(['/pesanan', '/laporan', '/status LK-7K2QXM Selesai'])('%s ditolak untuk non-admin', async (cmd) => {
      const daftar = vi.spyOn(pesananService, 'daftarPesanan');
      const ubah = vi.spyOn(pesananService, 'ubahStatusByKode');
      expect(await bot.tanganiPesan(pesan(cmd, TAMU))).toContain('hanya untuk admin');
      expect(daftar).not.toHaveBeenCalled();
      expect(ubah).not.toHaveBeenCalled();
    });
  });

  describe('/pesanan', () => {
    it('menampilkan pesanan yang belum selesai', async () => {
      vi.spyOn(pesananService, 'daftarPesanan').mockResolvedValue([
        { ...contohPesanan(), perlu_diperbarui: true },
        { ...contohPesanan({ kode: 'LK-AAAAAA', status: 'Selesai' }), perlu_diperbarui: false },
      ]);
      const teks = await bot.tanganiPesan(pesan('/pesanan'));
      expect(teks).toContain('PESANAN DIPROSES (1)');
      expect(teks).toContain('⚠️ LK-7K2QXM | Ali Subianto');
      expect(teks).not.toContain('LK-AAAAAA');
    });

    it('filter status (tidak peka huruf besar/kecil)', async () => {
      const daftar = vi.spyOn(pesananService, 'daftarPesanan').mockResolvedValue([]);
      expect(await bot.tanganiPesan(pesan('/pesanan siap diambil'))).toContain('Tidak ada pesanan berstatus "Siap Diambil"');
      expect(daftar).toHaveBeenCalledWith({ status: 'Siap Diambil' });
    });

    it('status tidak dikenal dan daftar kosong', async () => {
      vi.spyOn(pesananService, 'daftarPesanan').mockResolvedValue([]);
      expect(await bot.tanganiPesan(pesan('/pesanan hilang'))).toContain('Status tidak dikenal');
      expect(await bot.tanganiPesan(pesan('/pesanan'))).toContain('Tidak ada pesanan yang sedang diproses');
    });

    it('dibatasi 15 baris', async () => {
      vi.spyOn(pesananService, 'daftarPesanan').mockResolvedValue(
        Array.from({ length: 17 }, (_, i) => ({ ...contohPesanan({ kode: `LK-${i}` }), perlu_diperbarui: false }))
      );
      expect(await bot.tanganiPesan(pesan('/pesanan'))).toContain('... dan 2 lainnya');
    });
  });

  describe('/laporan', () => {
    it('memakai laporanPendapatan', async () => {
      const lap = vi.spyOn(pesananService, 'laporanPendapatan').mockResolvedValue({
        tanggal: '2026-12-17', jumlah_pesanan: 2, total_pendapatan: 40000,
        grafik: [{ tanggal: '2026-12-17', jumlah_pesanan: 2, total_pendapatan: 40000 }],
      });
      const teks = await bot.tanganiPesan(pesan('/laporan 2026-12-17'));
      expect(lap).toHaveBeenCalledWith('2026-12-17');
      expect(teks).toContain('Pesanan selesai: 2');
      expect(teks).toMatch(/Total pendapatan: Rp\s?40\.000/);
    });

    it('tanggal tidak valid', async () => {
      expect(await bot.tanganiPesan(pesan('/laporan 17-12-2026'))).toContain('Format tanggal');
    });
  });

  describe('/status', () => {
    it('mengubah status lewat service yang sama dengan dasbor + info notifikasi WA', async () => {
      const ubah = vi.spyOn(pesananService, 'ubahStatusByKode').mockResolvedValue({
        pesanan: contohPesanan({ status: 'Siap Diambil' }),
        notifikasi: { status: 'manual', link: 'https://wa.me/62812' },
      });
      const teks = await bot.tanganiPesan(pesan('/status lk-7k2qxm siap diambil'));
      expect(ubah).toHaveBeenCalledWith('LK-7K2QXM', 'Siap Diambil');
      expect(teks).toContain('sekarang: Siap Diambil');
      expect(teks).toContain('https://wa.me/62812');
    });

    it('tanpa notifikasi untuk status selain Siap Diambil', async () => {
      vi.spyOn(pesananService, 'ubahStatusByKode').mockResolvedValue({ pesanan: contohPesanan({ status: 'Dicuci' }), notifikasi: null });
      expect(await bot.tanganiPesan(pesan('/status LK-7K2QXM Dicuci'))).not.toContain('WhatsApp');
    });

    it('format salah', async () => {
      expect(await bot.tanganiPesan(pesan('/status LK-7K2QXM Terbang'))).toContain('Format: /status');
    });
  });

  it('error tak terduga disamarkan', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(ProdukModel, 'getAllProducts').mockRejectedValue(new Error('password authentication failed'));
    const teks = await bot.tanganiPesan(pesan('/layanan'));
    expect(teks).toContain('Terjadi kesalahan');
    expect(teks).not.toContain('password');
  });

  describe('pollSekali (long polling)', () => {
    it('memproses update, membalas, dan menaikkan offset', async () => {
      vi.spyOn(telegram, 'ambilUpdate').mockResolvedValue([
        { update_id: 5, message: pesan('/start') },
        { update_id: 6, message: { chat: { id: ADMIN }, sticker: {} } }, // bukan teks: diabaikan
      ]);
      const kirim = vi.spyOn(telegram, 'kirimPesan').mockResolvedValue({});
      expect(await bot.pollSekali(0)).toBe(7);
      expect(kirim).toHaveBeenCalledOnce();
      expect(kirim.mock.calls[0][0]).toBe(ADMIN);
    });

    it('offset tetap jika tidak ada update; gagal membalas tidak menghentikan polling', async () => {
      vi.spyOn(telegram, 'ambilUpdate').mockResolvedValueOnce([]);
      expect(await bot.pollSekali(9)).toBe(9);

      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(telegram, 'ambilUpdate').mockResolvedValueOnce([{ update_id: 9, message: pesan('/help') }]);
      vi.spyOn(telegram, 'kirimPesan').mockRejectedValue(new Error('Forbidden'));
      expect(await bot.pollSekali(9)).toBe(10);
    });
  });

  it('mulaiPolling tidak berjalan tanpa token', async () => {
    config.telegram.botToken = '';
    const ambil = vi.spyOn(telegram, 'ambilUpdate');
    await bot.mulaiPolling();
    expect(ambil).not.toHaveBeenCalled();
  });

  it('mulaiPolling mencoba lagi setelah error lalu bisa dihentikan', async () => {
    config.telegram.jedaGagalMs = 0;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const ambil = vi
      .spyOn(telegram, 'ambilUpdate')
      .mockRejectedValueOnce(Object.assign(new Error('Conflict'), { status: 409 }))
      .mockRejectedValueOnce(Object.assign(new Error('Unauthorized'), { status: 401 }))
      .mockImplementation(async () => {
        bot.hentikanPolling();
        return [];
      });
    await bot.mulaiPolling();
    expect(ambil).toHaveBeenCalledTimes(3);
    expect(console.error.mock.calls.join(' ')).toContain('konflik 409');
  });
});

describe('services/pesanan.service - ubahStatusByKode (Week 14)', () => {
  const PesananModel = require('../../../models/pesananModel');
  afterEach(() => vi.restoreAllMocks());

  it('mencari pesanan dari kode lalu memakai ubahStatus', async () => {
    vi.spyOn(PesananModel, 'getPesananByKode').mockResolvedValue(contohPesanan());
    vi.spyOn(PesananModel, 'getPesananById').mockResolvedValue(contohPesanan());
    const update = vi.spyOn(PesananModel, 'updateStatus').mockResolvedValue(contohPesanan({ status: 'Dicuci' }));
    const hasil = await pesananService.ubahStatusByKode('LK-7K2QXM', 'Dicuci');
    expect(update).toHaveBeenCalledWith(10, 'Dicuci');
    expect(hasil.pesanan.status).toBe('Dicuci');
  });

  it('PESANAN_NOT_FOUND jika kode tidak ada', async () => {
    vi.spyOn(PesananModel, 'getPesananByKode').mockResolvedValue(undefined);
    await expect(pesananService.ubahStatusByKode('LK-XXXXXX', 'Dicuci')).rejects.toMatchObject({ code: 'PESANAN_NOT_FOUND' });
  });
});
