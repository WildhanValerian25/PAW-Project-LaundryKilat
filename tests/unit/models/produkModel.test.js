import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { daftarProduk, produkBaru } from '../../fixtures/produk.js';

const require = createRequire(import.meta.url);
const db = require('../../../config/db');
const ProdukModel = require('../../../models/produkModel');

// db.query di-stub, sehingga model diuji tanpa PostgreSQL sungguhan.
const stubQuery = (rows) => vi.spyOn(db, 'query').mockResolvedValue({ rows });

describe('models/produkModel', () => {
  it('getAllProducts mengembalikan semua baris, urut berdasarkan id', async () => {
    const query = stubQuery(daftarProduk);
    const hasil = await ProdukModel.getAllProducts();
    expect(hasil).toEqual(daftarProduk);
    expect(query).toHaveBeenCalledWith('SELECT * FROM produk ORDER BY id ASC');
  });

  it('searchProducts (Week 12): kata kunci dikirim sebagai parameter, bukan digabung ke SQL', async () => {
    const query = stubQuery([]);
    const payload = "' OR '1'='1";
    await ProdukModel.searchProducts(payload);
    const [sql, nilai] = query.mock.calls[0];
    expect(sql).toMatch(/nama ILIKE \$1 OR kategori ILIKE \$1 OR deskripsi ILIKE \$1/);
    expect(sql).not.toContain(payload); // payload TIDAK pernah masuk ke teks SQL
    expect(nilai).toEqual([`%${payload}%`]);
  });

  it('searchProducts meng-escape wildcard LIKE (% dan _) dan backslash', async () => {
    const query = stubQuery([]);
    await ProdukModel.searchProducts('100%_a\\b');
    expect(query.mock.calls[0][1]).toEqual(['%100\\%\\_a\\\\b%']);
  });

  it('getProductById memakai parameter $1 dan mengembalikan satu baris', async () => {
    const query = stubQuery([daftarProduk[1]]);
    const hasil = await ProdukModel.getProductById(2);
    expect(hasil).toEqual(daftarProduk[1]);
    expect(query).toHaveBeenCalledWith('SELECT * FROM produk WHERE id = $1', [2]);
  });

  it('getProductById mengembalikan undefined jika data tidak ditemukan', async () => {
    stubQuery([]);
    expect(await ProdukModel.getProductById(999)).toBeUndefined();
  });

  it('createProduct mengirim nilai dengan urutan kolom yang benar', async () => {
    const query = stubQuery([{ id: 3, ...produkBaru }]);
    const hasil = await ProdukModel.createProduct(produkBaru);
    expect(hasil).toEqual({ id: 3, ...produkBaru });
    const [sql, nilai] = query.mock.calls[0];
    expect(sql).toMatch(/INSERT INTO produk/);
    expect(nilai).toEqual(['Bed Cover', 'Satuan', 'Cuci bed cover ukuran besar', 35000, 'buah', '3 hari']);
  });

  it('updateProduct menaruh id sebagai parameter terakhir ($7)', async () => {
    const query = stubQuery([{ id: 1, ...produkBaru }]);
    await ProdukModel.updateProduct(1, produkBaru);
    const [sql, nilai] = query.mock.calls[0];
    expect(sql).toMatch(/UPDATE produk/);
    expect(sql).toMatch(/WHERE id = \$7/);
    expect(nilai[6]).toBe(1);
  });

  it('deleteProduct mengembalikan baris yang dihapus', async () => {
    const query = stubQuery([daftarProduk[0]]);
    expect(await ProdukModel.deleteProduct(1)).toEqual(daftarProduk[0]);
    expect(query).toHaveBeenCalledWith('DELETE FROM produk WHERE id = $1 RETURNING *', [1]);
  });

  it('meneruskan error jika query database gagal', async () => {
    vi.spyOn(db, 'query').mockRejectedValue(new Error('koneksi putus'));
    await expect(ProdukModel.getAllProducts()).rejects.toThrow('koneksi putus');
  });
});
