import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../shared/infrastructure/config/env.schema.js';
import { FakeSecretHasher } from '../../../shared/testing/fake-secret-hasher.js';
import { SequentialSecretGenerator } from '../../../shared/testing/sequential-secret-generator.js';
import { FixedClock, TEST_NOW } from '../../../shared/testing/test-clock.js';
import { ClientType } from '../../clients/domain/client-type.js';
import { Client } from '../../clients/domain/entities/client.entity.js';
import { GrantType } from '../../clients/domain/grant-type.js';
import { InMemoryClientRepository } from '../../clients/testing/in-memory-client.repository.js';
import { InMemoryRealmRepository } from '../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../realms/testing/realm.fixture.js';
import { SessionManager } from '../../sessions/application/services/session-manager.js';
import { InMemorySessionRepository } from '../../sessions/testing/in-memory-session.repository.js';
import type { JwtClaims } from '../../signing-keys/application/jwt-signer.js';
import { SigningKey } from '../../signing-keys/domain/entities/signing-key.entity.js';
import { SigningKeyStatus } from '../../signing-keys/domain/signing-key-status.js';
import { JoseEs256KeyPairGenerator } from '../../signing-keys/infrastructure/crypto/jose-es256-key-pair-generator.js';
import { JoseJwtSigner } from '../../signing-keys/infrastructure/crypto/jose-jwt-signer.js';
import { JoseJwtVerifier } from '../../signing-keys/infrastructure/crypto/jose-jwt-verifier.js';
import { InMemorySigningKeyRepository } from '../../signing-keys/testing/in-memory-signing-key.repository.js';
import { InMemoryUserRepository } from '../../users/testing/in-memory-user.repository.js';
import { DpopProofVerifier } from '../../dpop/application/services/dpop-proof-verifier.js';
import { HmacDpopNonces } from '../../dpop/infrastructure/crypto/hmac-dpop-nonces.js';
import { JoseDpopProofReader } from '../../dpop/infrastructure/crypto/jose-dpop-proof-reader.js';
import { DpopTestKey } from '../../dpop/testing/dpop-test-key.js';
import { InMemoryDpopProofReplayRepository } from '../../dpop/testing/in-memory-dpop-proof-replay.repository.js';
import { AccessTokenActivity } from '../application/services/access-token-activity.js';
import { InMemoryRevokedAccessTokenRepository } from '../testing/in-memory-revoked-access-token.repository.js';
import { JwtAccessTokenReader } from './jwt-access-token-reader.js';
import { ConfigRealmIssuer } from './config-realm-issuer.js';
import { RealmAccessTokenVerifier } from './realm-access-token-verifier.js';

const now = TEST_NOW;
const nowSeconds = now.getTime() / 1000;

