import { matchingTotpStep, totpCode, totpStep } from './totp.js';

const RFC_SECRET = Buffer.from('12345678901234567890');

describe('TOTP', () => {
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1111111111, '050471'],
    [1234567890, '005924'],
    [2000000000, '279037'],
  ])('matches the RFC 6238 SHA-1 vector at %i seconds', (seconds, code) => {
    expect(totpCode(RFC_SECRET, totpStep(new Date(seconds * 1000)))).toBe(code);
  });

  it('accepts the current code and the ones next to it, and says which step matched', () => {
    const now = new Date(1111111111 * 1000);
    const step = totpStep(now);

    expect(matchingTotpStep(RFC_SECRET, totpCode(RFC_SECRET, step), now)).toBe(
      step,
    );
    expect(
      matchingTotpStep(RFC_SECRET, totpCode(RFC_SECRET, step - 1), now),
    ).toBe(step - 1);
    expect(
      matchingTotpStep(RFC_SECRET, totpCode(RFC_SECRET, step + 1), now),
    ).toBe(step + 1);
  });

  it('rejects codes from further away', () => {
    const now = new Date(1111111111 * 1000);
    const step = totpStep(now);

    expect(
      matchingTotpStep(RFC_SECRET, totpCode(RFC_SECRET, step - 2), now),
    ).toBeNull();
    expect(
      matchingTotpStep(RFC_SECRET, totpCode(RFC_SECRET, step + 2), now),
    ).toBeNull();
  });

  it.each(['', '12345', '1234567', '12 345', 'abcdef'])(
    'rejects %j without computing anything',
    (code) => {
      expect(matchingTotpStep(RFC_SECRET, code, new Date())).toBeNull();
    },
  );
});
