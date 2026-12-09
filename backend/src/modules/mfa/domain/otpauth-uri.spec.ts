import { otpauthUri } from './otpauth-uri.js';

describe('otpauthUri', () => {
  it('describes the secret the way authenticator apps read it', () => {
    expect(otpauthUri('Shop', 'ana', 'JBSWY3DPEHPK3PXP')).toBe(
      'otpauth://totp/Shop:ana?secret=JBSWY3DPEHPK3PXP&issuer=Shop&algorithm=SHA1&digits=6&period=30',
    );
  });

  it('escapes the issuer and the account', () => {
    expect(otpauthUri('My Shop', 'ana@shop.test', 'ABC')).toContain(
      'otpauth://totp/My%20Shop:ana%40shop.test?secret=ABC&issuer=My+Shop',
    );
  });
});
