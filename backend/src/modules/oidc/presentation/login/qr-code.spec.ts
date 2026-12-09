import { qrCodeSvg } from './qr-code.js';

describe('qrCodeSvg', () => {
  it('draws the code as an inline SVG with a quiet zone', () => {
    const svg = qrCodeSvg('otpauth://totp/Shop:ana?secret=ABC', 'QR code');

    expect(svg).toMatch(/^<svg class="qr" viewBox="0 0 (\d+) \1"/);
    expect(svg).toContain('aria-label="QR code"');
    expect(svg).toContain('<path fill="#000" d="M4 4h1v1h-1z');
  });

  it('draws a bigger code for longer text', () => {
    const size = (svg: string) => Number(/viewBox="0 0 (\d+)/.exec(svg)?.[1]);

    expect(size(qrCodeSvg('a'.repeat(200), 'QR'))).toBeGreaterThan(
      size(qrCodeSvg('a', 'QR')),
    );
  });
});
