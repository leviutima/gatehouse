import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../../shared/infrastructure/config/env.schema.js';
import { FixedClock, TEST_NOW } from '../../../../shared/testing/test-clock.js';
import { ClientType } from '../../../clients/domain/client-type.js';
import { Client } from '../../../clients/domain/entities/client.entity.js';
import { GrantType } from '../../../clients/domain/grant-type.js';
import { DpopProofVerifier } from '../../../dpop/application/services/dpop-proof-verifier.js';
import { HmacDpopNonces } from '../../../dpop/infrastructure/crypto/hmac-dpop-nonces.js';
import { JoseDpopProofReader } from '../../../dpop/infrastructure/crypto/jose-dpop-proof-reader.js';
import { DpopTestKey } from '../../../dpop/testing/dpop-test-key.js';
import { InMemoryDpopProofReplayRepository } from '../../../dpop/testing/in-memory-dpop-proof-replay.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { OAuthError } from '../errors/oauth.error.js';
import { RealmIssuer } from '../realm-issuer.js';
import { DpopTokenBinder } from './dpop-token-binder.js';

class FakeRealmIssuer extends RealmIssuer {
  forRealm(realmName: string): string {
    return `https://auth.example.com/realms/${realmName}`;
  }

  realmNameOf(): string | null {
    return null;
  }
}

describe('DpopTokenBinder', () => {
  const realm = aRealm({ name: 'shop' });
  const tokenUrl =
    'https://auth.example.com/realms/shop/protocol/openid-connect/token';
  const clock = new FixedClock();
  const nonces = new HmacDpopNonces(
    new ConfigService<Env, true>({
      GATEHOUSE_KEY_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
    }),
    clock,
  );
  const binder = new DpopTokenBinder(
    new DpopProofVerifier(
      new JoseDpopProofReader(),
      nonces,
      new InMemoryDpopProofReplayRepository(),
      clock,
    ),
    new FakeRealmIssuer(),
  );
  let key: DpopTestKey;

  const client = (requireDpop = false) =>
    new Client({
      id: 'web-id',
      realmId: realm.id,
      clientId: 'web',
      name: 'Web',
      type: ClientType.PUBLIC,
      secretHash: null,
      redirectUris: ['https://app.example.com/callback'],
      grantTypes: [GrantType.AUTHORIZATION_CODE],
      enabled: true,
      requireDpop,
      createdAt: TEST_NOW,
      updatedAt: TEST_NOW,
    });

  beforeAll(async () => {
    key = await DpopTestKey.generate();
  });

  const proofFor = ({ url = tokenUrl, withNonce = true } = {}) =>
    key.proof({
      method: 'POST',
      url,
      nonce: withNonce ? nonces.issue() : undefined,
      issuedAt: TEST_NOW,
    });

  it('binds the token to the key of a valid proof', async () => {
    await expect(
      binder.bind({ realm, client: client(), proof: await proofFor() }),
    ).resolves.toBe(key.thumbprint);
  });

  it('issues a bearer token when no proof comes and none is required', async () => {
    await expect(
      binder.bind({ realm, client: client(), proof: undefined }),
    ).resolves.toBeUndefined();
  });

  it('refuses a client that must use DPoP but sent no proof', async () => {
    await expect(
      binder.bind({ realm, client: client(true), proof: undefined }),
    ).rejects.toMatchObject({ code: 'invalid_dpop_proof' });
  });

  it('refuses a proof made for another endpoint', async () => {
    await expect(
      binder.bind({
        realm,
        client: client(),
        proof: await proofFor({
          url: 'https://auth.example.com/realms/other/token',
        }),
      }),
    ).rejects.toBeInstanceOf(OAuthError);
  });

  it('asks for a nonce when the proof has none', async () => {
    await expect(
      binder.bind({
        realm,
        client: client(),
        proof: await proofFor({ withNonce: false }),
      }),
    ).rejects.toMatchObject({ code: 'use_dpop_nonce' });
  });
});
