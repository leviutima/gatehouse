import { FakeSecretHasher } from '../../../../shared/testing/fake-secret-hasher.js';
import { SequentialSecretGenerator } from '../../../../shared/testing/sequential-secret-generator.js';
import { FixedClock, TEST_NOW } from '../../../../shared/testing/test-clock.js';
import {
  ClientAuthenticator,
  ClientCredentials,
} from '../../../clients/application/services/client-authenticator.js';
import { ClientType } from '../../../clients/domain/client-type.js';
import type { Client } from '../../../clients/domain/entities/client.entity.js';
import { GrantType } from '../../../clients/domain/grant-type.js';
import { InMemoryClientRepository } from '../../../clients/testing/in-memory-client.repository.js';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { InMemoryRealmRepository } from '../../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { SessionManager } from '../../../sessions/application/services/session-manager.js';
import type { Session } from '../../../sessions/domain/entities/session.entity.js';
import { InMemorySessionRepository } from '../../../sessions/testing/in-memory-session.repository.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { InMemoryUserRepository } from '../../../users/testing/in-memory-user.repository.js';
import { InMemoryRevokedAccessTokenRepository } from '../../testing/in-memory-revoked-access-token.repository.js';
import { AccessTokenReader, ReadAccessToken } from '../access-token-reader.js';
import { OAuthError } from '../errors/oauth.error.js';
import { AccessTokenActivity } from '../services/access-token-activity.js';
import { IntrospectTokenUseCase } from './introspect-token.use-case.js';

class FakeAccessTokenReader extends AccessTokenReader {
  readonly tokens = new Map<string, ReadAccessToken>();

  read(token: string): Promise<ReadAccessToken | null> {
    return Promise.resolve(this.tokens.get(token) ?? null);
  }
}

