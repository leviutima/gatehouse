import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../../shared/infrastructure/config/env.schema.js';
import { FakePasswordHasher } from '../../../../shared/testing/fake-password-hasher.js';
import { FakeSecretHasher } from '../../../../shared/testing/fake-secret-hasher.js';
import { FakeTransactionManager } from '../../../../shared/testing/fake-transaction-manager.js';
import { SequentialSecretGenerator } from '../../../../shared/testing/sequential-secret-generator.js';
import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { ClientType } from '../../../clients/domain/client-type.js';
import { GrantType } from '../../../clients/domain/grant-type.js';
import { InMemoryClientRepository } from '../../../clients/testing/in-memory-client.repository.js';
import { InMemoryPasswordResetTokenRepository } from '../../../password-reset/testing/in-memory-password-reset-token.repository.js';
import { InMemoryRealmRepository } from '../../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { InMemorySessionRepository } from '../../../sessions/testing/in-memory-session.repository.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { InMemoryUserRepository } from '../../../users/testing/in-memory-user.repository.js';
import { ConfigRealmIssuer } from '../../infrastructure/config-realm-issuer.js';
import { InMemoryAuthorizationCodeRepository } from '../../testing/in-memory-authorization-code.repository.js';
import {
  PasswordResetMail,
  PasswordResetMailer,
} from '../password-reset-mailer.js';
import { AuthorizationCodeIssuer } from '../services/authorization-code-issuer.js';
import { AuthorizationCompleter } from '../services/authorization-completer.js';
import { AuthorizationRequestValidator } from '../services/authorization-request-validator.js';
import {
  PASSWORD_RESET_COOLDOWN_SECONDS,
  PASSWORD_RESET_LIFETIME_SECONDS,
  RequestPasswordResetUseCase,
} from './request-password-reset.use-case.js';
import { ResetPasswordUseCase } from './reset-password.use-case.js';

class FakePasswordResetMailer extends PasswordResetMailer {
  readonly sent: PasswordResetMail[] = [];
  enabled = true;

  send(mail: PasswordResetMail): Promise<void> {
    this.sent.push(mail);
    return Promise.resolve();
  }
}

const redirectUri = 'https://app.example.com/callback';
const returnTo = '/realms/shop/protocol/openid-connect/auth?client_id=web';
const params = {
  response_type: 'code',
  client_id: 'web',
  redirect_uri: redirectUri,
  scope: 'openid',
  code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
  code_challenge_method: 'S256',
};
const newPassword = 'a-brand-new-password';
import { UNKNOWN_DEVICE } from '../../../sessions/domain/session-device.js';
import { AuditRecorder } from '../../../audit/application/services/audit-recorder.js';
import { InMemoryAuditEventRepository } from '../../../audit/testing/in-memory-audit-event.repository.js';
import { AccessAudit } from '../services/access-audit.js';

