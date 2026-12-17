import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import { daftarProduk } from '../../fixtures/produk.js';
import { contohPesanan } from '../../fixtures/pesanan.js';

const require = createRequire(import.meta.url);
const PesananModel = require('../../../models/pesananModel');
const ProdukModel = require('../../../models/produkModel');
const notifikasiService = require('../../../services/notifikasi.service');
const pesananService = require('../../../services/pesanan.service');
const telegramService = require('../../../services/telegram.service');

const input = {
  nama_pelanggan: 'Ali Subianto',
  no_whatsapp: '6281234567890',
  produk_id: 1,
  jumlah: 1.3,
  catatan: null,
  estimasi_selesai: null,
};

const errorBentrok = () => Object.assign(new Error('duplicate key'), { code: '23505', constraint: 'pesanan_kode_key' });

describe('services/pesanan.service - buatPesanan (F-03)', () => {
  let create;

  beforeEach(() => {
    vi.spyOn(ProdukModel, 'getProductById').mockResolvedValue(daftarProduk[0]); // 8000/kg, 2 hari
    create = vi.spyOn(PesananModel, 'createPesanan').mockImplementation(async (data) => ({
      id: 1, status: 'Antre', status_diubah_pada: new Date(), ...data,
    }));
  });

  it('mengambil harga dari layanan, menerapkan minimal 2 kg, dan membuat kode', async () => {
    const hasil = await pesananService.buatPesanan(input);
    const data = create.mock.calls[0][0];
    expect(data).toMatchObject({ nama_layanan: 'Cuci Kering Setrika', harga_satuan: 8000, satuan: 'kg', jumlah: 2, total: 16000 });
    expect(data.kode).toMatch(/^LK-[A-Z2-9]{6}$/);
    expect(hasil.perlu_diperbarui).toBe(false);
  });

  it('menghitung estimasi selesai dari estimasi layanan (2 hari)', async () => {
    const sebelum = Date.now();
    await pesananService.buatPesanan(input);
    const selisihJam = (create.mock.calls[0][0].estimasi_selesai.getTime() - sebelum) / 3600000;
    expect(selisihJam).toBeGreaterThan(47.9);
    expect(selisihJam).toBeLessThan(48.1);
  });

  it('memakai estimasi manual jika diisi pemilik', async () => {
    const manual = new Date('2026-12-01T09:00:00Z');
    await pesananService.buatPesanan({ ...input, estimasi_selesai: manual });
    expect(create.mock.calls[0][0].estimasi_selesai).toBe(manual);
  });

  it('melempar PRODUK_NOT_FOUND (400) jika layanan tidak ada', async () => {
    ProdukModel.getProductById.mockResolvedValue(undefined);
    await expect(pesananService.buatPesanan(input)).rejects.toMatchObject({ code: 'PRODUK_NOT_FOUND', status: 400 });
    expect(create).not.toHaveBeenCalled();
  });

  it('mencoba kode baru jika kode bentrok', async () => {
    create.mockRejectedValueOnce(errorBentrok());
    await pesananService.buatPesanan(input);
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[0][0].kode).not.toBe(undefined);
  });

  it('menyerah setelah 5 kali bentrok (KODE_GAGAL)', async () => {
    create.mockRejectedValue(errorBentrok());
    await expect(pesananService.buatPesanan(input)).rejects.toMatchObject({ code: 'KODE_GAGAL' });
    expect(create).toHaveBeenCalledTimes(5);
  });

  it('error database lain langsung diteruskan', async () => {
    create.mockRejectedValue(new Error('koneksi putus'));
    await expect(pesananService.buatPesanan(input)).rejects.toThrow('koneksi putus');
    expect(create).toHaveBeenCalledOnce();
  });

  describe('Week 14: notifikasi Telegram ke admin', () => {
    let kirim;
    beforeEach(() => {
      kirim = vi.spyOn(telegramService, 'kirimKeAdmin').mockResolvedValue({ status: 'terkirim' });
    });

    it('mengirim notifikasi PESANAN BARU setelah pesanan tersimpan', async () => {
      const hasil = await pesananService.buatPesanan(input);
      expect(kirim).toHaveBeenCalledOnce();
      const teks = kirim.mock.calls[0][0];
      expect(teks).toContain('PESANAN BARU');
      expect(teks).toContain(`Nomor Pesanan: ${hasil.kode}`);
      expect(teks).toContain('Nama Pelanggan: Ali Subianto');
      expect(teks).toContain('Layanan: Cuci Kering Setrika');
      expect(teks).toContain('Jumlah: 2 kg');
      expect(teks).toMatch(/Total: Rp\s?16\.000/);
    });

    it('hanya sekali walaupun kode sempat bentrok', async () => {
      create.mockRejectedValueOnce(errorBentrok());
      await pesananService.buatPesanan(input);
      expect(kirim).toHaveBeenCalledOnce();
    });

    it('tidak mengirim notifikasi jika pesanan gagal disimpan', async () => {
      create.mockRejectedValue(new Error('koneksi putus'));
      await expect(pesananService.buatPesanan(input)).rejects.toThrow();
      expect(kirim).not.toHaveBeenCalled();
    });

    it('pesanan tetap berhasil walaupun pengiriman Telegram gagal', async () => {
      kirim.mockRejectedValue(new Error('Telegram down'));
      await expect(pesananService.buatPesanan(input)).resolves.toMatchObject({ status: 'Antre' });
    });

    it('pesanan tetap berhasil walaupun teks notifikasi gagal disusun', async () => {
      kirim.mockImplementation(() => {
        throw new Error('sinkron');
      });
      await expect(pesananService.buatPesanan(input)).resolves.toMatchObject({ status: 'Antre' });
    });
  });
});

