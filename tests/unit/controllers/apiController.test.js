import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { buatRes } from '../../setup/http-mocks.js';
import { daftarProduk, produkBaru } from '../../fixtures/produk.js';

const require = createRequire(import.meta.url);
const ProdukModel = require('../../../models/produkModel');
const apiController = require('../../../controllers/apiController');

describe('controllers/apiController', () => {
  it('produk: mengirim seluruh data produk', async () => {
    vi.spyOn(ProdukModel, 'getAllProducts').mockResolvedValue(daftarProduk);
    const res = buatRes();
    await apiController.produk({ query: {} }, res);
    expect(res.json).toHaveBeenCalledWith(daftarProduk);
  });

  it('produk: memakai pencarian jika ada kata kunci (Week 12)', async () => {
    vi.spyOn(ProdukModel, 'searchProducts').mockResolvedValue([daftarProduk[0]]);
    const semua = vi.spyOn(ProdukModel, 'getAllProducts');
    const res = buatRes();
    await apiController.produk({ query: { q: 'kiloan' }, kataKunci: 'kiloan' }, res);
    expect(ProdukModel.searchProducts).toHaveBeenCalledWith('kiloan');
    expect(semua).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith([daftarProduk[0]]);
  });

  it('create: memakai data yang sudah divalidasi (req.produkInput) dan membalas 201', async () => {
    vi.spyOn(ProdukModel, 'createProduct').mockResolvedValue({ id: 3, ...produkBaru });
    const res = buatRes();
    await apiController.create({ body: { nama: 'mentah' }, produkInput: produkBaru }, res);
    expect(ProdukModel.createProduct).toHaveBeenCalledWith(produkBaru);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ id: 3, ...produkBaru });
  });

  it('update: meneruskan id dan data tervalidasi ke model', async () => {
    vi.spyOn(ProdukModel, 'updateProduct').mockResolvedValue({ id: 1, ...produkBaru });
    const res = buatRes();
    await apiController.update({ produkId: 1, produkInput: produkBaru }, res);
    expect(ProdukModel.updateProduct).toHaveBeenCalledWith(1, produkBaru);
    expect(res.json).toHaveBeenCalledWith({ id: 1, ...produkBaru });
  });

  it('delete: membalas pesan berhasil dihapus', async () => {
    vi.spyOn(ProdukModel, 'deleteProduct').mockResolvedValue(daftarProduk[0]);
    const res = buatRes();
    await apiController.delete({ produkId: 1 }, res);
    expect(ProdukModel.deleteProduct).toHaveBeenCalledWith(1);
    expect(res.json).toHaveBeenCalledWith({ message: 'Berhasil dihapus' });
  });

  it.each([
    ['update', 'updateProduct', { produkId: 99, produkInput: produkBaru }],
    ['delete', 'deleteProduct', { produkId: 99 }],
  ])('%s: membalas 404 jika layanan tidak ada', async (aksi, metodeModel, req) => {
    vi.spyOn(ProdukModel, metodeModel).mockResolvedValue(undefined);
    const res = buatRes();
    await apiController[aksi](req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json.mock.calls[0][0].error.code).toBe('PRODUK_NOT_FOUND');
  });

  it.each([
    ['produk', 'getAllProducts', { query: {} }],
    ['create', 'createProduct', { produkInput: produkBaru }],
    ['update', 'updateProduct', { produkId: 1, produkInput: produkBaru }],
    ['delete', 'deleteProduct', { produkId: 1 }],
  ])('%s: membalas 500 tanpa membocorkan pesan error database', async (aksi, metodeModel, req) => {
    vi.spyOn(ProdukModel, metodeModel).mockRejectedValue(
      new Error('null value in column "nama" of relation "produk" violates not-null constraint')
    );
    const res = buatRes();
    await apiController[aksi](req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    const body = res.json.mock.calls[0][0];
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toMatch(/relation|column|produk/);
    expect(console.error).toHaveBeenCalled(); // detail tetap dicatat di terminal
  });
});
