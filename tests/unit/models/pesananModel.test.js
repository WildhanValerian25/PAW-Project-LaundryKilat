import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const db = require('../../../config/db');
const PesananModel = require('../../../models/pesananModel');
const NotifikasiModel = require('../../../models/notifikasiModel');

// Baris mentah seperti yang dikembalikan PostgreSQL (NUMERIC berupa string).
const barisDb = { id: 1, kode: 'LK-7K2QXM', harga_satuan: '8000.00', jumlah: '3.00', total: '24000.00', status: 'Antre' };

const stub = (rows) => vi.spyOn(db, 'query').mockResolvedValue({ rows });

describe('models/pesananModel', () => {
  it('createPesanan mengirim 11 parameter dan mengubah NUMERIC menjadi angka', async () => {
    const query = stub([barisDb]);
    const hasil = await PesananModel.createPesanan({
      kode: 'LK-7K2QXM', nama_pelanggan: 'Ali', no_whatsapp: '62812', produk_id: 1, nama_layanan: 'Cuci',
      harga_satuan: 8000, satuan: 'kg', jumlah: 3, total: 24000, estimasi_selesai: new Date(0),
    });
    expect(hasil).toMatchObject({ harga_satuan: 8000, jumlah: 3, total: 24000 });
    const [sql, nilai] = query.mock.calls[0];
    expect(sql).toMatch(/INSERT INTO pesanan/);
    expect(nilai).toHaveLength(11);
    expect(nilai[9]).toBeNull(); // catatan kosong -> NULL
  });

  it('getPesananByKode mencari berdasarkan kode', async () => {
    const query = stub([barisDb]);
    expect((await PesananModel.getPesananByKode('LK-7K2QXM')).total).toBe(24000);
    expect(query).toHaveBeenCalledWith('SELECT * FROM pesanan WHERE kode = $1', ['LK-7K2QXM']);
  });

  it('getPesananById mengembalikan undefined jika tidak ada', async () => {
    stub([]);
    expect(await PesananModel.getPesananById(99)).toBeUndefined();
  });

  it('getAllPesanan tanpa filter tidak memakai parameter', async () => {
    const query = stub([barisDb]);
    const hasil = await PesananModel.getAllPesanan();
    expect(hasil[0].jumlah).toBe(3);
    expect(query.mock.calls[0][0]).not.toMatch(/WHERE/);
    expect(query.mock.calls[0][1]).toEqual([]);
  });

  it('getAllPesanan dengan filter status memakai WHERE status = $1', async () => {
    const query = stub([]);
    await PesananModel.getAllPesanan({ status: 'Dicuci' });
    expect(query.mock.calls[0][0]).toMatch(/WHERE status = \$1/);
    expect(query.mock.calls[0][1]).toEqual(['Dicuci']);
  });

  it('updateStatus mengisi selesai_pada hanya untuk status Selesai', async () => {
    const query = stub([{ ...barisDb, status: 'Selesai' }]);
    const hasil = await PesananModel.updateStatus(1, 'Selesai');
    expect(hasil.status).toBe('Selesai');
    const [sql, nilai] = query.mock.calls[0];
    expect(sql).toMatch(/CASE WHEN \$1::varchar = 'Selesai'/);
    expect(nilai).toEqual(['Selesai', 1]);
  });

  it('getLaporanHarian mengembalikan total sebagai angka', async () => {
    const query = stub([{ jumlah_pesanan: 2, total_pendapatan: '40000' }]);
    expect(await PesananModel.getLaporanHarian('2026-11-27', 'Asia/Jakarta')).toEqual({
      jumlah_pesanan: 2,
      total_pendapatan: 40000,
    });
    expect(query.mock.calls[0][1]).toEqual(['2026-11-27', 'Asia/Jakarta']);
  });

  it('getPendapatanPerHari memakai generate_series dan default 7 hari', async () => {
    const query = stub([{ tanggal: '2026-11-27', jumlah_pesanan: 1, total_pendapatan: '16000' }]);
    const hasil = await PesananModel.getPendapatanPerHari('2026-11-27', 'Asia/Jakarta');
    expect(hasil[0].total_pendapatan).toBe(16000);
    expect(query.mock.calls[0][0]).toMatch(/generate_series/);
    expect(query.mock.calls[0][1]).toEqual(['2026-11-27', 'Asia/Jakarta', 7]);
  });

  it('getPesananSelesaiPada mengambil pesanan selesai pada tanggal tertentu', async () => {
    const query = stub([barisDb]);
    expect(await PesananModel.getPesananSelesaiPada('2026-11-27', 'Asia/Jakarta')).toHaveLength(1);
    expect(query.mock.calls[0][0]).toMatch(/status = 'Selesai'/);
  });
});

describe('models/notifikasiModel', () => {
  it('createNotifikasi menyimpan 6 kolom (keterangan kosong -> NULL)', async () => {
    const query = stub([{ id: 1 }]);
    await NotifikasiModel.createNotifikasi({ pesanan_id: 1, kanal: 'whatsapp', tujuan: '62812', pesan: 'hai', status: 'manual' });
    expect(query.mock.calls[0][1]).toEqual([1, 'whatsapp', '62812', 'hai', 'manual', null]);
  });

  it('getNotifikasiByPesanan mengurutkan dari yang terbaru', async () => {
    const query = stub([{ id: 2 }, { id: 1 }]);
    expect(await NotifikasiModel.getNotifikasiByPesanan(1)).toHaveLength(2);
    expect(query.mock.calls[0][0]).toMatch(/ORDER BY dibuat_pada DESC/);
  });
});
