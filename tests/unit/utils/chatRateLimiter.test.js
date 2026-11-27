import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'node:module';
import { buatRes } from '../../setup/http-mocks.js';

const require = createRequire(import.meta.url);
const chatRateLimiter = require('../../../middlewares/chatRateLimiter');
const geminiConfig = require('../../../config/gemini');

let ipKe = 0;
const ipBaru = () => `10.0.0.${++ipKe}`; // IP berbeda per test agar riwayat tidak bercampur

describe('middlewares/chatRateLimiter', () => {
  const asli = { ...geminiConfig.rateLimit };

  beforeEach(() => {
    vi.useFakeTimers();
    geminiConfig.rateLimit.windowMs = 60 * 1000;
    geminiConfig.rateLimit.maxRequests = 3;
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.assign(geminiConfig.rateLimit, asli);
  });

  const kirim = (ip) => {
    const res = buatRes();
    const next = vi.fn();
    chatRateLimiter({ ip }, res, next);
    return { res, next };
  };

  it('meloloskan request selama belum melewati batas', () => {
    const ip = ipBaru();
    for (let i = 0; i < 3; i += 1) {
      expect(kirim(ip).next).toHaveBeenCalledOnce();
    }
  });

  it('menolak request ke-4 dengan status 429 dan header Retry-After', () => {
    const ip = ipBaru();
    kirim(ip);
    kirim(ip);
    kirim(ip);
    const { res, next } = kirim(ip);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.set).toHaveBeenCalledWith('Retry-After', '60');
    expect(res.json.mock.calls[0][0].error.code).toBe('RATE_LIMITED');
  });

  it('membatasi per IP, IP lain tetap boleh mengirim', () => {
    const ipA = ipBaru();
    kirim(ipA);
    kirim(ipA);
    kirim(ipA);
    expect(kirim(ipA).next).not.toHaveBeenCalled();
    expect(kirim(ipBaru()).next).toHaveBeenCalledOnce();
  });

  it('mengizinkan lagi setelah jendela waktu berlalu', () => {
    const ip = ipBaru();
    kirim(ip);
    kirim(ip);
    kirim(ip);
    vi.advanceTimersByTime(60 * 1000 + 1);
    expect(kirim(ip).next).toHaveBeenCalledOnce();
  });

  it('memakai "unknown" jika IP tidak tersedia', () => {
    expect(kirim(undefined).next).toHaveBeenCalledOnce();
  });
});