describe('IntrospectTokenUseCase', () => {
  const shop = aRealm({ name: 'shop' });
  const other = aRealm({ name: 'other' });
  const iat = TEST_NOW.getTime() / 1000;

  let clients: InMemoryClientRepository;
  let users: InMemoryUserRepository;
  let revokedTokens: InMemoryRevokedAccessTokenRepository;
  let accessTokens: FakeAccessTokenReader;
  let introspect: IntrospectTokenUseCase;
  let web: Client;
  let ana: User;
  let session: Session;

  const api = { clientId: 'api', clientSecret: 'api-secret' };

  function userToken(overrides: Partial<ReadAccessToken> = {}): string {
    const claims = {
      iss: 'https://auth.example.com/realms/shop',
      sub: ana.id,
      aud: 'https://auth.example.com/realms/shop',
      client_id: 'web',
      iat,
      exp: iat + 300,
      jti: 'user-jti',
      scope: 'openid profile',
      sid: session.id,
      realm_access: { roles: ['buyer'] },
    };
    accessTokens.tokens.set('user-token', {
      realm: shop,
      tokenId: 'user-jti',
      subject: ana.id,
      clientId: 'web',
      issuedAt: TEST_NOW,
      expiresAt: new Date((iat + 300) * 1000),
      scopes: ['openid', 'profile'],
      sessionId: session.id,
      claims,
      ...overrides,
    });
    return 'user-token';
  }

  function serviceToken(): string {
    accessTokens.tokens.set('service-token', {
      realm: shop,
      tokenId: 'service-jti',
      subject: web.id,
      clientId: 'web',
      issuedAt: TEST_NOW,
      expiresAt: new Date((iat + 300) * 1000),
      scopes: [],
      claims: { sub: web.id, client_id: 'web', jti: 'service-jti' },
    });
    return 'service-token';
  }

  beforeEach(async () => {
    const realms = new InMemoryRealmRepository([shop, other]);
    clients = new InMemoryClientRepository();
    users = new InMemoryUserRepository();
    revokedTokens = new InMemoryRevokedAccessTokenRepository();
    accessTokens = new FakeAccessTokenReader();
    const sessions = new InMemorySessionRepository();
    const hasher = new FakeSecretHasher();
    const clock = new FixedClock();
    introspect = new IntrospectTokenUseCase(
      realms,
      new ClientAuthenticator(clients, hasher),
      accessTokens,
      new AccessTokenActivity(
        clients,
        new SessionManager(
          sessions,
          users,
          new SequentialSecretGenerator(),
          hasher,
          clock,
        ),
        users,
        revokedTokens,
        clock,
      ),
      users,
    );

    web = await clients.create({
      realmId: shop.id,
      clientId: 'web',
      name: 'Web',
      type: ClientType.CONFIDENTIAL,
      secretHash: 'hashed:web-secret',
      redirectUris: ['https://app.example.com/callback'],
      grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.CLIENT_CREDENTIALS],
    });
    await clients.create({
      realmId: shop.id,
      clientId: 'api',
      name: 'API',
      type: ClientType.CONFIDENTIAL,
      secretHash: 'hashed:api-secret',
      redirectUris: [],
      grantTypes: [GrantType.CLIENT_CREDENTIALS],
    });
    await clients.create({
      realmId: shop.id,
      clientId: 'spa',
      name: 'SPA',
      type: ClientType.PUBLIC,
      secretHash: null,
      redirectUris: ['https://spa.example.com/callback'],
      grantTypes: [GrantType.AUTHORIZATION_CODE],
    });
    ana = await users.create({
      realmId: shop.id,
      username: 'ana',
      email: 'ana@shop.example',
      emailVerified: true,
      passwordHash: 'hash',
    });
    session = await sessions.create({
      realmId: shop.id,
      userId: ana.id,
      tokenHash: 'session-hash',
      authTime: TEST_NOW,
      lastSeenAt: TEST_NOW,
      expiresAt: new Date(TEST_NOW.getTime() + 3_600_000),
      amr: ['pwd'],
      ipAddress: null,
      userAgent: null,
    });
  });

  const run = (
    token: string | undefined,
    credentials: ClientCredentials = api,
  ) => introspect.execute({ realmName: 'shop', credentials, token });

  it('describes an active user token issued to another client', async () => {
    await expect(run(userToken())).resolves.toEqual({
      active: true,
      token_type: 'Bearer',
      username: 'ana',
      iss: 'https://auth.example.com/realms/shop',
      sub: ana.id,
      aud: 'https://auth.example.com/realms/shop',
      client_id: 'web',
      iat,
      exp: iat + 300,
      jti: 'user-jti',
      scope: 'openid profile',
      sid: session.id,
      realm_access: { roles: ['buyer'] },
    });
  });

  it('describes a DPoP-bound token with its key', async () => {
    const result = await run(
      userToken({
        dpopJkt: 'thumbprint-1',
        claims: { sub: ana.id, client_id: 'web', cnf: { jkt: 'thumbprint-1' } },
      }),
    );

    expect(result).toMatchObject({
      active: true,
      token_type: 'DPoP',
      cnf: { jkt: 'thumbprint-1' },
    });
  });

  it('describes an active service token without a username', async () => {
    const result = await run(serviceToken());

    expect(result).toMatchObject({ active: true, client_id: 'web' });
    expect(result).not.toHaveProperty('username');
  });

  it('reports a revoked token as inactive and nothing more', async () => {
    await revokedTokens.revoke({
      jti: 'user-jti',
      realmId: shop.id,
      expiresAt: new Date((iat + 300) * 1000),
    });

    await expect(run(userToken())).resolves.toEqual({ active: false });
  });

  it('reports a token whose client was disabled as inactive', async () => {
    await clients.update(web.id, { enabled: false });

    await expect(run(serviceToken())).resolves.toEqual({ active: false });
  });

  it('reports a token of another realm as inactive', async () => {
    await expect(run(userToken({ realm: other }))).resolves.toEqual({
      active: false,
    });
  });

  it('reports something it cannot read as inactive', async () => {
    await expect(run('garbage')).resolves.toEqual({ active: false });
  });

  it('refuses a public client, which cannot prove who it is', async () => {
    await expect(
      run(userToken(), { clientId: 'spa', clientSecret: null }),
    ).rejects.toEqual(OAuthError.invalidClient());
  });

  it('refuses a client with the wrong secret', async () => {
    await expect(
      run(userToken(), { clientId: 'api', clientSecret: 'wrong' }),
    ).rejects.toEqual(OAuthError.invalidClient());
  });

  it('requires the token', async () => {
    await expect(run(undefined)).rejects.toEqual(
      OAuthError.invalidRequest('token is required'),
    );
  });

  it('fails for an unknown realm', async () => {
    await expect(
      introspect.execute({
        realmName: 'ghost',
        credentials: api,
        token: 'anything',
      }),
    ).rejects.toBeInstanceOf(RealmNotFoundError);
  });
});