describe('services/pesanan.service - cekStatus (F-02)', () => {
  it('mengembalikan data publik tanpa nomor WA dan nama lengkap', async () => {
    vi.spyOn(PesananModel, 'getPesananByKode').mockResolvedValue(contohPesanan({ status: 'Dicuci' }));
    const hasil = await pesananService.cekStatus('LK-7K2QXM');
    expect(hasil).toMatchObject({ kode: 'LK-7K2QXM', nama_pelanggan: 'Ali S.', status: 'Dicuci', total: 24000 });
    expect(hasil.urutan_status).toEqual(['Antre', 'Dicuci', 'Dijemur', 'Siap Diambil', 'Selesai']);
    expect(hasil).not.toHaveProperty('no_whatsapp');
    expect(hasil).not.toHaveProperty('id');
  });

  it('melempar PESANAN_NOT_FOUND (404) jika kode tidak ada', async () => {
    vi.spyOn(PesananModel, 'getPesananByKode').mockResolvedValue(undefined);
    await expect(pesananService.cekStatus('LK-AAAAAA')).rejects.toMatchObject({ code: 'PESANAN_NOT_FOUND', status: 404 });
  });
});

describe('services/pesanan.service - daftar & ubah status (F-03, F-05)', () => {
  it('daftarPesanan menambahkan penanda perlu_diperbarui', async () => {
    const lama = new Date(Date.now() - 4 * 3600000);
    vi.spyOn(PesananModel, 'getAllPesanan').mockResolvedValue([
      contohPesanan({ id: 1, status: 'Dicuci', status_diubah_pada: lama }),
      contohPesanan({ id: 2, status: 'Antre' }),
    ]);
    const hasil = await pesananService.daftarPesanan({ status: undefined });
    expect(hasil.map((p) => p.perlu_diperbarui)).toEqual([true, false]);
  });

  it('daftarPesanan tanpa argumen tetap berjalan', async () => {
    const getAll = vi.spyOn(PesananModel, 'getAllPesanan').mockResolvedValue([]);
    await pesananService.daftarPesanan();
    expect(getAll).toHaveBeenCalledWith({});
  });

  it('ubahStatus ke "Dicuci" menyimpan status tanpa notifikasi', async () => {
    vi.spyOn(PesananModel, 'getPesananById').mockResolvedValue(contohPesanan());
    const update = vi.spyOn(PesananModel, 'updateStatus').mockResolvedValue(contohPesanan({ status: 'Dicuci' }));
    const kirim = vi.spyOn(notifikasiService, 'kirimNotifikasiSiapDiambil');

    const hasil = await pesananService.ubahStatus(10, 'Dicuci');

    expect(update).toHaveBeenCalledWith(10, 'Dicuci');
    expect(kirim).not.toHaveBeenCalled();
    expect(hasil.pesanan.status).toBe('Dicuci');
    expect(hasil.notifikasi).toBeNull();
  });

  it('ubahStatus ke "Siap Diambil" mengirim notifikasi (US-04)', async () => {
    const siap = contohPesanan({ status: 'Siap Diambil' });
    vi.spyOn(PesananModel, 'getPesananById').mockResolvedValue(contohPesanan({ status: 'Dijemur' }));
    vi.spyOn(PesananModel, 'updateStatus').mockResolvedValue(siap);
    const kirim = vi.spyOn(notifikasiService, 'kirimNotifikasiSiapDiambil').mockResolvedValue({ status: 'terkirim' });

    const hasil = await pesananService.ubahStatus(10, 'Siap Diambil');

    expect(kirim).toHaveBeenCalledWith(siap);
    expect(hasil.notifikasi).toEqual({ status: 'terkirim' });
  });

  it('ubahStatus dengan status yang sama tidak mengubah apa pun', async () => {
    vi.spyOn(PesananModel, 'getPesananById').mockResolvedValue(contohPesanan({ status: 'Siap Diambil' }));
    const update = vi.spyOn(PesananModel, 'updateStatus');
    const kirim = vi.spyOn(notifikasiService, 'kirimNotifikasiSiapDiambil');

    const hasil = await pesananService.ubahStatus(10, 'Siap Diambil');

    expect(update).not.toHaveBeenCalled();
    expect(kirim).not.toHaveBeenCalled(); // tidak mengirim notifikasi dobel
    expect(hasil.notifikasi).toBeNull();
  });

  it('ubahStatus melempar 404 jika pesanan tidak ada', async () => {
    vi.spyOn(PesananModel, 'getPesananById').mockResolvedValue(undefined);
    await expect(pesananService.ubahStatus(99, 'Dicuci')).rejects.toMatchObject({ status: 404 });
  });

  it('kirimUlangNotifikasi hanya untuk status "Siap Diambil"', async () => {
    vi.spyOn(PesananModel, 'getPesananById').mockResolvedValue(contohPesanan({ status: 'Dicuci' }));
    await expect(pesananService.kirimUlangNotifikasi(10)).rejects.toMatchObject({ code: 'STATUS_TIDAK_SESUAI', status: 409 });
  });

  it('kirimUlangNotifikasi memanggil service notifikasi', async () => {
    vi.spyOn(PesananModel, 'getPesananById').mockResolvedValue(contohPesanan({ status: 'Siap Diambil' }));
    vi.spyOn(notifikasiService, 'kirimNotifikasiSiapDiambil').mockResolvedValue({ status: 'manual' });
    expect(await pesananService.kirimUlangNotifikasi(10)).toEqual({ status: 'manual' });
  });
});

