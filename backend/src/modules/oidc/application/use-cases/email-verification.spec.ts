import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../../shared/infrastructure/config/env.schema.js';
import { FakeSecretHasher } from '../../../../shared/testing/fake-secret-hasher.js';
import { FakeTransactionManager } from '../../../../shared/testing/fake-transaction-manager.js';
import { SequentialSecretGenerator } from '../../../../shared/testing/sequential-secret-generator.js';
import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { InMemoryEmailVerificationTokenRepository } from '../../../email-verification/testing/in-memory-email-verification-token.repository.js';
import { InMemoryRealmRepository } from '../../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { InMemoryUserRepository } from '../../../users/testing/in-memory-user.repository.js';
import { ConfigRealmIssuer } from '../../infrastructure/config-realm-issuer.js';
import { FakeEmailVerificationMailer } from '../../testing/fake-email-verification-mailer.js';
import {
  EMAIL_VERIFICATION_COOLDOWN_SECONDS,
  EMAIL_VERIFICATION_LIFETIME_HOURS,
  SendEmailVerificationUseCase,
} from './send-email-verification.use-case.js';
import { VerifyEmailUseCase } from './verify-email.use-case.js';

const returnTo = '/realms/shop/protocol/openid-connect/auth?client_id=web';

describe('Email verification', () => {
  const shop = aRealm({ name: 'shop', displayName: 'Shop' });
  let users: InMemoryUserRepository;
  let tokens: InMemoryEmailVerificationTokenRepository;
  let mailer: FakeEmailVerificationMailer;
  let clock: ManualClock;
  let sendVerification: SendEmailVerificationUseCase;
  let verifyEmail: VerifyEmailUseCase;
  let ana: User;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    tokens = new InMemoryEmailVerificationTokenRepository();
    mailer = new FakeEmailVerificationMailer();
    clock = new ManualClock();
    const hasher = new FakeSecretHasher();
    ana = await users.create({
      realmId: shop.id,
      username: 'ana',
      email: 'ana@shop.example',
      emailVerified: false,
      passwordHash: 'hash',
    });
    sendVerification = new SendEmailVerificationUseCase(
      tokens,
      mailer,
      new ConfigRealmIssuer(
        new ConfigService<Env, true>({
          GATEHOUSE_ISSUER: 'https://auth.example.com',
        }),
      ),
      new SequentialSecretGenerator('token'),
      hasher,
      clock,
    );
    verifyEmail = new VerifyEmailUseCase(
      new InMemoryRealmRepository([shop, aRealm({ name: 'other' })]),
      users,
      tokens,
      hasher,
      new FakeTransactionManager(),
      clock,
    );
  });

  const send = () =>
    sendVerification.execute({
      realm: shop,
      user: ana,
      returnTo,
      locale: 'en',
    });
  const verify = (token = 'token-1', realmName = 'shop') =>
    verifyEmail.execute({ realmName, token });
  const isVerified = async () =>
    (await users.findById(shop.id, ana.id))!.emailVerified;

  it('emails a link, keeping only its hash', async () => {
    await send();

    expect(mailer.sent).toEqual([
      {
        to: 'ana@shop.example',
        locale: 'en',
        realmDisplayName: 'Shop',
        username: 'ana',
        link: 'https://auth.example.com/realms/shop/protocol/openid-connect/verify-email?token=token-1&ui_locales=en',
        lifetimeHours: 24,
      },
    ]);
    expect(tokens.tokens[0].tokenHash).toBe('hashed:token-1');
  });

  it('sends one email per minute, keeping the first link valid', async () => {
    await send();
    clock.advance(EMAIL_VERIFICATION_COOLDOWN_SECONDS - 1);
    await send();
    expect(mailer.sent).toHaveLength(1);

    clock.advance(1);
    await send();
    expect(mailer.sent).toHaveLength(2);
    expect(await verify('token-1')).toEqual({ kind: 'invalid' });
  });

  it('verifies the email once', async () => {
    await send();
    await expect(
      verifyEmail.check({ realmName: 'shop', token: 'token-1' }),
    ).resolves.toMatchObject({ kind: 'valid', email: 'ana@shop.example' });
    expect(await isVerified()).toBe(false);

    expect(await verify()).toMatchObject({ kind: 'done', returnTo });
    expect(await isVerified()).toBe(true);
    expect(await verify()).toEqual({ kind: 'invalid' });
  });

  it.each([
    ['an unknown token', 'token-9', 'shop'],
    ['an empty token', '', 'shop'],
    ['another realm', 'token-1', 'other'],
    ['an unknown realm', 'token-1', 'nowhere'],
  ])('refuses %s', async (_case, token, realmName) => {
    await send();

    expect(await verify(token, realmName)).toEqual({ kind: 'invalid' });
    expect(await isVerified()).toBe(false);
  });

  it('refuses an expired link', async () => {
    await send();
    clock.advance(EMAIL_VERIFICATION_LIFETIME_HOURS * 3600);

    expect(await verify()).toEqual({ kind: 'invalid' });
  });

  it('refuses the link of a disabled user', async () => {
    await send();
    await users.update(ana.id, { enabled: false });

    expect(await verify()).toEqual({ kind: 'invalid' });
  });

  it('refuses a link sent to an email the user no longer has', async () => {
    await tokens.issue(
      {
        realmId: shop.id,
        userId: ana.id,
        email: 'old@shop.example',
        tokenHash: 'hashed:token-1',
        returnTo,
        createdAt: clock.now(),
        expiresAt: new Date(clock.now().getTime() + 3600_000),
      },
      clock.now(),
    );

    expect(await verify()).toEqual({ kind: 'invalid' });
    expect(await isVerified()).toBe(false);
  });
});