describe('Password reset', () => {
  let audit: InMemoryAuditEventRepository;
  let realms: InMemoryRealmRepository;
  let users: InMemoryUserRepository;
  let tokens: InMemoryPasswordResetTokenRepository;
  let sessions: InMemorySessionRepository;
  let mailer: FakePasswordResetMailer;
  let passwordHasher: FakePasswordHasher;
  let clock: ManualClock;
  let requestReset: RequestPasswordResetUseCase;
  let resetPassword: ResetPasswordUseCase;
  let ana: User;

  beforeEach(async () => {
    realms = new InMemoryRealmRepository([
      aRealm({ name: 'shop', displayName: 'Shop' }),
    ]);
    const clients = new InMemoryClientRepository();
    users = new InMemoryUserRepository();
    tokens = new InMemoryPasswordResetTokenRepository();
    sessions = new InMemorySessionRepository();
    mailer = new FakePasswordResetMailer();
    passwordHasher = new FakePasswordHasher();
    clock = new ManualClock();
    const secrets = new SequentialSecretGenerator('token');
    const hasher = new FakeSecretHasher();
    const issuer = new ConfigRealmIssuer(
      new ConfigService<Env, true>({
        GATEHOUSE_ISSUER: 'https://auth.example.com',
      }),
    );

    await clients.create({
      realmId: 'shop-id',
      clientId: 'web',
      name: 'Web',
      type: ClientType.PUBLIC,
      secretHash: null,
      redirectUris: [redirectUri],
      grantTypes: [GrantType.AUTHORIZATION_CODE],
    });
    ana = await users.create({
      realmId: 'shop-id',
      username: 'ana',
      email: 'ana@shop.example',
      emailVerified: true,
      passwordHash: 'hashed:old-password',
    });

    requestReset = new RequestPasswordResetUseCase(
      new AuthorizationRequestValidator(realms, clients),
      new AuthorizationCompleter(
        new AuthorizationCodeIssuer(
          new InMemoryAuthorizationCodeRepository(),
          secrets,
          hasher,
          clock,
        ),
        issuer,
      ),
      users,
      tokens,
      mailer,
      issuer,
      secrets,
      hasher,
      clock,
    );
    audit = new InMemoryAuditEventRepository();
    const accessAudit = new AccessAudit(
      new AuditRecorder(audit, clock),
      users,
      clock,
    );
    resetPassword = new ResetPasswordUseCase(
      realms,
      users,
      tokens,
      sessions,
      passwordHasher,
      hasher,
      new FakeTransactionManager(),
      clock,
      accessAudit,
    );
  });

  function request(identifier: string) {
    return requestReset.execute({
      realmName: 'shop',
      params,
      identifier,
      returnTo,
      locale: 'pt-BR',
    });
  }

  async function startSession(user: User) {
    await sessions.create({
      realmId: 'shop-id',
      userId: user.id,
      tokenHash: `session-of-${user.id}`,
      authTime: clock.now(),
      lastSeenAt: clock.now(),
      expiresAt: new Date(clock.now().getTime() + 3600_000),
      amr: ['pwd'],
      ipAddress: null,
      userAgent: null,
    });
  }

  describe('asking for a link', () => {
    it('emails a single-use link to the account, keeping only its hash', async () => {
      const outcome = await request('ana');

      expect(outcome).toMatchObject({ kind: 'ready', realm: { name: 'shop' } });
      expect(mailer.sent).toEqual([
        {
          to: 'ana@shop.example',
          locale: 'pt-BR',
          realmDisplayName: 'Shop',
          username: 'ana',
          link: 'https://auth.example.com/realms/shop/protocol/openid-connect/reset-password?token=token-1&ui_locales=pt-BR',
          lifetimeMinutes: 15,
        },
      ]);
      expect(tokens.tokens).toEqual([
        expect.objectContaining({
          userId: ana.id,
          tokenHash: 'hashed:token-1',
          returnTo,
          expiresAt: new Date(
            clock.now().getTime() + PASSWORD_RESET_LIFETIME_SECONDS * 1000,
          ),
        }),
      ]);
    });

    it('finds the account by email too', async () => {
      await request(' ANA@shop.example ');

      expect(mailer.sent).toHaveLength(1);
    });

    it.each([
      ['an unknown account', 'nobody'],
      ['an empty identifier', '   '],
    ])('answers the same and sends nothing for %s', async (_case, id) => {
      expect(await request(id)).toMatchObject({ kind: 'ready' });
      expect(mailer.sent).toEqual([]);
      expect(tokens.tokens).toEqual([]);
    });

    it('sends nothing to a disabled or anonymized account', async () => {
      await users.update(ana.id, { enabled: false });
      await request('ana');

      expect(mailer.sent).toEqual([]);
    });

    it('answers the same but keeps the first link when asked again too soon', async () => {
      const first = await request('ana');
      clock.advance(PASSWORD_RESET_COOLDOWN_SECONDS - 1);

      expect(await request('ana')).toEqual(first);
      expect(mailer.sent).toHaveLength(1);
      expect((await resetPassword.check('shop', 'token-1')).kind).toBe('valid');
    });

    it('replaces the previous link with a new one after the cooldown', async () => {
      await request('ana');
      clock.advance(PASSWORD_RESET_COOLDOWN_SECONDS);
      await request('ana');

      expect(mailer.sent).toHaveLength(2);

      expect(tokens.tokens).toEqual([
        expect.objectContaining({ tokenHash: 'hashed:token-2' }),
      ]);
      expect((await resetPassword.check('shop', 'token-1')).kind).toBe(
        'invalid',
      );
    });

    it('is unavailable when mail is not configured', async () => {
      mailer.enabled = false;

      expect(await request('ana')).toEqual({ kind: 'unavailable' });
      expect(await requestReset.prepare('shop', params)).toEqual({
        kind: 'unavailable',
      });
    });

    it('only starts from a valid sign-in request', async () => {
      expect(
        await requestReset.prepare('shop', { ...params, client_id: 'other' }),
      ).toEqual({ kind: 'rejected', reason: 'unknown_client' });
      expect(await requestReset.prepare('nowhere', params)).toEqual({
        kind: 'rejected',
        reason: 'unknown_realm',
      });
    });
  });

  describe('choosing the new password', () => {
    beforeEach(async () => {
      await request('ana');
    });

    function reset(password = newPassword, confirmation = password) {
      return resetPassword.execute({
        realmName: 'shop',
        token: 'token-1',
        password,
        confirmation,
        device: UNKNOWN_DEVICE,
      });
    }

    it('accepts the link from the email', async () => {
      expect(await resetPassword.check('shop', 'token-1')).toMatchObject({
        kind: 'valid',
        realm: { name: 'shop' },
      });
    });

    it('saves the new password, unlocks the user and ends every session', async () => {
      await users.recordLoginFailure(
        ana.id,
        { maxFailures: 1, lockoutDuration: 900 },
        clock.now(),
      );
      await startSession(ana);
      const bob = await users.create({
        realmId: 'shop-id',
        username: 'bob',
        email: 'bob@shop.example',
        emailVerified: true,
        passwordHash: 'hashed:bob',
      });
      await startSession(bob);

      const outcome = await reset();

      expect(outcome).toMatchObject({ kind: 'done', returnTo });
      const saved = await users.findById('shop-id', ana.id);
      expect(saved?.passwordHash).toBe(`hashed:${newPassword}`);
      expect(saved?.loginFailures).toBe(0);
      expect(saved?.lockedUntil).toBeNull();
      expect(sessions.sessions.map((session) => session.userId)).toEqual([
        bob.id,
      ]);
    });

    it('works only once', async () => {
      await reset();

      expect(await reset('another-new-password')).toEqual({ kind: 'invalid' });
    });

    it('keeps the link when the passwords differ or break the realm policy', async () => {
      expect(await reset(newPassword, 'something-else')).toMatchObject({
        kind: 'mismatch',
      });
      expect(await reset('short')).toMatchObject({ kind: 'weak_password' });
      expect(passwordHasher.hash).not.toHaveBeenCalled();
      expect(await reset()).toMatchObject({ kind: 'done' });
    });

    it('refuses an expired link', async () => {
      clock.advance(PASSWORD_RESET_LIFETIME_SECONDS);

      expect(await resetPassword.check('shop', 'token-1')).toEqual({
        kind: 'invalid',
      });
      expect(await reset()).toEqual({ kind: 'invalid' });
    });

    it('refuses an unknown token, an empty one or another realm', async () => {
      realms.realms.push(aRealm({ name: 'other' }));

      expect(await resetPassword.check('other', 'token-1')).toEqual({
        kind: 'invalid',
      });
      expect(await resetPassword.check('shop', 'token-9')).toEqual({
        kind: 'invalid',
      });
      expect(await resetPassword.check('shop', '')).toEqual({
        kind: 'invalid',
      });
      expect(await resetPassword.check('nowhere', 'token-1')).toEqual({
        kind: 'invalid',
      });
    });

    it('refuses the link once the user is disabled', async () => {
      await users.update(ana.id, { enabled: false });

      expect(await reset()).toEqual({ kind: 'invalid' });
    });
  });
});
