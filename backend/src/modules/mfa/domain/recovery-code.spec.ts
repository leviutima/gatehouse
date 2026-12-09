import {
  normalizeRecoveryCode,
  recoveryCodeFromBytes,
  RECOVERY_CODE_BYTES,
} from './recovery-code.js';

describe('recovery codes', () => {
  const bytes = Buffer.alloc(RECOVERY_CODE_BYTES, 0xab);

  it('shows 80 random bits as four readable groups', () => {
    expect(recoveryCodeFromBytes(bytes)).toMatch(
      /^[a-z2-7]{4}-[a-z2-7]{4}-[a-z2-7]{4}-[a-z2-7]{4}$/,
    );
  });

  it('accepts the code typed with any case, spaces or hyphens', () => {
    const code = recoveryCodeFromBytes(bytes);
    const expected = code.replaceAll('-', '').toUpperCase();

    expect(normalizeRecoveryCode(code)).toBe(expected);
    expect(
      normalizeRecoveryCode(` ${code.toUpperCase().replaceAll('-', ' ')} `),
    ).toBe(expected);
  });

  it.each(['', '123456', 'abcd-efgh-ijkl', 'abcd-efgh-ijkl-mno1'])(
    'rejects %j',
    (input) => {
      expect(normalizeRecoveryCode(input)).toBeNull();
    },
  );
});
