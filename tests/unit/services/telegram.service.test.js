import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const config = require('../../../config');
const telegram = require('../../../services/telegram.service');

const responsFetch = (ok, body, status = ok ? 200 : 400) => ({ ok, status, json: async () => body });

describe('services/telegram.service (Week 14)', () => {
  let fetchPalsu;
  const asli = { ...config.telegram };

  beforeEach(() => {
    config.telegram.botToken = '123:TOKEN-RAHASIA';
    config.telegram.adminChatIds = ['111', '222'];
    fetchPalsu = vi.fn().mockResolvedValue(responsFetch(true, { ok: true, result: { message_id: 1 } }));
    vi.stubGlobal('fetch', fetchPalsu);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    Object.assign(config.telegram, asli);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('aktif() dan isAdmin() membaca konfigurasi .env', () => {
    expect(telegram.aktif()).toBe(true);
    expect(telegram.isAdmin(111)).toBe(true);
    expect(telegram.isAdmin('999')).toBe(false);
    config.telegram.botToken = '';
    expect(telegram.aktif()).toBe(false);
  });

  it('kirimPesan memanggil sendMessage dengan teks biasa (tanpa parse_mode)', async () => {
    await telegram.kirimPesan('111', 'Halo *admin*');
    const [url, opsi] = fetchPalsu.mock.calls[0];
    expect(url).toBe('https://api.telegram.org/bot123:TOKEN-RAHASIA/sendMessage');
    const body = JSON.parse(opsi.body);
    expect(body).toMatchObject({ chat_id: '111', text: 'Halo *admin*' });
    expect(body.parse_mode).toBeUndefined();
  });

  it('melempar TelegramError dengan deskripsi dari Telegram jika gagal', async () => {
    fetchPalsu.mockResolvedValue(responsFetch(false, { ok: false, description: 'Unauthorized' }, 401));
    await expect(telegram.kirimPesan('111', 'x')).rejects.toMatchObject({ message: 'Unauthorized', status: 401 });
  });

  it('error jaringan tidak membocorkan token', async () => {
    fetchPalsu.mockRejectedValue(new Error('fetch failed'));
    const err = await telegram.kirimPesan('111', 'x').catch((e) => e);
    expect(err.message).toContain('Tidak dapat terhubung ke Telegram');
    expect(err.message).not.toContain('TOKEN-RAHASIA');
  });

  it('panggilApi menolak jika token belum diatur', async () => {
    config.telegram.botToken = '';
    await expect(telegram.panggilApi('getMe', {})).rejects.toThrow('TELEGRAM_BOT_TOKEN belum diatur');
    expect(fetchPalsu).not.toHaveBeenCalled();
  });

  describe('kirimKeAdmin', () => {
    it('mengirim ke semua chat ID admin', async () => {
      expect(await telegram.kirimKeAdmin('Pesanan baru')).toEqual({ status: 'terkirim' });
      expect(fetchPalsu).toHaveBeenCalledTimes(2);
    });

    it('status "sebagian" jika satu admin gagal', async () => {
      fetchPalsu.mockResolvedValueOnce(responsFetch(false, { ok: false, description: 'chat not found' }));
      expect(await telegram.kirimKeAdmin('x')).toEqual({ status: 'sebagian', keterangan: 'chat not found' });
    });

    it('tidak melempar error walaupun semua gagal', async () => {
      fetchPalsu.mockRejectedValue(new Error('fetch failed'));
      await expect(telegram.kirimKeAdmin('x')).resolves.toMatchObject({ status: 'gagal' });
    });

    it('nonaktif jika token atau chat ID kosong, tanpa memanggil API', async () => {
      config.telegram.adminChatIds = [];
      expect((await telegram.kirimKeAdmin('x')).status).toBe('nonaktif');
      expect(fetchPalsu).not.toHaveBeenCalled();
    });
  });

  it('ambilUpdate memakai long polling (timeout) dan offset', async () => {
    fetchPalsu.mockResolvedValue(responsFetch(true, { ok: true, result: [] }));
    expect(await telegram.ambilUpdate(42)).toEqual([]);
    const [url, opsi] = fetchPalsu.mock.calls[0];
    expect(url).toMatch(/\/getUpdates$/);
    expect(JSON.parse(opsi.body)).toMatchObject({ offset: 42, timeout: 30, allowed_updates: ['message'] });
  });

  it('fallback ke HTTP status jika respons bukan JSON', async () => {
    fetchPalsu.mockResolvedValue({ ok: false, status: 502, json: async () => { throw new Error('bukan json'); } });
    await expect(telegram.kirimPesan('1', 'x')).rejects.toMatchObject({ message: 'HTTP 502' });
  });
});
