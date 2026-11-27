import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { buatRes } from '../../setup/http-mocks.js';

const require = createRequire(import.meta.url);
const geminiService = require('../../../services/gemini.service');
const chatController = require('../../../controllers/chat.controller');

const { ChatServiceError } = geminiService;

const jalankan = async () => {
  const req = { chatMessage: 'Berapa harga cuci?' };
  const res = buatRes();
  await chatController.chat(req, res);
  return res;
};

describe('controllers/chat.controller', () => {
  it('mengirim balasan sukses dari service', async () => {
    vi.spyOn(geminiService, 'tanyaAsisten').mockResolvedValue({ reply: 'Rp8.000/kg', inContext: true });
    const res = await jalankan();
    expect(geminiService.tanyaAsisten).toHaveBeenCalledWith('Berapa harga cuci?');
    expect(res.json).toHaveBeenCalledWith({ success: true, data: { reply: 'Rp8.000/kg', inContext: true } });
  });

  // Pemetaan kode error service -> status HTTP
  it.each([
    ['GEMINI_NOT_CONFIGURED', undefined, 503],
    ['CONTEXT_UNAVAILABLE', undefined, 503],
    ['GEMINI_TIMEOUT', undefined, 504],
    ['GEMINI_EMPTY_RESPONSE', undefined, 502],
    ['GEMINI_INVALID_RESPONSE', undefined, 502],
    ['GEMINI_API_ERROR', { status: 429 }, 429],
    ['GEMINI_API_ERROR', { status: 401 }, 502],
    ['GEMINI_API_ERROR', { status: 500 }, 502],
  ])('error %s (cause %o) -> HTTP %i', async (kode, cause, statusHarapan) => {
    vi.spyOn(geminiService, 'tanyaAsisten').mockRejectedValue(new ChatServiceError(kode, 'detail', cause));
    const res = await jalankan();
    expect(res.status).toHaveBeenCalledWith(statusHarapan);
    const body = res.json.mock.calls[0][0];
    expect(body.success).toBe(false);
    expect(body.error.code).toBe(kode);
    expect(body.error.message).not.toContain('detail'); // detail teknis tidak bocor ke pengguna
  });

  it('error tak dikenal menjadi 500 INTERNAL_ERROR', async () => {
    vi.spyOn(geminiService, 'tanyaAsisten').mockRejectedValue(new Error('boom'));
    const res = await jalankan();
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json.mock.calls[0][0].error.code).toBe('INTERNAL_ERROR');
  });
});
