import { vi } from 'vitest';

// Objek res palsu untuk menguji controller & middleware secara terpisah.
export const buatRes = () => {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  res.send = vi.fn(() => res);
  res.set = vi.fn(() => res);
  res.render = vi.fn(() => res);
  res.on = vi.fn();
  return res;
};
