import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { buatRes } from '../../setup/http-mocks.js';

const require = createRequire(import.meta.url);
const pesananService = require('../../../services/pesanan.service');
const pesananController = require('../../../controllers/pesanan.controller');
const pageController = require('../../../controllers/pageController');

const { PesananError } = pesananService;

// [nama handler controller, nama fungsi service, req, status sukses]
const KASUS = [
  ['cekStatus', 'cekStatus', { kodePesanan: 'LK-7K2QXM' }, 200],
  ['daftar', 'daftarPesanan', { query: { status: 'Dicuci' } }, 200],
  ['buat', 'buatPesanan', { pesananInput: { nama_pelanggan: 'Ali' } }, 201],
  ['ubahStatus', 'ubahStatus', { pesananId: 10, body: { status: 'Dicuci' } }, 200],
  ['kirimNotifikasi', 'kirimUlangNotifikasi', { pesananId: 10 }, 200],
  ['laporanPendapatan', 'laporanPendapatan', { query: { tanggal: '2026-11-27' } }, 200],
];

describe('controllers/pesanan.controller', () => {
  it.each(KASUS)('%s: sukses -> { success: true, data }', async (handler, fungsi, req, statusSukses) => {
    vi.spyOn(pesananService, fungsi).mockResolvedValue({ ok: 1 });
    const res = buatRes();
    await pesananController[handler](req, res);
    if (statusSukses !== 200) expect(res.status).toHaveBeenCalledWith(statusSukses);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: { ok: 1 } });
  });

  it('meneruskan argumen yang benar ke service', async () => {
    const cek = vi.spyOn(pesananService, 'cekStatus').mockResolvedValue({});
    const ubah = vi.spyOn(pesananService, 'ubahStatus').mockResolvedValue({});
    const daftar = vi.spyOn(pesananService, 'daftarPesanan').mockResolvedValue([]);
    await pesananController.cekStatus({ kodePesanan: 'LK-7K2QXM' }, buatRes());
    await pesananController.ubahStatus({ pesananId: 10, body: { status: 'Dicuci' } }, buatRes());
    await pesananController.daftar({ query: { status: 'Antre' } }, buatRes());
    expect(cek).toHaveBeenCalledWith('LK-7K2QXM');
    expect(ubah).toHaveBeenCalledWith(10, 'Dicuci');
    expect(daftar).toHaveBeenCalledWith({ status: 'Antre' });
  });

  it.each(KASUS)('%s: PesananError diteruskan dengan status dari service', async (handler, fungsi, req) => {
    vi.spyOn(pesananService, fungsi).mockRejectedValue(new PesananError('PESANAN_NOT_FOUND', 'Tidak ada', 404));
    const res = buatRes();
    await pesananController[handler](req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ success: false, error: { code: 'PESANAN_NOT_FOUND', message: 'Tidak ada' } });
  });

  it.each(KASUS)('%s: error lain -> 500 tanpa membocorkan detail', async (handler, fungsi, req) => {
    vi.spyOn(pesananService, fungsi).mockRejectedValue(new Error('password authentication failed'));
    const res = buatRes();
    await pesananController[handler](req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    const body = res.json.mock.calls[0][0];
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(body.error.message).not.toContain('password');
  });
});

describe('controllers/pageController', () => {
  it('cekStatus merender view cek-status dengan kode dari query yang dinormalkan', () => {
    const res = buatRes();
    pageController.cekStatus({ query: { kode: 'lk-7k2qxm' } }, res);
    expect(res.render).toHaveBeenCalledWith('cek-status', expect.objectContaining({ kodeAwal: 'LK-7K2QXM' }));
  });

  it('cekStatus mengosongkan kode yang tidak valid', () => {
    const res = buatRes();
    pageController.cekStatus({ query: { kode: '<script>' } }, res);
    expect(res.render.mock.calls[0][1].kodeAwal).toBe('');
  });

  it('dasbor merender view dasbor dengan daftar status dan aturan', () => {
    const res = buatRes();
    pageController.dasbor({}, res);
    expect(res.render).toHaveBeenCalledWith('dasbor', expect.objectContaining({
      statusList: ['Antre', 'Dicuci', 'Dijemur', 'Siap Diambil', 'Selesai'],
      aturan: expect.objectContaining({ minimalKg: 2 }),
    }));
  });
});
