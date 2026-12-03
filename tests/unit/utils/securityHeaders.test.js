import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { buatRes } from '../../setup/http-mocks.js';

const require = createRequire(import.meta.url);
const securityHeaders = require('../../../middlewares/securityHeaders');

const jalankan = () => {
  const res = { ...buatRes(), locals: {} };
  const next = vi.fn();
  securityHeaders({}, res, next);
  return { res, next, header: res.set.mock.calls[0][0] };
};

describe('middlewares/securityHeaders (Week 12)', () => {
  it('membuat nonce acak per request dan menyimpannya di res.locals', () => {
    const a = jalankan();
    const b = jalankan();
    expect(a.next).toHaveBeenCalledOnce();
    expect(a.res.locals.cspNonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(a.res.locals.cspNonce).not.toBe(b.res.locals.cspNonce);
  });

  it('CSP hanya mengizinkan script dengan nonce, dari domain sendiri, dan CDN Tailwind', () => {
    const { res, header } = jalankan();
    const csp = header['Content-Security-Policy'];
    expect(csp).toContain(`script-src 'self' 'nonce-${res.locals.cspNonce}' https://cdn.tailwindcss.com`);
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it('memasang header keamanan lain', () => {
    const { header } = jalankan();
    expect(header).toMatchObject({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
  });
});
