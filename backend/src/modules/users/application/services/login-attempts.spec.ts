import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { InMemoryUserRepository } from '../../testing/in-memory-user.repository.js';
import { LoginAttempts } from './login-attempts.js';

describe('LoginAttempts', () => {
  const shop = aRealm({ name: 'shop', maxLoginFailures: 2 });
  let users: InMemoryUserRepository;
  let clock: ManualClock;
  let attempts: LoginAttempts;

  const ana = async () => (await users.findById(shop.id, 'user-1'))!;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    clock = new ManualClock();
    attempts = new LoginAttempts(users, clock);
    await users.create({
      realmId: shop.id,
      username: 'ana',
      email: 'ana@shop.example',
      emailVerified: false,
      passwordHash: 'hash',
    });
  });

  it('locks the user once the failures reach the limit', async () => {
    await attempts.failed(shop, await ana());
    expect(attempts.isLocked(shop, await ana())).toBe(false);

    await attempts.failed(shop, await ana());

    expect(attempts.isLocked(shop, await ana())).toBe(true);
  });

  it('unlocks when the lockout is over', async () => {
    await attempts.failed(shop, await ana());
    await attempts.failed(shop, await ana());
    clock.advance(900);

    expect(attempts.isLocked(shop, await ana())).toBe(false);
  });

  it('forgets the failures after a finished sign-in', async () => {
    await attempts.failed(shop, await ana());

    await attempts.succeeded(await ana());

    expect((await ana()).loginFailures).toBe(0);
  });

  it('counts nothing in a realm without brute force protection', async () => {
    const open = aRealm({ id: shop.id, bruteForceProtected: false });

    await attempts.failed(open, await ana());

    expect((await ana()).loginFailures).toBe(0);
    expect(attempts.isLocked(open, await ana())).toBe(false);
  });
});
