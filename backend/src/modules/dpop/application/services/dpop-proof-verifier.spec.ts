import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../../shared/infrastructure/config/env.schema.js';
import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { HmacDpopNonces } from '../../infrastructure/crypto/hmac-dpop-nonces.js';
import { JoseDpopProofReader } from '../../infrastructure/crypto/jose-dpop-proof-reader.js';
import { DpopTestKey } from '../../testing/dpop-test-key.js';
import { InMemoryDpopProofReplayRepository } from '../../testing/in-memory-dpop-proof-replay.repository.js';
import { DpopProofVerifier } from './dpop-proof-verifier.js';

describe('DpopProofVerifier', () => {
  const url = 'https://auth.example.com/admin/realms/shop';
  let clock: ManualClock;
  let nonces: HmacDpopNonces;
  let verifier: DpopProofVerifier;
  let key: DpopTestKey;

  beforeAll(async () => {
    key = await DpopTestKey.generate();
  });

  beforeEach(() => {
    clock = new ManualClock();
    nonces = new HmacDpopNonces(
      new ConfigService<Env, true>({
        GATEHOUSE_KEY_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
      }),
      clock,
    );
    verifier = new DpopProofVerifier(
      new JoseDpopProofReader(),
      nonces,
      new InMemoryDpopProofReplayRepository(),
      clock,
    );
  });

  const proof = (options: Partial<Parameters<DpopTestKey['proof']>[0]> = {}) =>
    key.proof({
      method: 'GET',
      url,
      nonce: nonces.issue(),
      issuedAt: clock.now(),
      ...options,
    });

  const check = async (
    options: Partial<Parameters<DpopTestKey['proof']>[0]> = {},
    request: { method?: string; url?: string; accessToken?: string } = {},
  ) =>
    verifier.verify({
      proof: await proof(options),
      method: request.method ?? 'GET',
      url: request.url ?? url,
      accessToken: request.accessToken,
    });

  it('accepts a fresh proof and returns the thumbprint of its key', async () => {
    await expect(check()).resolves.toEqual({
      valid: true,
      jkt: key.thumbprint,
    });
  });

  it('requires a proof', async () => {
    await expect(
      verifier.verify({ proof: undefined, method: 'GET', url }),
    ).resolves.toMatchObject({ valid: false, error: 'invalid_dpop_proof' });
  });

  it('rejects a proof made for another method', async () => {
    await expect(check({ method: 'POST' })).resolves.toMatchObject({
      valid: false,
      error: 'invalid_dpop_proof',
    });
  });

  it('rejects a proof made for another URL', async () => {
    await expect(
      check({ url: 'https://auth.example.com/admin/realms/other' }),
    ).resolves.toMatchObject({ valid: false, error: 'invalid_dpop_proof' });
  });

  it('ignores the query and the fragment when matching the URL', async () => {
    await expect(
      check({}, { url: `${url}?page=2#top` }),
    ).resolves.toMatchObject({ valid: true });
  });

  it('rejects a proof older than a minute', async () => {
    const issuedAt = clock.now();
    clock.advance(61);

    await expect(
      check({ issuedAt, nonce: nonces.issue() }),
    ).resolves.toMatchObject({ valid: false, error: 'invalid_dpop_proof' });
  });

  it('rejects a proof from the future', async () => {
    await expect(
      check({ issuedAt: new Date(clock.now().getTime() + 10_000) }),
    ).resolves.toMatchObject({ valid: false, error: 'invalid_dpop_proof' });
  });

  it('checks the access token hash when a token comes with the proof', async () => {
    await expect(
      check({ accessToken: 'token-1' }, { accessToken: 'token-1' }),
    ).resolves.toMatchObject({ valid: true });
    await expect(
      check({ accessToken: 'token-1' }, { accessToken: 'token-2' }),
    ).resolves.toMatchObject({ valid: false, error: 'invalid_dpop_proof' });
    await expect(check({}, { accessToken: 'token-1' })).resolves.toMatchObject({
      valid: false,
      error: 'invalid_dpop_proof',
    });
  });

  it('asks for a nonce when the proof has none', async () => {
    await expect(check({ nonce: undefined })).resolves.toMatchObject({
      valid: false,
      error: 'use_dpop_nonce',
    });
  });

  it('asks for a new nonce when the proof carries a stale one', async () => {
    const stale = nonces.issue();
    clock.advance(301);

    await expect(check({ nonce: stale })).resolves.toMatchObject({
      valid: false,
      error: 'use_dpop_nonce',
    });
  });

  it('rejects a proof used twice', async () => {
    const reused = await proof({ jti: 'proof-1' });

    await expect(
      verifier.verify({ proof: reused, method: 'GET', url }),
    ).resolves.toMatchObject({ valid: true });
    await expect(
      verifier.verify({ proof: reused, method: 'GET', url }),
    ).resolves.toMatchObject({ valid: false, error: 'invalid_dpop_proof' });
  });

  it('lets two keys use the same jti', async () => {
    const other = await DpopTestKey.generate();

    await expect(check({ jti: 'shared' })).resolves.toMatchObject({
      valid: true,
    });
    await expect(
      verifier.verify({
        proof: await other.proof({
          method: 'GET',
          url,
          nonce: nonces.issue(),
          issuedAt: clock.now(),
          jti: 'shared',
        }),
        method: 'GET',
        url,
      }),
    ).resolves.toMatchObject({ valid: true, jkt: other.thumbprint });
  });
});
