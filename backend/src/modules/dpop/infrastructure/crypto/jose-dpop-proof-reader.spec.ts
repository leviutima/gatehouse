import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { DpopTestKey } from '../../testing/dpop-test-key.js';
import { JoseDpopProofReader } from './jose-dpop-proof-reader.js';

describe('JoseDpopProofReader', () => {
  const reader = new JoseDpopProofReader();
  const url =
    'https://auth.example.com/realms/shop/protocol/openid-connect/token';
  const issuedAt = new Date('2026-12-05T12:00:00Z');
  let key: DpopTestKey;

  beforeAll(async () => {
    key = await DpopTestKey.generate();
  });

  it('reads a signed proof and the thumbprint of its key', async () => {
    const proof = await key.proof({
      method: 'POST',
      url,
      issuedAt,
      jti: 'proof-1',
      nonce: 'nonce-1',
      accessToken: 'token',
    });

    await expect(reader.read(proof)).resolves.toEqual({
      jkt: key.thumbprint,
      jti: 'proof-1',
      htm: 'POST',
      htu: url,
      issuedAt,
      ath: expect.any(String),
      nonce: 'nonce-1',
    });
  });

  it('rejects a proof of another type', async () => {
    const proof = await key.proof({
      method: 'POST',
      url,
      header: { typ: 'JWT' },
    });

    await expect(reader.read(proof)).resolves.toBeNull();
  });

  it('rejects a proof signed by a key other than the one it carries', async () => {
    const other = await DpopTestKey.generate();
    const proof = await key.proof({
      method: 'POST',
      url,
      header: { jwk: other.publicJwk },
    });

    await expect(reader.read(proof)).resolves.toBeNull();
  });

  it('rejects a proof that carries a private key', async () => {
    const { privateKey } = await generateKeyPair('ES256', {
      extractable: true,
    });
    const privateJwk = await exportJWK(privateKey);
    const proof = await new SignJWT({ jti: 'x', htm: 'POST', htu: url, iat: 1 })
      .setProtectedHeader({ alg: 'ES256', typ: 'dpop+jwt', jwk: privateJwk })
      .sign(privateKey);

    await expect(reader.read(proof)).resolves.toBeNull();
  });

  it('rejects a key outside the ES256 curve', async () => {
    const { privateKey, publicKey } = await generateKeyPair('RS256', {
      extractable: true,
    });
    const proof = await new SignJWT({ jti: 'x', htm: 'POST', htu: url, iat: 1 })
      .setProtectedHeader({
        alg: 'RS256',
        typ: 'dpop+jwt',
        jwk: await exportJWK(publicKey),
      })
      .sign(privateKey);

    await expect(reader.read(proof)).resolves.toBeNull();
  });

  it.each(['jti', 'htm', 'htu', 'iat'])(
    'rejects a proof without %s',
    async (claim) => {
      const proof = await key.proof({
        method: 'POST',
        url,
        claims: { [claim]: undefined },
      });

      await expect(reader.read(proof)).resolves.toBeNull();
    },
  );

  it('rejects something that is not a JWT', async () => {
    await expect(reader.read('not-a-proof')).resolves.toBeNull();
  });
});
