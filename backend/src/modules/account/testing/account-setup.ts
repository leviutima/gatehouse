import { FakeKeyEncryptor } from '../../../shared/testing/fake-key-encryptor.js';
import { FakePasswordHasher } from '../../../shared/testing/fake-password-hasher.js';
import { FakeSecretHasher } from '../../../shared/testing/fake-secret-hasher.js';
import { FakeTransactionManager } from '../../../shared/testing/fake-transaction-manager.js';
import { SequentialSecretGenerator } from '../../../shared/testing/sequential-secret-generator.js';
import { ManualClock } from '../../../shared/testing/test-clock.js';
import { SecondFactor } from '../../mfa/application/services/second-factor.js';
import { InMemoryRecoveryCodeRepository } from '../../mfa/testing/in-memory-recovery-code.repository.js';
import type { Realm } from '../../realms/domain/entities/realm.entity.js';
import { InMemoryRealmRepository } from '../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../realms/testing/realm.fixture.js';
import { InMemorySessionRepository } from '../../sessions/testing/in-memory-session.repository.js';
import { LoginAttempts } from '../../users/application/services/login-attempts.js';
import { PasswordAuthenticator } from '../../users/application/services/password-authenticator.js';
import { InMemoryUserRepository } from '../../users/testing/in-memory-user.repository.js';
import type { AccountHolder } from '../application/account-holder.js';
import { AccountFinder } from '../application/services/account-finder.js';
import { CurrentPassword } from '../application/services/current-password.js';
import { OtpSetupTokens } from '../application/services/otp-setup-tokens.js';

export const CURRENT_PASSWORD = 'current-password';

export async function accountSetup(realm: Realm = aRealm({ name: 'shop' })) {
  const clock = new ManualClock();
  const realms = new InMemoryRealmRepository([realm]);
  const users = new InMemoryUserRepository();
  const sessions = new InMemorySessionRepository();
  const passwordHasher = new FakePasswordHasher();
  const transactions = new FakeTransactionManager();
  const attempts = new LoginAttempts(users, clock);
  const finder = new AccountFinder(realms, users);
  const currentPassword = new CurrentPassword(
    new PasswordAuthenticator(
      users,
      passwordHasher,
      new SequentialSecretGenerator(),
      attempts,
    ),
    attempts,
  );
  const encryptor = new FakeKeyEncryptor();
  const secondFactor = new SecondFactor(
    users,
    new InMemoryRecoveryCodeRepository(),
    attempts,
    encryptor,
    new FakeSecretHasher(),
    transactions,
    clock,
  );

  const addUser = (username: string) =>
    users.create({
      realmId: realm.id,
      username,
      email: `${username}@shop.example`,
      emailVerified: true,
      passwordHash: `hashed:${CURRENT_PASSWORD}`,
    });
  const addSession = (userId: string, lifetimeSeconds = 3600) =>
    sessions.create({
      realmId: realm.id,
      userId,
      tokenHash: `hash-${sessions.sessions.length + 1}`,
      authTime: clock.now(),
      lastSeenAt: clock.now(),
      expiresAt: new Date(clock.now().getTime() + lifetimeSeconds * 1000),
      amr: ['pwd'],
      ipAddress: null,
      userAgent: null,
    });

  const ana = await addUser('ana');
  const session = await addSession(ana.id);
  const holder: AccountHolder = {
    realmName: realm.name,
    userId: ana.id,
    sessionId: session.id,
  };

  return {
    attempts,
    clock,
    currentPassword,
    finder,
    holder,
    passwordHasher,
    realm,
    secondFactor,
    sessions,
    setupTokens: new OtpSetupTokens(encryptor, clock),
    transactions,
    users,
    addUser,
    addSession,
    ana: async () => (await users.findById(realm.id, ana.id))!,
  };
}

export type AccountSetup = Awaited<ReturnType<typeof accountSetup>>;
