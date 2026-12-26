import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../../shared/infrastructure/config/env.schema.js';
import { FakeSecretHasher } from '../../../../shared/testing/fake-secret-hasher.js';
import { FakeTransactionManager } from '../../../../shared/testing/fake-transaction-manager.js';
import { SequentialSecretGenerator } from '../../../../shared/testing/sequential-secret-generator.js';
import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { InMemoryEmailVerificationTokenRepository } from '../../../email-verification/testing/in-memory-email-verification-token.repository.js';
import { LoginIdentifier } from '../../../realms/domain/login-identifier.js';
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
import { UNKNOWN_DEVICE } from '../../../sessions/domain/session-device.js';
import { AuditRecorder } from '../../../audit/application/services/audit-recorder.js';
import { InMemoryAuditEventRepository } from '../../../audit/testing/in-memory-audit-event.repository.js';
import { AccessAudit } from '../services/access-audit.js';

describe('Email verification', () => {
  let audit: InMemoryAuditEventRepository;
  const shop = aRealm({ name: 'shop', displayName: 'Shop' });
  let realms: InMemoryRealmRepository;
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
    realms = new InMemoryRealmRepository([shop, aRealm({ name: 'other' })]);
    audit = new InMemoryAuditEventRepository();
    const accessAudit = new AccessAudit(
      new AuditRecorder(audit, clock),
      users,
      clock,
    );
    verifyEmail = new VerifyEmailUseCase(
      realms,
      users,
      tokens,
      mailer,
      hasher,
      new FakeTransactionManager(),
      clock,
      accessAudit,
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
    verifyEmail.execute({
      realmName,
      token,
      locale: 'en',
      device: UNKNOWN_DEVICE,
    });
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
        requestedByUser: false,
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

    expect(await verify()).toMatchObject({
      kind: 'done',
      returnTo,
      changed: false,
    });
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
        replacesEmail: null,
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

  describe('of a new address', () => {
    const newEmail = 'ana@new.example';
    const request = (user: User, realm = shop) =>
      sendVerification.execute({
        realm,
        user,
        returnTo,
        locale: 'en',
        requestedEmail: newEmail,
      });
    const current = async () => (await users.findById(shop.id, ana.id))!;

    it('changes the email only when the link is confirmed', async () => {
      await request(ana);
      expect((await current()).email).toBe('ana@shop.example');

      expect(await verify()).toMatchObject({ kind: 'done', changed: true });
      expect(await current()).toMatchObject({
        username: 'ana',
        email: newEmail,
        emailVerified: true,
      });
    });

    it('tells the previous address, if it was verified', async () => {
      await request(await users.update(ana.id, { emailVerified: true }));
      await verify();

      expect(mailer.changed).toEqual([
        {
          to: 'ana@shop.example',
          locale: 'en',
          realmDisplayName: 'Shop',
          username: 'ana',
          accountUrl: returnTo,
        },
      ]);
    });

    it('says nothing to a previous address nobody verified', async () => {
      await request(ana);
      await verify();

      expect(mailer.changed).toEqual([]);
    });

    it('refuses an address another user took meanwhile', async () => {
      await request(ana);
      await users.create({
        realmId: shop.id,
        username: 'bia',
        email: newEmail,
        emailVerified: true,
        passwordHash: 'hash',
      });

      expect(await verify()).toEqual({ kind: 'invalid' });
      expect((await current()).email).toBe('ana@shop.example');
    });

    it('refuses the link once the email changed in another way', async () => {
      await request(ana);
      await users.changeEmail(ana.id, { email: 'ana@else.example' });

      expect(await verify()).toEqual({ kind: 'invalid' });
      expect((await current()).email).toBe('ana@else.example');
    });

    it('changes the username too when the realm signs in by email', async () => {
      const news = aRealm({
        name: 'news',
        loginIdentifier: LoginIdentifier.EMAIL,
      });
      realms.realms.push(news);
      const bia = await users.create({
        realmId: news.id,
        username: 'bia@news.example',
        email: 'bia@news.example',
        emailVerified: true,
        passwordHash: 'hash',
      });
      await request(bia, news);
      await verify('token-1', 'news');

      expect(await users.findById(news.id, bia.id)).toMatchObject({
        username: newEmail,
        email: newEmail,
      });
    });
  });
});
