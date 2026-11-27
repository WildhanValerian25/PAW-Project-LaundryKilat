import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'node:module';
import { contohPesanan } from '../../fixtures/pesanan.js';

const require = createRequire(import.meta.url);
const config = require('../../../config');
const NotifikasiModel = require('../../../models/notifikasiModel');
const notifikasiService = require('../../../services/notifikasi.service');

const { kirimNotifikasiSiapDiambil, buatPesanSiapDiambil, buatLinkWa } = notifikasiService;

const responsFetch = (ok, body, status = ok ? 200 : 500) => ({ ok, status, json: async () => body });

describe('services/notifikasi.service', () => {
  const pesanan = contohPesanan({ status: 'Siap Diambil' });
  let simpan;

  beforeEach(() => {
    simpan = vi.spyOn(NotifikasiModel, 'createNotifikasi').mockResolvedValue({ id: 1 });
  });

  afterEach(() => {
    config.notifikasi.fonnteToken = '';
    vi.unstubAllGlobals();
  });

  it('buatPesanSiapDiambil berisi nama, kode, layanan, total, dan link cek status', () => {
    const pesan = buatPesanSiapDiambil(pesanan);
    expect(pesan).toContain('Halo Ali Subianto');
    expect(pesan).toContain('SIAP DIAMBIL');
    expect(pesan).toContain('LK-7K2QXM');
    expect(pesan).toContain('Cuci Kering Setrika');
    expect(pesan).toMatch(/Rp\s?24\.000/);
    expect(pesan).toContain('/cek-status?kode=LK-7K2QXM');
  });

  it('buatLinkWa meng-encode pesan untuk wa.me', () => {
    expect(buatLinkWa('62812', 'Halo Ali & co\nbaris 2')).toBe('https://wa.me/62812?text=Halo%20Ali%20%26%20co%0Abaris%202');
  });

  it('tanpa FONNTE_TOKEN: status "manual", tidak memanggil fetch, tetap dicatat', async () => {
    const fetchPalsu = vi.fn();
    vi.stubGlobal('fetch', fetchPalsu);

    const hasil = await kirimNotifikasiSiapDiambil(pesanan);

    expect(fetchPalsu).not.toHaveBeenCalled();
    expect(hasil.status).toBe('manual');
    expect(hasil.link).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/);
    expect(simpan).toHaveBeenCalledWith(expect.objectContaining({ pesanan_id: 10, kanal: 'whatsapp', status: 'manual' }));
  });

  it('dengan FONNTE_TOKEN: mengirim ke API Fonnte dan berstatus "terkirim"', async () => {
    config.notifikasi.fonnteToken = 'token-uji';
    const fetchPalsu = vi.fn().mockResolvedValue(responsFetch(true, { status: true }));
    vi.stubGlobal('fetch', fetchPalsu);

    const hasil = await kirimNotifikasiSiapDiambil(pesanan);

    expect(hasil.status).toBe('terkirim');
    const [url, opsi] = fetchPalsu.mock.calls[0];
    expect(url).toBe('https://api.fonnte.com/send');
    expect(opsi.method).toBe('POST');
    expect(opsi.headers.Authorization).toBe('token-uji');
    expect(opsi.body.get('target')).toBe('6281234567890');
    expect(opsi.body.get('message')).toContain('LK-7K2QXM');
  });

  it('Fonnte menolak (status false): berstatus "gagal" dengan alasan, tanpa melempar error', async () => {
    config.notifikasi.fonnteToken = 'token-uji';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(responsFetch(true, { status: false, reason: 'token invalid' })));

    const hasil = await kirimNotifikasiSiapDiambil(pesanan);

    expect(hasil.status).toBe('gagal');
    expect(hasil.keterangan).toBe('token invalid');
    expect(hasil.link).toContain('wa.me'); // pemilik tetap bisa kirim manual
  });

  it('HTTP error tanpa body JSON: berstatus "gagal" dengan kode HTTP', async () => {
    config.notifikasi.fonnteToken = 'token-uji';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 502, json: async () => { throw new Error('bukan json'); } }));

    expect((await kirimNotifikasiSiapDiambil(pesanan)).keterangan).toBe('HTTP 502');
  });

  it('jaringan putus: berstatus "gagal"', async () => {
    config.notifikasi.fonnteToken = 'token-uji';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('fetch failed')));

    expect((await kirimNotifikasiSiapDiambil(pesanan)).status).toBe('gagal');
  });

  it('gagal mencatat riwayat tidak membuat notifikasi gagal', async () => {
    simpan.mockRejectedValue(new Error('db mati'));
    const hasil = await kirimNotifikasiSiapDiambil(pesanan);
    expect(hasil.status).toBe('manual');
    expect(console.error).toHaveBeenCalled();
  });
});
