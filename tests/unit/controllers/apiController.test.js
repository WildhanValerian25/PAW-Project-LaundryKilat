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
    await apiController.produk({}, res);
    expect(res.json).toHaveBeenCalledWith(daftarProduk);
  });

  it('create: membalas 201 dengan data yang baru dibuat', async () => {
    vi.spyOn(ProdukModel, 'createProduct').mockResolvedValue({ id: 3, ...produkBaru });
    const res = buatRes();
    await apiController.create({ body: produkBaru }, res);
    expect(ProdukModel.createProduct).toHaveBeenCalledWith(produkBaru);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ id: 3, ...produkBaru });
  });

  it('update: meneruskan id dari params dan body ke model', async () => {
    vi.spyOn(ProdukModel, 'updateProduct').mockResolvedValue({ id: 1, ...produkBaru });
    const res = buatRes();
    await apiController.update({ params: { id: '1' }, body: produkBaru }, res);
    expect(ProdukModel.updateProduct).toHaveBeenCalledWith('1', produkBaru);
    expect(res.json).toHaveBeenCalledWith({ id: 1, ...produkBaru });
  });

  it('delete: membalas pesan berhasil dihapus', async () => {
    vi.spyOn(ProdukModel, 'deleteProduct').mockResolvedValue(daftarProduk[0]);
    const res = buatRes();
    await apiController.delete({ params: { id: '1' } }, res);
    expect(ProdukModel.deleteProduct).toHaveBeenCalledWith('1');
    expect(res.json).toHaveBeenCalledWith({ message: 'Berhasil dihapus' });
  });

  it.each([
    ['produk', 'getAllProducts', {}],
    ['create', 'createProduct', { body: produkBaru }],
    ['update', 'updateProduct', { params: { id: '1' }, body: produkBaru }],
    ['delete', 'deleteProduct', { params: { id: '1' } }],
  ])('%s: membalas 500 jika model gagal', async (aksi, metodeModel, req) => {
    vi.spyOn(ProdukModel, metodeModel).mockRejectedValue(new Error('db error'));
    const res = buatRes();
    await apiController[aksi](req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'db error' });
  });
});
