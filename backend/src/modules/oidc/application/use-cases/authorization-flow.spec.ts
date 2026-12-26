import { ConfigService } from '@nestjs/config';
import { ClientType } from '../../../clients/domain/client-type.js';
import { UNKNOWN_DEVICE } from '../../../sessions/domain/session-device.js';
import { GrantType } from '../../../clients/domain/grant-type.js';
import { InMemoryClientRepository } from '../../../clients/testing/in-memory-client.repository.js';
import type { Env } from '../../../../shared/infrastructure/config/env.schema.js';
import { FakePasswordHasher } from '../../../../shared/testing/fake-password-hasher.js';
import { FakeSecretHasher } from '../../../../shared/testing/fake-secret-hasher.js';
import { SequentialSecretGenerator } from '../../../../shared/testing/sequential-secret-generator.js';
import { FakeKeyEncryptor } from '../../../../shared/testing/fake-key-encryptor.js';
import { FakeTransactionManager } from '../../../../shared/testing/fake-transaction-manager.js';
import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { LoginChallenges } from '../../../mfa/application/services/login-challenges.js';
import { SecondFactor } from '../../../mfa/application/services/second-factor.js';
import { totpCode, totpStep } from '../../../mfa/domain/totp.js';
import { base32Decode } from '../../../mfa/testing/base32-decode.js';
import { InMemoryLoginChallengeRepository } from '../../../mfa/testing/in-memory-login-challenge.repository.js';
import { InMemoryRecoveryCodeRepository } from '../../../mfa/testing/in-memory-recovery-code.repository.js';
import { InMemoryRealmRepository } from '../../../realms/testing/in-memory-realm.repository.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { SessionManager } from '../../../sessions/application/services/session-manager.js';
import { InMemorySessionRepository } from '../../../sessions/testing/in-memory-session.repository.js';
import { LoginAttempts } from '../../../users/application/services/login-attempts.js';
import { PasswordAuthenticator } from '../../../users/application/services/password-authenticator.js';
import { InMemoryUserRepository } from '../../../users/testing/in-memory-user.repository.js';
import { ConfigRealmIssuer } from '../../infrastructure/config-realm-issuer.js';
import { InMemoryAuthorizationCodeRepository } from '../../testing/in-memory-authorization-code.repository.js';
import { FakeEmailVerificationMailer } from '../../testing/fake-email-verification-mailer.js';
import { AuthorizationCodeIssuer } from '../services/authorization-code-issuer.js';
import { AuthorizationCompleter } from '../services/authorization-completer.js';
import { AuthorizationRequestValidator } from '../services/authorization-request-validator.js';
import { LoginFinisher } from '../services/login-finisher.js';
import { AuthorizeUseCase } from './authorize.use-case.js';
import { SignInUseCase } from './sign-in.use-case.js';
import { VerifySecondFactorUseCase } from './verify-second-factor.use-case.js';

const redirectUri = 'https://app.example.com/callback';
const issuer = 'https://auth.example.com/realms/shop';
import { AuditRecorder } from '../../../audit/application/services/audit-recorder.js';
import { InMemoryAuditEventRepository } from '../../../audit/testing/in-memory-audit-event.repository.js';
import { AccessAudit } from '../services/access-audit.js';

