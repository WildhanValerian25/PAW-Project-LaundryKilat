-- Riwayat notifikasi status cucian (F-05).
CREATE TABLE IF NOT EXISTS notifikasi (
  id SERIAL PRIMARY KEY,
  pesanan_id INTEGER NOT NULL REFERENCES pesanan(id) ON DELETE CASCADE,
  kanal VARCHAR(20) NOT NULL,           -- 'whatsapp'
  tujuan VARCHAR(20) NOT NULL,          -- nomor WhatsApp format 62xxx
  pesan TEXT NOT NULL,
  status VARCHAR(20) NOT NULL,          -- 'terkirim' | 'gagal' | 'manual'
  keterangan TEXT,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifikasi_pesanan ON notifikasi (pesanan_id);
