import { FixedClock, TEST_NOW } from '../../../../shared/testing/test-clock.js';
import type { CreateRefreshTokenData } from '../../domain/repositories/refresh-token.repository.js';
import { InMemoryRefreshTokenRepository } from '../../testing/in-memory-refresh-token.repository.js';
import { InMemoryRevokedAccessTokenRepository } from '../../testing/in-memory-revoked-access-token.repository.js';
import { RefreshFamilyRevoker } from './refresh-family-revoker.js';

describe('RefreshFamilyRevoker', () => {
  const later = new Date(TEST_NOW.getTime() + 300_000);

  let refreshTokens: InMemoryRefreshTokenRepository;
  let revokedTokens: InMemoryRevokedAccessTokenRepository;
  let revoker: RefreshFamilyRevoker;

  const refresh = (data: Partial<CreateRefreshTokenData> = {}) =>
    refreshTokens.create({
      realmId: 'shop-id',
      tokenHash: `hash-${refreshTokens.tokens.length + 1}`,
      familyId: 'family-1',
      clientId: 'web-id',
      userId: 'user-1',
      sessionId: 'session-1',
      scope: 'openid',
      expiresAt: later,
      ...data,
    });

  beforeEach(() => {
    refreshTokens = new InMemoryRefreshTokenRepository();
    revokedTokens = new InMemoryRevokedAccessTokenRepository();
    revoker = new RefreshFamilyRevoker(
      refreshTokens,
      revokedTokens,
      new FixedClock(),
    );
  });

  it('deletes every refresh token of the family and nothing else', async () => {
    await refresh();
    await refresh();
    await refresh({ familyId: 'family-2' });

    await revoker.revoke('family-1');

    expect(refreshTokens.tokens.map(({ familyId }) => familyId)).toEqual([
      'family-2',
    ]);
  });

  it('puts the access tokens issued with the family on the denylist', async () => {
    await refresh({ accessTokenId: 'jti-1', accessTokenExpiresAt: later });
    await refresh({ accessTokenId: 'jti-2', accessTokenExpiresAt: later });

    await revoker.revoke('family-1');

    expect(revokedTokens.revoked).toEqual([
      { jti: 'jti-1', realmId: 'shop-id', expiresAt: later },
      { jti: 'jti-2', realmId: 'shop-id', expiresAt: later },
    ]);
  });

  it('skips access tokens that already expired', async () => {
    await refresh({ accessTokenId: 'jti-1', accessTokenExpiresAt: TEST_NOW });

    await revoker.revoke('family-1');

    expect(revokedTokens.revoked).toEqual([]);
  });

  it('copes with refresh tokens stored before the link existed', async () => {
    await refresh();

    await revoker.revoke('family-1');

    expect(revokedTokens.revoked).toEqual([]);
    expect(refreshTokens.tokens).toEqual([]);
  });
});
