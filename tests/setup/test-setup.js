import { beforeEach, vi } from 'vitest';

// Konfigurasi awal sebelum semua test dijalankan.
// - NODE_ENV=test  -> config/db.js tidak mencoba konek ke PostgreSQL
// - GEMINI_API_KEY -> diisi nilai palsu, karena klien Gemini selalu di-mock
process.env.NODE_ENV = 'test';
process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'test-api-key';
// Nilai kosong agar isi .env (password dasbor, token WA) tidak memengaruhi test.
process.env.ADMIN_PASSWORD = '';
process.env.FONNTE_TOKEN = '';

beforeEach(() => {
  // Bungkam log terminal (logger & error) agar output test tetap rapi.
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
