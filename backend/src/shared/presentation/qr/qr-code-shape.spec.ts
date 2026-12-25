import { qrCodeShape } from './qr-code-shape.js';

describe('qrCodeShape', () => {
  it('draws the code as a path that leaves a quiet zone', () => {
    const { size, path } = qrCodeShape('otpauth://totp/Shop:ana?secret=ABC');
    const columns = [...path.matchAll(/M(\d+) /g)].map(([, x]) => Number(x));

    expect(path.startsWith('M4 4h1v1h-1z')).toBe(true);
    expect(Math.min(...columns)).toBe(4);
    expect(Math.max(...columns)).toBeLessThan(size - 4);
  });
});
