import { FakeSecretHasher } from '../../../../shared/testing/fake-secret-hasher.js';
import { SequentialSecretGenerator } from '../../../../shared/testing/sequential-secret-generator.js';
import {
  ManualClock,
  TEST_NOW,
} from '../../../../shared/testing/test-clock.js';
import { ClientType } from '../../../clients/domain/client-type.js';
import type { Client } from '../../../clients/domain/entities/client.entity.js';
import { GrantType } from '../../../clients/domain/grant-type.js';
import { InMemoryClientRepository } from '../../../clients/testing/in-memory-client.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { SessionManager } from '../../../sessions/application/services/session-manager.js';
import type { Session } from '../../../sessions/domain/entities/session.entity.js';
import { InMemorySessionRepository } from '../../../sessions/testing/in-memory-session.repository.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { InMemoryUserRepository } from '../../../users/testing/in-memory-user.repository.js';
import { InMemoryRevokedAccessTokenRepository } from '../../testing/in-memory-revoked-access-token.repository.js';
import { AccessTokenActivity } from './access-token-activity.js';

describe('AccessTokenActivity', () => {
  const shop = aRealm({ name: 'shop', sessionIdleTimeout: 1800 });
  const other = aRealm({ name: 'other' });

  let clients: InMemoryClientRepository;
  let sessions: InMemorySessionRepository;
  let users: InMemoryUserRepository;
  let revokedTokens: InMemoryRevokedAccessTokenRepository;
  let clock: ManualClock;
  let activity: AccessTokenActivity;
  let web: Client;
  let ana: User;
  let session: Session;

  beforeEach(async () => {
    clients = new InMemoryClientRepository();
    sessions = new InMemorySessionRepository();
    users = new InMemoryUserRepository();
    revokedTokens = new InMemoryRevokedAccessTokenRepository();
    clock = new ManualClock();
    activity = new AccessTokenActivity(
      clients,
      new SessionManager(
        sessions,
        users,
        new SequentialSecretGenerator('token'),
        new FakeSecretHasher(),
        clock,
      ),
      users,
      revokedTokens,
      clock,
    );
    web = await clients.create({
      realmId: shop.id,
      clientId: 'web',
      name: 'Web',
      type: ClientType.CONFIDENTIAL,
      secretHash: 'hash',
      redirectUris: ['https://app.example.com/callback'],
      grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.CLIENT_CREDENTIALS],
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
      expiresAt: new Date(TEST_NOW.getTime() + 7_200_000),
      amr: ['pwd'],
      ipAddress: null,
      userAgent: null,
    });
  });

  const userToken = () => ({
    realm: shop,
    tokenId: 'user-jti',
    clientId: 'web',
    subject: ana.id,
    issuedAt: TEST_NOW,
    sessionId: session.id,
  });

  const serviceToken = () => ({
    realm: shop,
    tokenId: 'service-jti',
    clientId: 'web',
    subject: web.id,
    issuedAt: TEST_NOW,
  });

  it('keeps a user token active while its client, session and user are', async () => {
    await expect(activity.isActive(userToken())).resolves.toBe(true);
  });

  it('keeps a service token active while its client is enabled', async () => {
    await expect(activity.isActive(serviceToken())).resolves.toBe(true);
  });

  it('drops every token of a disabled client', async () => {
    await clients.update(web.id, { enabled: false });

    await expect(activity.isActive(userToken())).resolves.toBe(false);
    await expect(activity.isActive(serviceToken())).resolves.toBe(false);
  });

  it('drops every token the client was issued before its not-before', async () => {
    await clients.update(web.id, {
      notBefore: new Date(TEST_NOW.getTime() + 1000),
    });

    await expect(activity.isActive(userToken())).resolves.toBe(false);
    await expect(activity.isActive(serviceToken())).resolves.toBe(false);
  });

  it('keeps the tokens the client was issued after its not-before', async () => {
    await clients.update(web.id, {
      notBefore: new Date(TEST_NOW.getTime() - 1000),
    });

    await expect(activity.isActive(userToken())).resolves.toBe(true);
    await expect(activity.isActive(serviceToken())).resolves.toBe(true);
  });

  it('drops a token whose jti was revoked, and only that one', async () => {
    await revokedTokens.revoke({
      jti: 'user-jti',
      realmId: shop.id,
      expiresAt: new Date(TEST_NOW.getTime() + 300_000),
    });

    await expect(activity.isActive(userToken())).resolves.toBe(false);
    await expect(activity.isActive(serviceToken())).resolves.toBe(true);
  });

  it('drops a token whose client is gone', async () => {
    await expect(
      activity.isActive({ ...serviceToken(), clientId: 'ghost' }),
    ).resolves.toBe(false);
  });

  it('drops a token whose client lives in another realm', async () => {
    await expect(
      activity.isActive({ ...serviceToken(), realm: other }),
    ).resolves.toBe(false);
  });

  it('drops a token without a session whose subject is not the client', async () => {
    await expect(
      activity.isActive({ ...serviceToken(), subject: ana.id }),
    ).resolves.toBe(false);
  });

  it('drops a user token once its session ends', async () => {
    await sessions.delete(session.id);

    await expect(activity.isActive(userToken())).resolves.toBe(false);
  });

  it('drops a user token once its session sits idle too long', async () => {
    clock.advance(1800);

    await expect(activity.isActive(userToken())).resolves.toBe(false);
  });

  it('drops a user token whose session belongs to someone else', async () => {
    await expect(
      activity.isActive({ ...userToken(), subject: 'someone-else' }),
    ).resolves.toBe(false);
  });

  it('drops a user token once the user is disabled', async () => {
    await users.update(ana.id, { enabled: false });

    await expect(activity.isActive(userToken())).resolves.toBe(false);
  });
});