describe('Authorization flow', () => {
  let audit: InMemoryAuditEventRepository;
  let codes: InMemoryAuthorizationCodeRepository;
  let sessions: InMemorySessionRepository;
  let realms: InMemoryRealmRepository;
  let users: InMemoryUserRepository;
  let clock: ManualClock;
  let authorize: AuthorizeUseCase;
  let signIn: SignInUseCase;
  let verify: VerifySecondFactorUseCase;
  let verificationMailer: FakeEmailVerificationMailer;
  const encryptor = new FakeKeyEncryptor();

  const params = {
    response_type: 'code',
    client_id: 'web',
    redirect_uri: redirectUri,
    scope: 'openid',
    state: 'state-1',
    code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    code_challenge_method: 'S256',
  };
  const credentials = { identifier: 'ana', password: 'right-password' };

  beforeEach(async () => {
    realms = new InMemoryRealmRepository([aRealm({ name: 'shop' })]);
    const clients = new InMemoryClientRepository();
    users = new InMemoryUserRepository();
    codes = new InMemoryAuthorizationCodeRepository();
    sessions = new InMemorySessionRepository();
    const secrets = new SequentialSecretGenerator();
    const hasher = new FakeSecretHasher();
    clock = new ManualClock();
    verificationMailer = new FakeEmailVerificationMailer();

    await clients.create({
      realmId: 'shop-id',
      clientId: 'web',
      name: 'Web',
      type: ClientType.PUBLIC,
      secretHash: null,
      redirectUris: [redirectUri],
      grantTypes: [GrantType.AUTHORIZATION_CODE],
    });
    await users.create({
      realmId: 'shop-id',
      username: 'ana',
      email: 'ana@shop.example',
      emailVerified: false,
      passwordHash: 'hashed:right-password',
    });

    const validator = new AuthorizationRequestValidator(realms, clients);
    const sessionManager = new SessionManager(
      sessions,
      users,
      secrets,
      hasher,
      clock,
    );
    const completer = new AuthorizationCompleter(
      new AuthorizationCodeIssuer(codes, secrets, hasher, clock),
      new ConfigRealmIssuer(
        new ConfigService<Env, true>({
          GATEHOUSE_ISSUER: 'https://auth.example.com',
        }),
      ),
    );
    authorize = new AuthorizeUseCase(
      validator,
      sessionManager,
      completer,
      clock,
    );
    const loginAttempts = new LoginAttempts(users, clock);
    const secondFactor = new SecondFactor(
      users,
      new InMemoryRecoveryCodeRepository(),
      loginAttempts,
      encryptor,
      hasher,
      new FakeTransactionManager(),
      clock,
    );
    const challenges = new LoginChallenges(
      new InMemoryLoginChallengeRepository(),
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
    const finisher = new LoginFinisher(
      loginAttempts,
      sessionManager,
      completer,
      verificationMailer,
      accessAudit,
    );
    signIn = new SignInUseCase(
      validator,
      new PasswordAuthenticator(
        users,
        new FakePasswordHasher(),
        secrets,
        loginAttempts,
      ),
      secondFactor,
      challenges,
      finisher,
      completer,
      accessAudit,
    );
    verify = new VerifySecondFactorUseCase(
      validator,
      challenges,
      secondFactor,
      users,
      finisher,
      completer,
      accessAudit,
    );
  });

  it('asks for a login when there is no session', async () => {
    await expect(
      authorize.execute({ realmName: 'shop', params, sessionToken: undefined }),
    ).resolves.toMatchObject({ kind: 'login_required' });
    expect(codes.codes).toHaveLength(0);
  });

  it('signs in, starts a session and redirects with a code, the state and the issuer', async () => {
    const outcome = await signIn.execute({
      device: UNKNOWN_DEVICE,
      realmName: 'shop',
      params,
      credentials,
    });

    expect(outcome.kind).toBe('signed_in');
    const location = new URL(
      (outcome as Extract<typeof outcome, { kind: 'signed_in' }>).location,
    );
    expect(`${location.origin}${location.pathname}`).toBe(redirectUri);
    expect(Object.fromEntries(location.searchParams)).toEqual({
      code: expect.any(String),
      state: 'state-1',
      iss: issuer,
    });
    expect(sessions.sessions).toHaveLength(1);
    expect(codes.codes[0]).toMatchObject({
      sessionId: sessions.sessions[0].id,
      redirectUri,
      scope: 'openid',
      codeChallenge: params.code_challenge,
    });
  });

  it('skips the login page when the session is still valid', async () => {
    const first = await signIn.execute({
      device: UNKNOWN_DEVICE,
      realmName: 'shop',
      params,
      credentials,
    });
    const { sessionToken } = first as Extract<
      typeof first,
      { kind: 'signed_in' }
    >;

    await expect(
      authorize.execute({ realmName: 'shop', params, sessionToken }),
    ).resolves.toMatchObject({ kind: 'redirect' });
    expect(codes.codes).toHaveLength(2);
    expect(sessions.sessions).toHaveLength(1);
  });

  it('reports a failed sign-in without starting a session', async () => {
    await expect(
      signIn.execute({
        device: UNKNOWN_DEVICE,
        realmName: 'shop',
        params,
        credentials: { ...credentials, password: 'wrong' },
      }),
    ).resolves.toMatchObject({ kind: 'failed' });
    expect(sessions.sessions).toHaveLength(0);
  });

  it('never checks a password for a request it rejects', async () => {
    await expect(
      signIn.execute({
        device: UNKNOWN_DEVICE,
        realmName: 'shop',
        params: { ...params, redirect_uri: 'https://evil.example.com/' },
        credentials,
      }),
    ).resolves.toMatchObject({ kind: 'rejected' });
    expect(sessions.sessions).toHaveLength(0);
  });

  describe('audit log', () => {
    const attempt = (identifier: string, password: string) =>
      signIn.execute({
        device: { ipAddress: '203.0.113.7', userAgent: 'Firefox' },
        realmName: 'shop',
        params,
        credentials: { identifier, password },
      });

    it('records who signed in, how and from where', async () => {
      await attempt('ana', 'right-password');

      expect(audit.events).toMatchObject([
        {
          type: 'sign_in',
          realmId: 'shop-id',
          actorName: 'ana',
          userName: 'ana',
          clientId: 'web',
          details: ['pwd'],
          ipAddress: '203.0.113.7',
          userAgent: 'Firefox',
        },
      ]);
    });

    it('records a wrong password against the user', async () => {
      await attempt('ana', 'wrong');

      expect(audit.events).toMatchObject([
        {
          type: 'sign_in_failed',
          userName: 'ana',
          details: ['wrong_password'],
        },
      ]);
    });

    it('never keeps what was typed when no user has that name', async () => {
      await attempt('my-secret-password', 'x');

      expect(audit.events).toMatchObject([
        { type: 'sign_in_failed', userId: null, details: ['unknown_user'] },
      ]);
      expect(JSON.stringify(audit.events)).not.toContain('my-secret-password');
    });

    it('tells a disabled account from a wrong password', async () => {
      const ana = await users.findByUsername('shop-id', 'ana');
      await users.update(ana!.id, { enabled: false });
      await attempt('ana', 'right-password');

      expect(audit.events).toMatchObject([{ details: ['disabled'] }]);
    });

    it('still signs in when the event cannot be saved', async () => {
      audit.append = () => Promise.reject(new Error('database is full'));

      await expect(attempt('ana', 'right-password')).resolves.toMatchObject({
        kind: 'signed_in',
      });
    });
  });

  it('returns protocol errors to the registered redirect URI', async () => {
    const outcome = await authorize.execute({
      realmName: 'shop',
      params: { ...params, code_challenge_method: 'plain' },
      sessionToken: undefined,
    });

    expect(outcome.kind).toBe('redirect');
    const location = new URL(
      (outcome as Extract<typeof outcome, { kind: 'redirect' }>).location,
    );
    expect(location.searchParams.get('error')).toBe('invalid_request');
    expect(location.searchParams.get('state')).toBe('state-1');
  });

  describe('email verification', () => {
    const attempt = () =>
      signIn.execute({
        device: UNKNOWN_DEVICE,
        realmName: 'shop',
        params,
        credentials,
      });

    beforeEach(() =>
      realms.update('shop-id', { emailVerificationRequired: true }),
    );

    it('holds users with an unverified email without starting a session', async () => {
      await expect(attempt()).resolves.toMatchObject({
        kind: 'email_unverified',
        user: { email: 'ana@shop.example' },
      });
      expect(sessions.sessions).toHaveLength(0);
      expect(codes.codes).toHaveLength(0);
    });

    it('lets in users with a verified email', async () => {
      await users.update('user-1', { emailVerified: true });

      await expect(attempt()).resolves.toMatchObject({ kind: 'signed_in' });
    });

    it('holds nobody when mail is not configured', async () => {
      verificationMailer.enabled = false;

      await expect(attempt()).resolves.toMatchObject({ kind: 'signed_in' });
    });
  });

  describe('prompt and max_age', () => {
    async function signedInToken(sessionToken?: string) {
      const outcome = await signIn.execute({
        device: UNKNOWN_DEVICE,
        realmName: 'shop',
        params,
        credentials,
        sessionToken,
      });
      return (outcome as Extract<typeof outcome, { kind: 'signed_in' }>)
        .sessionToken;
    }

    const ask = (extra: Record<string, string>, sessionToken?: string) =>
      authorize.execute({
        realmName: 'shop',
        params: { ...params, ...extra },
        sessionToken,
      });

    async function answerTo(
      extra: Record<string, string>,
      sessionToken?: string,
    ) {
      const outcome = await ask(extra, sessionToken);
      expect(outcome.kind).toBe('redirect');
      return new URL((outcome as { location: string }).location).searchParams;
    }

    it.each(['login', 'select_account'])(
      'shows the login page for prompt=%s even with a session',
      async (prompt) => {
        const token = await signedInToken();

        expect((await ask({ prompt }, token)).kind).toBe('login_required');
      },
    );

    it('answers prompt=none with a code when there is a session', async () => {
      const token = await signedInToken();

      expect((await answerTo({ prompt: 'none' }, token)).has('code')).toBe(
        true,
      );
    });

    it('answers prompt=none with login_required instead of a page', async () => {
      const answer = await answerTo({ prompt: 'none' });

      expect(answer.get('error')).toBe('login_required');
      expect(answer.get('state')).toBe('state-1');
      expect(answer.get('iss')).toBe(issuer);
    });

    it('asks for a login again once the last one is older than max_age', async () => {
      const token = await signedInToken();
      clock.advance(59);
      expect((await ask({ max_age: '60' }, token)).kind).toBe('redirect');

      clock.advance(1);
      expect((await ask({ max_age: '60' }, token)).kind).toBe('login_required');
      expect(
        (await answerTo({ max_age: '60', prompt: 'none' }, token)).get('error'),
      ).toBe('login_required');
    });

    it('renews the same session when the user signs in again', async () => {
      const token = await signedInToken();
      const [{ id }] = sessions.sessions;
      clock.advance(60);

      const renewed = await signedInToken(token);

      expect(sessions.sessions).toEqual([
        expect.objectContaining({ id, authTime: clock.now() }),
      ]);
      expect((await ask({ max_age: '60' }, renewed)).kind).toBe('redirect');
      expect((await ask({}, token)).kind).toBe('login_required');
    });
  });

  describe('second factor', () => {
    const secret = Buffer.alloc(20, 7);
    const encryptedSecret = encryptor.encrypt(secret.toString('base64url'));
    const currentCode = () => totpCode(secret, totpStep(clock.now()));

    const startSignIn = async () => {
      const outcome = await signIn.execute({
        device: UNKNOWN_DEVICE,
        realmName: 'shop',
        params,
        credentials,
      });
      expect(outcome.kind).toBe('second_factor');
      return outcome as Extract<typeof outcome, { kind: 'second_factor' }>;
    };
    const submit = (challengeToken: string | undefined, code: string) =>
      verify.execute({
        realmName: 'shop',
        params,
        challengeToken,
        code,
        device: UNKNOWN_DEVICE,
      });

    it('asks users with an authenticator for a code before starting a session', async () => {
      await users.enrollOtp('user-1', encryptedSecret);

      const { challengeToken, setup } = await startSignIn();
      expect(setup).toBeNull();
      expect(sessions.sessions).toHaveLength(0);

      await expect(
        submit(challengeToken, currentCode()),
      ).resolves.toMatchObject({
        kind: 'signed_in',
      });
      expect(sessions.sessions[0].amr).toEqual(['pwd', 'otp']);
    });

    it('says when the code is wrong and lets the user try again', async () => {
      await users.enrollOtp('user-1', encryptedSecret);
      const { challengeToken } = await startSignIn();

      await expect(submit(challengeToken, '000000')).resolves.toMatchObject({
        kind: 'otp_failed',
      });
      await expect(
        submit(challengeToken, currentCode()),
      ).resolves.toMatchObject({
        kind: 'signed_in',
      });
    });

    it('sends the user back to the login page after five wrong codes', async () => {
      await realms.update('shop-id', { bruteForceProtected: false });
      await users.enrollOtp('user-1', encryptedSecret);
      const { challengeToken } = await startSignIn();
      for (let attempt = 1; attempt < 5; attempt++) {
        await submit(challengeToken, '000000');
      }

      await expect(submit(challengeToken, '000000')).resolves.toMatchObject({
        kind: 'expired',
      });
      await expect(
        submit(challengeToken, currentCode()),
      ).resolves.toMatchObject({
        kind: 'expired',
      });
    });

    it('treats a missing or expired challenge as expired', async () => {
      await users.enrollOtp('user-1', encryptedSecret);
      const { challengeToken } = await startSignIn();

      await expect(submit(undefined, currentCode())).resolves.toMatchObject({
        kind: 'expired',
      });
      clock.advance(300);
      await expect(
        submit(challengeToken, currentCode()),
      ).resolves.toMatchObject({
        kind: 'expired',
      });
    });

    it('sets up the authenticator at sign-in when the realm requires MFA', async () => {
      await realms.update('shop-id', { otpRequired: true });

      const { challengeToken, setup } = await startSignIn();
      expect(setup?.otpauthUri).toContain('otpauth://totp/');
      expect(users.users[0].hasOtp).toBe(false);

      await expect(submit(challengeToken, '000000')).resolves.toMatchObject({
        kind: 'setup_failed',
        setup: { secret: setup!.secret },
      });
    });

    it('shows the recovery codes once the first code is right, then finishes the sign-in', async () => {
      await realms.update('shop-id', { otpRequired: true });
      const { challengeToken, setup } = await startSignIn();
      const pendingSecret = base32Decode(setup!.secret);

      const shown = await submit(
        challengeToken,
        totpCode(pendingSecret, totpStep(clock.now())),
      );
      expect(shown).toMatchObject({ kind: 'recovery_codes' });
      expect((shown as { codes: string[] }).codes).toHaveLength(10);
      expect(users.users[0].hasOtp).toBe(true);
      expect(sessions.sessions).toHaveLength(0);

      await expect(submit(challengeToken, '')).resolves.toMatchObject({
        kind: 'signed_in',
      });
      expect(sessions.sessions[0].amr).toEqual(['pwd', 'otp']);
    });
  });
});
