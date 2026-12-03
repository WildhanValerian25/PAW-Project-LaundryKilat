import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { sanitasiTeks, hapusTagHtml } = require('../../../utils/sanitize');

describe('utils/sanitize - sanitasiTeks (Week 12)', () => {
  it.each([
    ['   Rizki Ramadan   ', 'Rizki Ramadan'], // spasi depan & belakang
    ['Rizki    Ramadan', 'Rizki Ramadan'], // spasi berlebih di tengah
    ['<b>tes</b>', 'tes'], // tag HTML
    ['  <b>Cuci</b>   <i>Kilat</i> ', 'Cuci Kilat'],
    ['<script>alert(1)</script>Halo', 'alert(1)Halo'],
    ['<img src=x onerror=alert(1)>', ''],
    ['<scr<script>ipt>alert(1)</script>', 'alert(1)'], // tag yang sengaja dipecah
    ['Cuci <!-- komentar --> Kering', 'Cuci Kering'],
    ['halo\u0000\u0007 kilo', 'halo kilo'], // karakter kontrol
    ['baris1\n\tbaris2', 'baris1 baris2'],
  ])('sanitasiTeks(%j) -> %j', (input, hasil) => {
    expect(sanitasiTeks(input)).toBe(hasil);
  });

  it.each([
    ['harga < 10rb', 'harga < 10rb'], // "<" biasa bukan tag
    ['3 > 2', '3 > 2'],
    ["O'Brien & Sons", "O'Brien & Sons"],
    ['Cuci Kering Setrika', 'Cuci Kering Setrika'],
  ])('tidak mengubah makna input yang valid: %j', (input, hasil) => {
    expect(sanitasiTeks(input)).toBe(hasil);
  });

  it('barisBaru: true mempertahankan baris baru tetapi merapikan spasi', () => {
    expect(sanitasiTeks('  baris 1   \n\n\n\n   baris   2  ', { barisBaru: true })).toBe('baris 1\n\nbaris 2');
  });

  it('barisBaru: true menerima \\r\\n (Windows)', () => {
    expect(sanitasiTeks('a\r\nb', { barisBaru: true })).toBe('a\nb');
  });

  it.each([[null, ''], [undefined, ''], [123, '123']])('nilai non-string %j diubah menjadi teks', (input, hasil) => {
    expect(sanitasiTeks(input)).toBe(hasil);
  });

  it('hapusTagHtml hanya membuang tag, spasi tidak diubah', () => {
    expect(hapusTagHtml(' <b>a</b> ')).toBe(' a ');
  });
});
