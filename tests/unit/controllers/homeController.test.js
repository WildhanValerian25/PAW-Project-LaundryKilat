import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { buatRes } from '../../setup/http-mocks.js';
import { daftarProduk } from '../../fixtures/produk.js';

const require = createRequire(import.meta.url);
const ProdukModel = require('../../../models/produkModel');
const homeController = require('../../../controllers/homeController');

describe('controllers/homeController', () => {
  it('merender view index dengan data produk', async () => {
    vi.spyOn(ProdukModel, 'getAllProducts').mockResolvedValue(daftarProduk);
    const res = buatRes();
    await homeController.index({}, res);
    expect(res.render).toHaveBeenCalledWith('index', expect.objectContaining({
      namaApp: 'Laundry Kilat',
      produk: daftarProduk,
    }));
  });

  it('memakai array kosong jika model mengembalikan null', async () => {
    vi.spyOn(ProdukModel, 'getAllProducts').mockResolvedValue(null);
    const res = buatRes();
    await homeController.index({}, res);
    expect(res.render.mock.calls[0][1].produk).toEqual([]);
  });

  it('membalas 500 tanpa membocorkan pesan error database (Week 12)', async () => {
    vi.spyOn(ProdukModel, 'getAllProducts').mockRejectedValue(new Error('relation "produk" does not exist'));
    const res = buatRes();
    await homeController.index({}, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.send.mock.calls[0][0]).not.toContain('relation');
    expect(res.send.mock.calls[0][0]).toContain('Terjadi Kesalahan');
    expect(console.error).toHaveBeenCalled();
  });
});
