import { FakeSecretHasher } from '../../../../shared/testing/fake-secret-hasher.js';
import { FixedClock, TEST_NOW } from '../../../../shared/testing/test-clock.js';
import { ClientAuthenticator } from '../../../clients/application/services/client-authenticator.js';
import { ClientType } from '../../../clients/domain/client-type.js';
import type { Client } from '../../../clients/domain/entities/client.entity.js';
import { GrantType } from '../../../clients/domain/grant-type.js';
import { InMemoryClientRepository } from '../../../clients/testing/in-memory-client.repository.js';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { InMemoryRealmRepository } from '../../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { InMemoryRefreshTokenRepository } from '../../testing/in-memory-refresh-token.repository.js';
import { InMemoryRevokedAccessTokenRepository } from '../../testing/in-memory-revoked-access-token.repository.js';
import { AccessTokenReader, ReadAccessToken } from '../access-token-reader.js';
import { OAuthError } from '../errors/oauth.error.js';
import { RefreshFamilyRevoker } from '../services/refresh-family-revoker.js';
import { RevokeTokenUseCase } from './revoke-token.use-case.js';

class FakeAccessTokenReader extends AccessTokenReader {
  readonly tokens = new Map<string, ReadAccessToken>();

  read(token: string): Promise<ReadAccessToken | null> {
    return Promise.resolve(this.tokens.get(token) ?? null);
  }
}

