import { FakePasswordHasher } from '../../../../shared/testing/fake-password-hasher.js';
import { SequentialSecretGenerator } from '../../../../shared/testing/sequential-secret-generator.js';
import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { LoginIdentifier } from '../../../realms/domain/login-identifier.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { InMemoryUserRepository } from '../../testing/in-memory-user.repository.js';
import { LoginAttempts } from './login-attempts.js';
import { PasswordAuthenticator } from './password-authenticator.js';

describe('PasswordAuthenticator', () => {
  const shop = aRealm({ name: 'shop' });
  const newsletter = aRealm({
    name: 'newsletter',
    loginIdentifier: LoginIdentifier.EMAIL,
  });
  const usernameOnly = aRealm({
    name: 'legacy',
    loginIdentifier: LoginIdentifier.USERNAME,
  });

  let users: InMemoryUserRepository;
  let hasher: FakePasswordHasher;
  let clock: ManualClock;
  let attempts: LoginAttempts;
  let authenticator: PasswordAuthenticator;

  const addUser = (realmId: string, username: string, email: string) =>
    users.create({
      realmId,
      username,
      email,
      emailVerified: false,
      passwordHash: 'hashed:right-password',
    });

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    hasher = new FakePasswordHasher();
    clock = new ManualClock();
    attempts = new LoginAttempts(users, clock);
    authenticator = new PasswordAuthenticator(
      users,
      hasher,
      new SequentialSecretGenerator(),
      attempts,
    );
    await addUser(shop.id, 'ana', 'ana@shop.example');
    await addUser(newsletter.id, 'bia@news.example', 'bia@news.example');
    await addUser(usernameOnly.id, 'carla', 'carla@legacy.example');
  });

  it.each([
    ['the username', shop, 'ana'],
    ['the email', shop, 'ana@shop.example'],
    ['a differently cased username', shop, 'ANA'],
    ['the identifier with spaces around it', shop, '  ana  '],
    ['the email in an EMAIL realm', newsletter, 'bia@news.example'],
    ['the username in a USERNAME realm', usernameOnly, 'carla'],
  ])('signs in with %s', async (_case, realm, identifier) => {
    await expect(
      authenticator.authenticate(realm, {
        identifier,
        password: 'right-password',
      }),
    ).resolves.not.toBeNull();
  });

  it('does not look emails up in a USERNAME realm', async () => {
    await expect(
      authenticator.authenticate(usernameOnly, {
        identifier: 'carla@legacy.example',
        password: 'right-password',
      }),
    ).resolves.toBeNull();
  });

  it('rejects a wrong password', async () => {
    await expect(
      authenticator.authenticate(shop, {
        identifier: 'ana',
        password: 'wrong-password',
      }),
    ).resolves.toBeNull();
  });

  it('rejects a disabled user even with the right password', async () => {
    await users.update(users.users[0].id, { enabled: false });

    await expect(
      authenticator.authenticate(shop, {
        identifier: 'ana',
        password: 'right-password',
      }),
    ).resolves.toBeNull();
  });

  it('still checks a password when the user does not exist', async () => {
    const verify = vi.spyOn(hasher, 'verify');

    await expect(
      authenticator.authenticate(shop, {
        identifier: 'ghost',
        password: 'whatever',
      }),
    ).resolves.toBeNull();
    expect(verify).toHaveBeenCalledOnce();
  });

  it('rejects an oversized password before hashing it', async () => {
    const verify = vi.spyOn(hasher, 'verify');

    await expect(
      authenticator.authenticate(shop, {
        identifier: 'ana',
        password: 'a'.repeat(257),
      }),
    ).resolves.toBeNull();
    expect(verify).not.toHaveBeenCalled();
  });

  it('rehashes the password when its hash is outdated', async () => {
    vi.spyOn(hasher, 'needsRehash').mockReturnValueOnce(true);
    hasher.hash.mockResolvedValueOnce('hashed-again');

    await authenticator.authenticate(shop, {
      identifier: 'ana',
      password: 'right-password',
    });

    expect(users.users[0].passwordHash).toBe('hashed-again');
  });

  describe('brute force protection', () => {
    const signIn = (password: string, realm = shop) =>
      authenticator.authenticate(realm, { identifier: 'ana', password });

    const failTimes = async (times: number, realm = shop) => {
      for (let attempt = 0; attempt < times; attempt++) {
        await signIn('wrong-password', realm);
      }
    };

    it('locks the user after the allowed failures, even with the right password', async () => {
      await failTimes(5);

      await expect(signIn('right-password')).resolves.toBeNull();
      expect(users.users[0].loginFailures).toBe(5);
    });

    it('still checks the password while the user is locked', async () => {
      await failTimes(5);
      const verify = vi.spyOn(hasher, 'verify');

      await signIn('right-password');

      expect(verify).toHaveBeenCalledOnce();
    });

    it('lets the user in again once the lockout is over', async () => {
      await failTimes(5);
      clock.advance(900);

      await expect(signIn('right-password')).resolves.not.toBeNull();
    });

    it('keeps counting failures until the whole sign-in finishes', async () => {
      await failTimes(4);
      await signIn('right-password');
      await failTimes(1);

      await expect(signIn('right-password')).resolves.toBeNull();
    });

    it('does not extend the lockout with failures made while locked', async () => {
      await failTimes(5);
      clock.advance(899);
      await failTimes(3);
      clock.advance(1);

      await expect(signIn('right-password')).resolves.not.toBeNull();
    });

    it('starts counting again after a successful sign-in', async () => {
      await failTimes(4);
      await attempts.succeeded((await signIn('right-password'))!);
      await failTimes(4);

      await expect(signIn('right-password')).resolves.not.toBeNull();
    });

    it('forgets failures older than the lockout duration', async () => {
      await failTimes(4);
      clock.advance(901);
      await failTimes(1);

      await expect(signIn('right-password')).resolves.not.toBeNull();
    });

    it('never locks users of a realm without brute force protection', async () => {
      const open = aRealm({ id: shop.id, bruteForceProtected: false });

      await failTimes(20, open);

      await expect(signIn('right-password', open)).resolves.not.toBeNull();
      expect(users.users[0].loginFailures).toBe(0);
    });
  });
});
