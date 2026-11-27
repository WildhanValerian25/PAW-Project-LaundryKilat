import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { buatRes } from '../../setup/http-mocks.js';

const require = createRequire(import.meta.url);
const logger = require('../../../middlewares/logger');

describe('middlewares/logger', () => {
  it('memanggil next dan mencatat method, url, dan status saat response selesai', () => {
    const req = { method: 'GET', originalUrl: '/api/produk' };
    const res = buatRes();
    res.statusCode = 200;
    const next = vi.fn();

    logger(req, res, next);
    expect(next).toHaveBeenCalledOnce();
    expect(res.on).toHaveBeenCalledWith('finish', expect.any(Function));

    // Simulasikan event "finish" dari Express
    const onFinish = res.on.mock.calls[0][1];
    onFinish();
    expect(console.log).toHaveBeenCalledWith(expect.stringMatching(/GET \/api\/produk 200 - \d+ms$/));
  });
});
