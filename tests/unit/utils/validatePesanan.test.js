import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { buatRes } from '../../setup/http-mocks.js';
import { inputPesanan } from '../../fixtures/pesanan.js';

const require = createRequire(import.meta.url);
const v = require('../../../middlewares/validatePesanan');

const jalankan = (middleware, req) => {
  const res = buatRes();
  const next = vi.fn();
  middleware({ body: {}, params: {}, query: {}, ...req }, res, next);
  return { res, next, kode: res.json.mock.calls[0] && res.json.mock.calls[0][0].error.code };
};

describe('middlewares/validatePesanan - validateBuatPesanan', () => {
  it('meloloskan input valid dan menormalkan datanya', () => {
    const req = { body: { ...inputPesanan, nama_pelanggan: '  Ali   Subianto ', jumlah: '3,5', produk_id: '1' } };
    const { next } = jalankan((r, res, n) => { v.validateBuatPesanan(r, res, n); req.hasil = r.pesananInput; }, req);
    expect(next).toHaveBeenCalledOnce();
    expect(req.hasil).toEqual({
      nama_pelanggan: 'Ali Subianto',
      no_whatsapp: '6281234567890',
      produk_id: 1,
      jumlah: 3.5,
      catatan: 'Pisahkan baju putih',
      estimasi_selesai: null,
    });
  });

  it('menerima estimasi_selesai yang diisi manual', () => {
    const req = { body: { ...inputPesanan, estimasi_selesai: '2026-11-30T10:00:00Z' } };
    v.validateBuatPesanan(req, buatRes(), vi.fn());
    expect(req.pesananInput.estimasi_selesai).toEqual(new Date('2026-11-30T10:00:00Z'));
  });

  it('Week 12: nama dan catatan disanitasi (tag HTML dibuang)', () => {
    const req = { body: { ...inputPesanan, nama_pelanggan: ' <b>Ali</b>  Subianto ', catatan: '<script>x</script>pisah  \n  putih' } };
    v.validateBuatPesanan(req, buatRes(), vi.fn());
    expect(req.pesananInput.nama_pelanggan).toBe('Ali Subianto');
    expect(req.pesananInput.catatan).toBe('xpisah\nputih');
  });

  it('catatan kosong disimpan sebagai null', () => {
    const req = { body: { ...inputPesanan, catatan: '   ' } };
    v.validateBuatPesanan(req, buatRes(), vi.fn());
    expect(req.pesananInput.catatan).toBeNull();
  });

  it.each([
    [{ nama_pelanggan: 'A' }, 'NAMA_INVALID'],
    [{ nama_pelanggan: 123 }, 'NAMA_INVALID'],
    [{ nama_pelanggan: 'x'.repeat(101) }, 'NAMA_INVALID'],
    [{ no_whatsapp: '12345' }, 'NO_WA_INVALID'],
    [{ produk_id: 'abc' }, 'PRODUK_INVALID'],
    [{ produk_id: 0 }, 'PRODUK_INVALID'],
    [{ jumlah: 0 }, 'JUMLAH_INVALID'],
    [{ jumlah: -2 }, 'JUMLAH_INVALID'],
    [{ jumlah: 1001 }, 'JUMLAH_INVALID'],
    [{ jumlah: 'tiga' }, 'JUMLAH_INVALID'],
    [{ jumlah: null }, 'JUMLAH_INVALID'],
    [{ catatan: 'x'.repeat(301) }, 'CATATAN_INVALID'],
    [{ estimasi_selesai: 'besok' }, 'ESTIMASI_INVALID'],
  ])('menolak %o dengan kode %s', (ubah, kodeHarapan) => {
    const { res, next, kode } = jalankan(v.validateBuatPesanan, { body: { ...inputPesanan, ...ubah } });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(kode).toBe(kodeHarapan);
  });

  it('menolak body kosong', () => {
    expect(jalankan(v.validateBuatPesanan, { body: undefined }).kode).toBe('NAMA_INVALID');
  });
});

describe('middlewares/validatePesanan - parameter lain', () => {
  it('validateIdPesanan meloloskan id angka positif', () => {
    const req = { params: { id: '12' } };
    const next = vi.fn();
    v.validateIdPesanan(req, buatRes(), next);
    expect(next).toHaveBeenCalledOnce();
    expect(req.pesananId).toBe(12);
  });

  it.each(['0', 'abc', '-1', '1.5'])('validateIdPesanan menolak id %s', (id) => {
    expect(jalankan(v.validateIdPesanan, { params: { id } }).kode).toBe('ID_INVALID');
  });

  it.each(['Antre', 'Dicuci', 'Dijemur', 'Siap Diambil', 'Selesai'])('validateUbahStatus menerima %s', (status) => {
    expect(jalankan(v.validateUbahStatus, { body: { status } }).next).toHaveBeenCalledOnce();
  });

  it.each([['Hilang'], ['dicuci'], [undefined]])('validateUbahStatus menolak %j', (status) => {
    expect(jalankan(v.validateUbahStatus, { body: { status } }).kode).toBe('STATUS_INVALID');
  });

  it('validateUbahStatus menolak body kosong', () => {
    expect(jalankan(v.validateUbahStatus, { body: undefined }).kode).toBe('STATUS_INVALID');
  });

  it('validateFilterStatus: tanpa filter atau filter valid diloloskan', () => {
    expect(jalankan(v.validateFilterStatus, {}).next).toHaveBeenCalledOnce();
    expect(jalankan(v.validateFilterStatus, { query: { status: 'Dicuci' } }).next).toHaveBeenCalledOnce();
  });

  it('validateFilterStatus menolak status tidak dikenal', () => {
    expect(jalankan(v.validateFilterStatus, { query: { status: 'x' } }).kode).toBe('STATUS_INVALID');
  });

  it('validateKode menormalkan kode pesanan', () => {
    const req = { params: { kode: 'lk-7k2qxm' } };
    v.validateKode(req, buatRes(), vi.fn());
    expect(req.kodePesanan).toBe('LK-7K2QXM');
  });

  it('validateKode menolak kode salah format', () => {
    expect(jalankan(v.validateKode, { params: { kode: 'ABC' } }).kode).toBe('KODE_INVALID');
  });

  it('validateTanggal: kosong atau valid diloloskan, salah format ditolak', () => {
    expect(jalankan(v.validateTanggal, {}).next).toHaveBeenCalledOnce();
    expect(jalankan(v.validateTanggal, { query: { tanggal: '2026-11-27' } }).next).toHaveBeenCalledOnce();
    expect(jalankan(v.validateTanggal, { query: { tanggal: '27/11/2026' } }).kode).toBe('TANGGAL_INVALID');
  });
});
