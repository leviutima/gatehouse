import { SigningKeyStatus } from '../signing-key-status.js';
import { SigningKey, SigningKeyProps } from './signing-key.entity.js';

function signingKey(overrides: Partial<SigningKeyProps> = {}): SigningKey {
  return new SigningKey({
    id: 'key-1',
    realmId: 'realm-1',
    algorithm: 'ES256',
    status: SigningKeyStatus.ACTIVE,
    publicJwk: { kty: 'EC', crv: 'P-256', x: 'x-coord', y: 'y-coord' },
    encryptedPrivateKey: 'v1.iv.tag.ciphertext',
    retireAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

describe('SigningKey', () => {
  it('knows whether it is the active key', () => {
    expect(signingKey().isActive).toBe(true);
    expect(signingKey({ status: SigningKeyStatus.PASSIVE }).isActive).toBe(
      false,
    );
  });

  it('stays published until it retires', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    const passive = (retireAt: Date | null) =>
      signingKey({ status: SigningKeyStatus.PASSIVE, retireAt });

    expect(signingKey().isPublishedAt(now)).toBe(true);
    expect(passive(new Date('2026-12-09T12:05:00Z')).isPublishedAt(now)).toBe(
      true,
    );
    expect(passive(now).isPublishedAt(now)).toBe(false);
  });

  it('is due for rotation once the realm interval has passed', () => {
    const key = signingKey({ createdAt: new Date('2026-12-01T00:00:00Z') });

    expect(key.isDueForRotation(8, new Date('2026-12-08T23:59:59Z'))).toBe(
      false,
    );
    expect(key.isDueForRotation(8, new Date('2026-12-09T00:00:00Z'))).toBe(
      true,
    );
    expect(key.isDueForRotation(null, new Date('2027-12-01T00:00:00Z'))).toBe(
      false,
    );
    expect(
      signingKey({
        createdAt: key.createdAt,
        status: SigningKeyStatus.PASSIVE,
      }).isDueForRotation(8, new Date('2027-01-01T00:00:00Z')),
    ).toBe(false);
  });

  it('uses its id as kid', () => {
    expect(signingKey().kid).toBe('key-1');
  });

  it('publishes only the public JWK members plus kid, alg and use', () => {
    const jwk = signingKey({
      publicJwk: {
        kty: 'EC',
        crv: 'P-256',
        x: 'x-coord',
        y: 'y-coord',
        d: 'private-scalar',
      } as SigningKeyProps['publicJwk'],
    }).toPublishedJwk();

    expect(jwk).toEqual({
      kty: 'EC',
      crv: 'P-256',
      x: 'x-coord',
      y: 'y-coord',
      kid: 'key-1',
      alg: 'ES256',
      use: 'sig',
    });
  });
});