describe('RevokeTokenUseCase', () => {
  const shop = aRealm({ name: 'shop' });
  const other = aRealm({ name: 'other' });
  const expiresAt = new Date(TEST_NOW.getTime() + 300_000);

  let clients: InMemoryClientRepository;
  let refreshTokens: InMemoryRefreshTokenRepository;
  let revokedTokens: InMemoryRevokedAccessTokenRepository;
  let accessTokens: FakeAccessTokenReader;
  let revokeToken: RevokeTokenUseCase;
  let web: Client;
  let billing: Client;

  const webCredentials = { clientId: 'web', clientSecret: null };

  function accessToken(
    tokenId: string,
    overrides: Partial<ReadAccessToken> = {},
  ): string {
    accessTokens.tokens.set(tokenId, {
      realm: shop,
      tokenId,
      subject: 'user-1',
      clientId: 'web',
      issuedAt: TEST_NOW,
      expiresAt,
      scopes: ['openid'],
      sessionId: 'session-1',
      claims: {},
      ...overrides,
    });
    return tokenId;
  }

  async function refreshToken(
    token: string,
    { clientId = web.id, familyId = 'family-1', realmId = shop.id } = {},
  ): Promise<string> {
    await refreshTokens.create({
      realmId,
      tokenHash: `hashed:${token}`,
      familyId,
      clientId,
      userId: 'user-1',
      sessionId: 'session-1',
      scope: 'openid',
      expiresAt,
    });
    return token;
  }

  beforeEach(async () => {
    clients = new InMemoryClientRepository();
    refreshTokens = new InMemoryRefreshTokenRepository();
    revokedTokens = new InMemoryRevokedAccessTokenRepository();
    accessTokens = new FakeAccessTokenReader();
    const hasher = new FakeSecretHasher();
    revokeToken = new RevokeTokenUseCase(
      new InMemoryRealmRepository([shop, other]),
      new ClientAuthenticator(clients, hasher),
      refreshTokens,
      hasher,
      accessTokens,
      revokedTokens,
      new RefreshFamilyRevoker(refreshTokens, revokedTokens, new FixedClock()),
      new FixedClock(),
    );
    web = await clients.create({
      realmId: shop.id,
      clientId: 'web',
      name: 'Web',
      type: ClientType.PUBLIC,
      secretHash: null,
      redirectUris: ['https://app.example.com/callback'],
      grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.REFRESH_TOKEN],
    });
    billing = await clients.create({
      realmId: shop.id,
      clientId: 'billing',
      name: 'Billing',
      type: ClientType.CONFIDENTIAL,
      secretHash: 'hashed:billing-secret',
      redirectUris: [],
      grantTypes: [GrantType.CLIENT_CREDENTIALS],
    });
  });

  const revoke = (token: string | undefined, tokenTypeHint?: string) =>
    revokeToken.execute({
      realmName: 'shop',
      credentials: webCredentials,
      token,
      tokenTypeHint,
    });

  it('puts the jti of an access token on the denylist until it expires', async () => {
    await revoke(accessToken('jti-1'));

    expect(revokedTokens.revoked).toEqual([
      { jti: 'jti-1', realmId: shop.id, expiresAt },
    ]);
  });

  it('revokes the whole family of a refresh token', async () => {
    const token = await refreshToken('refresh-1');
    await refreshToken('refresh-2');
    await refreshToken('refresh-3', { familyId: 'family-2' });

    await revoke(token, 'refresh_token');

    expect(refreshTokens.tokens.map(({ familyId }) => familyId)).toEqual([
      'family-2',
    ]);
  });

  it('takes down the access tokens issued with the revoked family', async () => {
    await refreshTokens.create({
      realmId: shop.id,
      tokenHash: 'hashed:refresh-1',
      familyId: 'family-1',
      clientId: web.id,
      userId: 'user-1',
      sessionId: 'session-1',
      scope: 'openid',
      expiresAt,
      accessTokenId: 'jti-of-refresh-1',
      accessTokenExpiresAt: expiresAt,
    });

    await revoke('refresh-1', 'refresh_token');

    expect(revokedTokens.revoked).toEqual([
      { jti: 'jti-of-refresh-1', realmId: shop.id, expiresAt },
    ]);
  });

  it('finds a refresh token even when the hint says access token', async () => {
    const token = await refreshToken('refresh-1');

    await revoke(token, 'access_token');

    expect(refreshTokens.tokens).toEqual([]);
  });

  it('finds an access token even when the hint says refresh token', async () => {
    await revoke(accessToken('jti-1'), 'refresh_token');

    expect(revokedTokens.revoked).toHaveLength(1);
  });

  it('ignores a hint it does not know', async () => {
    await revoke(accessToken('jti-1'), 'id_token');

    expect(revokedTokens.revoked).toHaveLength(1);
  });

  it('lets a confidential client revoke its own tokens', async () => {
    await revokeToken.execute({
      realmName: 'shop',
      credentials: { clientId: 'billing', clientSecret: 'billing-secret' },
      token: accessToken('jti-1', { clientId: 'billing', subject: billing.id }),
      tokenTypeHint: undefined,
    });

    expect(revokedTokens.revoked).toHaveLength(1);
  });

  it('answers quietly without touching an access token of another client', async () => {
    await expect(
      revoke(accessToken('jti-1', { clientId: 'billing' })),
    ).resolves.toBeUndefined();

    expect(revokedTokens.revoked).toEqual([]);
  });

  it('answers quietly without touching a refresh token of another client', async () => {
    const token = await refreshToken('refresh-1', { clientId: billing.id });

    await expect(revoke(token)).resolves.toBeUndefined();

    expect(refreshTokens.tokens).toHaveLength(1);
  });

  it('ignores tokens of another realm', async () => {
    const access = accessToken('jti-1', { realm: other });
    const refresh = await refreshToken('refresh-1', { realmId: other.id });

    await revoke(access);
    await revoke(refresh);

    expect(revokedTokens.revoked).toEqual([]);
    expect(refreshTokens.tokens).toHaveLength(1);
  });

  it('answers quietly for a token it does not know', async () => {
    await expect(revoke('unknown')).resolves.toBeUndefined();
  });

  it('clears the denylist entries that already expired', async () => {
    await revokedTokens.revoke({
      jti: 'old',
      realmId: shop.id,
      expiresAt: TEST_NOW,
    });

    await revoke(accessToken('jti-1'));

    expect(revokedTokens.revoked.map(({ jti }) => jti)).toEqual(['jti-1']);
  });

  it('requires the token', async () => {
    await expect(revoke(undefined)).rejects.toEqual(
      OAuthError.invalidRequest('token is required'),
    );
  });

  it('rejects a client that fails authentication', async () => {
    await expect(
      revokeToken.execute({
        realmName: 'shop',
        credentials: { clientId: 'billing', clientSecret: 'wrong' },
        token: accessToken('jti-1', { clientId: 'billing' }),
        tokenTypeHint: undefined,
      }),
    ).rejects.toEqual(OAuthError.invalidClient());
    expect(revokedTokens.revoked).toEqual([]);
  });

  it('fails for an unknown realm', async () => {
    await expect(
      revokeToken.execute({
        realmName: 'ghost',
        credentials: webCredentials,
        token: 'anything',
        tokenTypeHint: undefined,
      }),
    ).rejects.toBeInstanceOf(RealmNotFoundError);
  });
});
