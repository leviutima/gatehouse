import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { InMemoryClientRepository } from '../../../clients/testing/in-memory-client.repository.js';
import { InMemoryRealmRepository } from '../../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { InMemoryRoleRepository } from '../../../roles/testing/in-memory-role.repository.js';
import { SessionNotFoundError } from '../../../sessions/domain/errors/session-not-found.error.js';
import { InMemorySessionRepository } from '../../../sessions/testing/in-memory-session.repository.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { UserNotFoundError } from '../../../users/domain/errors/user-not-found.error.js';
import { InMemoryUserRepository } from '../../../users/testing/in-memory-user.repository.js';
import { RealmResourceFinder } from '../services/realm-resource-finder.js';
import { EndAllUserSessionsUseCase } from './end-all-user-sessions.use-case.js';
import { EndUserSessionUseCase } from './end-user-session.use-case.js';
import { ListUserSessionsUseCase } from './list-user-sessions.use-case.js';

describe('user sessions', () => {
  const shop = aRealm({
    id: 'shop-id',
    name: 'shop',
    sessionIdleTimeout: 1800,
    sessionMaxLifespan: 36000,
  });
  let clock: ManualClock;
  let sessions: InMemorySessionRepository;
  let users: InMemoryUserRepository;
  let ana: User;
  let bob: User;
  let list: ListUserSessionsUseCase;
  let end: EndUserSessionUseCase;
  let endAll: EndAllUserSessionsUseCase;

  const startSession = (user: User, ipAddress = '203.0.113.7') => {
    const now = clock.now();
    return sessions.create({
      realmId: shop.id,
      userId: user.id,
      tokenHash: `hash-${sessions.sessions.length}`,
      authTime: now,
      lastSeenAt: now,
      expiresAt: new Date(now.getTime() + 36000 * 1000),
      amr: ['pwd'],
      ipAddress,
      userAgent: 'Mozilla/5.0',
    });
  };

  beforeEach(async () => {
    clock = new ManualClock();
    sessions = new InMemorySessionRepository();
    const realms = new InMemoryRealmRepository([shop]);
    users = new InMemoryUserRepository();
    const finder = new RealmResourceFinder(
      realms,
      users,
      new InMemoryRoleRepository(realms, users),
      new InMemoryClientRepository(),
    );
    list = new ListUserSessionsUseCase(finder, sessions, clock);
    end = new EndUserSessionUseCase(finder, sessions);
    endAll = new EndAllUserSessionsUseCase(finder, sessions);
    const newUser = (username: string) =>
      users.create({
        realmId: shop.id,
        username,
        email: `${username}@shop.example`,
        emailVerified: false,
        passwordHash: 'hash',
      });
    ana = await newUser('ana');
    bob = await newUser('bob');
  });

  it('lists the live sessions of the user with the clients used in them', async () => {
    const laptop = await startSession(ana);
    sessions.clientIdsBySession.set(laptop.id, ['admin-console', 'web']);
    await startSession(bob);

    await expect(
      list.execute({ realmName: 'shop', userId: ana.id }),
    ).resolves.toEqual([
      { session: laptop, clientIds: ['admin-console', 'web'] },
    ]);
  });

  it('leaves out sessions that went idle', async () => {
    await startSession(ana);
    clock.advance(1800);

    await expect(
      list.execute({ realmName: 'shop', userId: ana.id }),
    ).resolves.toEqual([]);
  });

  it('ends one session and keeps the others', async () => {
    const laptop = await startSession(ana);
    const phone = await startSession(ana, '198.51.100.4');

    await end.execute({
      realmName: 'shop',
      userId: ana.id,
      sessionId: laptop.id,
    });

    expect(sessions.sessions).toEqual([phone]);
  });

  it('does not end a session of another user', async () => {
    const bobs = await startSession(bob);

    await expect(
      end.execute({ realmName: 'shop', userId: ana.id, sessionId: bobs.id }),
    ).rejects.toBeInstanceOf(SessionNotFoundError);
    expect(sessions.sessions).toEqual([bobs]);
  });

  it('ends every session of the user only', async () => {
    await startSession(ana);
    await startSession(ana);
    const bobs = await startSession(bob);

    await endAll.execute({ realmName: 'shop', userId: ana.id });

    expect(sessions.sessions).toEqual([bobs]);
  });

  it('reports an unknown user', async () => {
    await expect(
      list.execute({ realmName: 'shop', userId: 'missing' }),
    ).rejects.toBeInstanceOf(UserNotFoundError);
  });
});