describe('services/pesanan.service - laporanPendapatan (F-07)', () => {
  beforeEach(() => {
    vi.spyOn(PesananModel, 'getLaporanHarian').mockResolvedValue({ jumlah_pesanan: 2, total_pendapatan: 40000 });
    vi.spyOn(PesananModel, 'getPendapatanPerHari').mockResolvedValue([{ tanggal: '2026-11-27', total_pendapatan: 40000 }]);
    vi.spyOn(PesananModel, 'getPesananSelesaiPada').mockResolvedValue([contohPesanan({ status: 'Selesai' })]);
  });

  it('menggabungkan ringkasan, grafik 7 hari, dan rincian pesanan', async () => {
    const hasil = await pesananService.laporanPendapatan('2026-11-27');
    expect(hasil).toMatchObject({ tanggal: '2026-11-27', zona_waktu: 'Asia/Jakarta', jumlah_pesanan: 2, total_pendapatan: 40000 });
    expect(hasil.grafik).toHaveLength(1);
    expect(hasil.pesanan).toHaveLength(1);
    expect(PesananModel.getPendapatanPerHari).toHaveBeenCalledWith('2026-11-27', 'Asia/Jakarta', 7);
  });

  it('memakai tanggal hari ini jika tanggal tidak diisi', async () => {
    const hasil = await pesananService.laporanPendapatan();
    expect(hasil.tanggal).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
