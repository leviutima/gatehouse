import { FakeSecretHasher } from '../../../../shared/testing/fake-secret-hasher.js';
import { SequentialSecretGenerator } from '../../../../shared/testing/sequential-secret-generator.js';
import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { User } from '../../../users/domain/entities/user.entity.js';
import { InMemoryLoginChallengeRepository } from '../../testing/in-memory-login-challenge.repository.js';
import { LoginChallenges } from './login-challenges.js';

describe('LoginChallenges', () => {
  const shop = aRealm({ id: 'realm-shop', name: 'shop' });
  const other = aRealm({ id: 'realm-other', name: 'other' });
  const ana = { id: 'user-1' } as User;

  let repository: InMemoryLoginChallengeRepository;
  let clock: ManualClock;
  let challenges: LoginChallenges;

  const start = () =>
    challenges.start({
      realm: shop,
      user: ana,
      clientId: 'client-1',
      pendingOtpSecret: null,
    });

  beforeEach(() => {
    repository = new InMemoryLoginChallengeRepository();
    clock = new ManualClock();
    challenges = new LoginChallenges(
      repository,
      new SequentialSecretGenerator(),
      new FakeSecretHasher(),
      clock,
    );
  });

  it('keeps only the hash of the token and lives five minutes', async () => {
    const { challenge, token } = await start();

    expect(challenge.tokenHash).toBe(`hashed:${token}`);
    expect(challenge.expiresAt).toEqual(
      new Date(clock.now().getTime() + 300_000),
    );
  });

  it('resumes the challenge from its token in the same realm', async () => {
    const { challenge, token } = await start();

    await expect(challenges.resume(shop, token)).resolves.toEqual(challenge);
    await expect(challenges.resume(other, token)).resolves.toBeNull();
    await expect(challenges.resume(shop, undefined)).resolves.toBeNull();
    await expect(challenges.resume(shop, 'unknown')).resolves.toBeNull();
  });

  it('drops the challenge once it expires', async () => {
    const { token } = await start();
    clock.advance(300);

    await expect(challenges.resume(shop, token)).resolves.toBeNull();
    expect(repository.challenges).toHaveLength(0);
  });

  it('ends the challenge after five wrong codes', async () => {
    const { challenge, token } = await start();

    for (let attempt = 1; attempt < 5; attempt++) {
      await expect(challenges.failedAttempt(challenge)).resolves.toBe(true);
    }
    await expect(challenges.failedAttempt(challenge)).resolves.toBe(false);

    await expect(challenges.resume(shop, token)).resolves.toBeNull();
  });

  it('cleans up expired challenges when a new one starts', async () => {
    await start();
    clock.advance(300);

    await start();

    expect(repository.challenges).toHaveLength(1);
  });
});
