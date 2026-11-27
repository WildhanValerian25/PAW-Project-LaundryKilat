import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'node:module';
import { buatRes } from '../../setup/http-mocks.js';

const require = createRequire(import.meta.url);
const adminAuth = require('../../../middlewares/adminAuth');
const config = require('../../../config');

const basic = (user, pass) => `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`;

const jalankan = (authorization, originalUrl = '/api/pesanan') => {
  const res = buatRes();
  const next = vi.fn();
  adminAuth({ headers: { authorization }, originalUrl }, res, next);
  return { res, next };
};

describe('middlewares/adminAuth', () => {
  const asli = { ...config.admin };

  beforeEach(() => {
    config.admin.username = 'admin';
    config.admin.password = 'rahasia';
  });

  afterEach(() => {
    Object.assign(config.admin, asli);
  });

  it('meloloskan request jika ADMIN_PASSWORD kosong (mode development)', () => {
    config.admin.password = '';
    expect(jalankan(undefined).next).toHaveBeenCalledOnce();
  });

  it('meloloskan username & password yang benar', () => {
    expect(jalankan(basic('admin', 'rahasia')).next).toHaveBeenCalledOnce();
  });

  it('password boleh mengandung titik dua', () => {
    config.admin.password = 'a:b:c';
    expect(jalankan(basic('admin', 'a:b:c')).next).toHaveBeenCalledOnce();
  });

  it.each([
    ['tanpa header', undefined],
    ['password salah', basic('admin', 'salah')],
    ['username salah', basic('root', 'rahasia')],
    ['skema bukan Basic', 'Bearer abc'],
    ['tanpa pemisah titik dua', `Basic ${Buffer.from('adminrahasia').toString('base64')}`],
  ])('menolak %s dengan 401 JSON untuk API', (_, header) => {
    const { res, next } = jalankan(header);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.set).toHaveBeenCalledWith('WWW-Authenticate', expect.stringContaining('Basic'));
    expect(res.json.mock.calls[0][0].error.code).toBe('UNAUTHORIZED');
  });

  it('menolak halaman /dasbor dengan 401 teks', () => {
    const { res } = jalankan(undefined, '/dasbor');
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.send).toHaveBeenCalledWith(expect.stringContaining('Login'));
  });
});