describe('RealmAccessTokenVerifier', () => {
  const generator = new JoseEs256KeyPairGenerator();
  const signer = new JoseJwtSigner();
  const realmIssuer = new ConfigRealmIssuer(
    new ConfigService<Env, true>({
      GATEHOUSE_ISSUER: 'https://auth.example.com',
    }),
  );
  const issuer = realmIssuer.forRealm('shop');
  const path = '/realms/shop/protocol/openid-connect/userinfo';
  const url = `https://auth.example.com${path}`;
  const nonces = new HmacDpopNonces(
    new ConfigService<Env, true>({
      GATEHOUSE_KEY_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
    }),
    new FixedClock(),
  );
  let key: DpopTestKey;

  beforeAll(async () => {
    key = await DpopTestKey.generate();
  });

  let realms: InMemoryRealmRepository;
  let keys: InMemorySigningKeyRepository;
  let clients: InMemoryClientRepository;
  let revokedTokens: InMemoryRevokedAccessTokenRepository;
  let verifier: RealmAccessTokenVerifier;

  const presented = (
    token: string,
    scheme: 'Bearer' | 'DPoP' = 'Bearer',
    dpopProof?: string,
  ) => verifier.verify({ scheme, token, dpopProof, method: 'GET', path });

  const bearer = async (token: string) => {
    const result = await presented(token);
    return result.valid ? result.principal : null;
  };

  const proofFor = (token: string, withKey = key) =>
    withKey.proof({
      method: 'GET',
      url,
      accessToken: token,
      nonce: nonces.issue(),
      issuedAt: now,
    });
  let privateKeys: Map<string, string>;

  async function addKey(
    id: string,
    realmId = 'shop-id',
    status: SigningKeyStatus = SigningKeyStatus.ACTIVE,
  ) {
    const { publicJwk, privateKeyPkcs8 } = await generator.generate();
    keys.keys.push(
      new SigningKey({
        id,
        realmId,
        algorithm: 'ES256',
        status,
        publicJwk,
        encryptedPrivateKey: 'unused',
        retireAt: null,
        createdAt: now,
        updatedAt: now,
      }),
    );
    privateKeys.set(id, privateKeyPkcs8);
  }

  const validClaims = (): JwtClaims => ({
    iss: issuer,
    aud: issuer,
    sub: 'client-uuid',
    client_id: 'billing',
    iat: nowSeconds,
    exp: nowSeconds + 300,
    jti: 'token-1',
  });

  function sign(
    claims: JwtClaims = validClaims(),
    {
      kid = 'key-1',
      signWith = kid,
      typ = 'at+jwt',
    }: { kid?: string; signWith?: string; typ?: string } = {},
  ) {
    return signer.sign({
      privateKeyPkcs8: privateKeys.get(signWith)!,
      algorithm: 'ES256',
      kid,
      typ,
      claims,
    });
  }

  beforeEach(async () => {
    realms = new InMemoryRealmRepository();
    keys = new InMemorySigningKeyRepository();
    privateKeys = new Map();
    clients = new InMemoryClientRepository([
      new Client({
        id: 'client-uuid',
        realmId: 'shop-id',
        clientId: 'billing',
        name: 'Billing',
        type: ClientType.CONFIDENTIAL,
        secretHash: 'hash',
        redirectUris: [],
        grantTypes: [GrantType.CLIENT_CREDENTIALS],
        enabled: true,
        createdAt: now,
        updatedAt: now,
      }),
    ]);
    const sessions = new InMemorySessionRepository();
    const users = new InMemoryUserRepository();
    const clock = new FixedClock();
    revokedTokens = new InMemoryRevokedAccessTokenRepository();
    verifier = new RealmAccessTokenVerifier(
      new JwtAccessTokenReader(
        realmIssuer,
        realms,
        keys,
        new JoseJwtVerifier(),
        clock,
      ),
      new AccessTokenActivity(
        clients,
        new SessionManager(
          sessions,
          users,
          new SequentialSecretGenerator(),
          new FakeSecretHasher(),
          clock,
        ),
        users,
        revokedTokens,
        clock,
      ),
      new DpopProofVerifier(
        new JoseDpopProofReader(),
        nonces,
        new InMemoryDpopProofReplayRepository(),
        clock,
      ),
      nonces,
      new ConfigService<Env, true>({
        GATEHOUSE_ISSUER: 'https://auth.example.com',
      }),
    );
    realms.realms.push(aRealm({ name: 'shop' }), aRealm({ name: 'other' }));
    await addKey('key-1');
  });

  it('turns a valid access token into the principal of its realm', async () => {
    await expect(bearer(await sign())).resolves.toEqual({
      subject: 'client-uuid',
      realm: 'shop',
      clientId: 'billing',
      scopes: [],
    });
  });

  it('reads the granted scopes of a user token', async () => {
    await expect(
      bearer(await sign({ ...validClaims(), scope: 'openid email' })),
    ).resolves.toMatchObject({ scopes: ['openid', 'email'] });
  });

  it('accepts a token signed by a passive key of the realm', async () => {
    await addKey('key-0', 'shop-id', SigningKeyStatus.PASSIVE);

    await expect(
      bearer(await sign(validClaims(), { kid: 'key-0' })),
    ).resolves.toMatchObject({ realm: 'shop' });
  });

  it('rejects a token signed by a key other than the one its kid names', async () => {
    await addKey('key-2');

    await expect(
      bearer(await sign(validClaims(), { signWith: 'key-2' })),
    ).resolves.toBeNull();
  });

  it('rejects a kid the realm does not publish', async () => {
    await addKey('other-key', 'other-id');

    await expect(
      bearer(await sign(validClaims(), { kid: 'other-key' })),
    ).resolves.toBeNull();
  });

  it('rejects a token of a disabled realm', async () => {
    realms.realms[0] = aRealm({ name: 'shop', enabled: false });

    await expect(bearer(await sign())).resolves.toBeNull();
  });

  it('rejects a token of an unknown realm', async () => {
    const ghost = realmIssuer.forRealm('ghost');

    await expect(
      bearer(await sign({ ...validClaims(), iss: ghost, aud: ghost })),
    ).resolves.toBeNull();
  });

  it('rejects an issuer outside Gatehouse', async () => {
    const foreign = 'https://evil.example.com/realms/shop';

    await expect(
      bearer(await sign({ ...validClaims(), iss: foreign, aud: foreign })),
    ).resolves.toBeNull();
  });

  it('rejects a token of another type', async () => {
    await expect(
      bearer(await sign(validClaims(), { typ: 'JWT' })),
    ).resolves.toBeNull();
  });

  it('rejects a token meant for another audience', async () => {
    await expect(
      bearer(
        await sign({ ...validClaims(), aud: realmIssuer.forRealm('other') }),
      ),
    ).resolves.toBeNull();
  });

  it('rejects an expired token', async () => {
    await expect(
      bearer(await sign({ ...validClaims(), exp: nowSeconds - 1 })),
    ).resolves.toBeNull();
  });

  it('rejects a token without client_id', async () => {
    const { client_id: _clientId, ...claims } = validClaims();

    await expect(bearer(await sign(claims))).resolves.toBeNull();
  });

  it('rejects a token of a disabled client', async () => {
    await clients.update('client-uuid', { enabled: false });

    await expect(bearer(await sign())).resolves.toBeNull();
  });

  it('rejects a token issued before the client revoked its tokens', async () => {
    await clients.update('client-uuid', {
      notBefore: new Date(now.getTime() + 1000),
    });

    await expect(bearer(await sign())).resolves.toBeNull();
  });

  it('rejects a token whose jti was revoked', async () => {
    await revokedTokens.revoke({
      jti: 'token-1',
      realmId: 'shop-id',
      expiresAt: new Date(now.getTime() + 300_000),
    });

    await expect(bearer(await sign())).resolves.toBeNull();
  });

  it('rejects a token without jti', async () => {
    const { jti: _jti, ...claims } = validClaims();

    await expect(bearer(await sign(claims))).resolves.toBeNull();
  });

  it('rejects a token without iat', async () => {
    const { iat: _iat, ...claims } = validClaims();

    await expect(bearer(await sign(claims))).resolves.toBeNull();
  });

  it('rejects a user token whose session has ended', async () => {
    await expect(
      bearer(await sign({ ...validClaims(), sub: 'user-1', sid: 'gone' })),
    ).resolves.toBeNull();
  });

  it('rejects a sid that is not a string', async () => {
    await expect(
      bearer(await sign({ ...validClaims(), sid: 42 })),
    ).resolves.toBeNull();
  });

  it('rejects something that is not a JWT', async () => {
    await expect(bearer('not-a-jwt')).resolves.toBeNull();
  });

  describe('with DPoP', () => {
    const bound = () =>
      sign({ ...validClaims(), cnf: { jkt: key.thumbprint } });

    it('accepts a bound token with a proof of its key', async () => {
      const token = await bound();

      const result = await presented(token, 'DPoP', await proofFor(token));
      expect(result).toMatchObject({
        valid: true,
        principal: { subject: 'client-uuid' },
        dpopNonce: expect.any(String),
      });
    });

    it('refuses a bound token presented as a bearer token', async () => {
      await expect(presented(await bound())).resolves.toMatchObject({
        valid: false,
        error: 'invalid_token',
      });
    });

    it('refuses a bound token without a proof', async () => {
      await expect(presented(await bound(), 'DPoP')).resolves.toMatchObject({
        valid: false,
        error: 'invalid_dpop_proof',
      });
    });

    it('refuses a proof signed by another key', async () => {
      const token = await bound();
      const thief = await DpopTestKey.generate();

      await expect(
        presented(token, 'DPoP', await proofFor(token, thief)),
      ).resolves.toMatchObject({ valid: false, error: 'invalid_dpop_proof' });
    });

    it('refuses a proof made for another access token', async () => {
      const token = await bound();
      const other = await sign({
        ...validClaims(),
        jti: 'token-2',
        cnf: { jkt: key.thumbprint },
      });

      await expect(
        presented(token, 'DPoP', await proofFor(other)),
      ).resolves.toMatchObject({ valid: false, error: 'invalid_dpop_proof' });
    });

    it('refuses an unbound token presented with the DPoP scheme', async () => {
      const token = await sign();

      await expect(
        presented(token, 'DPoP', await proofFor(token)),
      ).resolves.toMatchObject({ valid: false, error: 'invalid_token' });
    });

    it('refuses a token whose cnf claim is malformed', async () => {
      await expect(
        bearer(await sign({ ...validClaims(), cnf: { jkt: 42 } })),
      ).resolves.toBeNull();
    });
  });
});
