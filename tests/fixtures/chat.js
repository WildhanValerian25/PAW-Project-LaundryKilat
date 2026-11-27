// Respons palsu dari Gemini (format JSON sesuai SKEMA_JAWABAN di service).
export const responsGemini = (dalamKonteks, jawaban) => ({
  text: JSON.stringify({ dalam_konteks: dalamKonteks, jawaban }),
});

export const JAWABAN_HARGA = 'Harga Cuci Kering Setrika Rp8.000 per kg, estimasi 2 hari.';

// Membuat klien Gemini palsu, generateContent bisa diatur hasilnya per test.
export const buatKlienPalsu = (vi, hasil) => ({
  models: { generateContent: vi.fn().mockResolvedValue(hasil) },
});
