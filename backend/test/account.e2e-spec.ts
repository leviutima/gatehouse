import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { AccountConsoleUrls } from '../src/modules/account/application/account-console-urls.js';
import { FakeAccountConsoleUrls } from '../src/modules/account/testing/fake-account-console-urls.js';
import { totpCode, totpStep } from '../src/modules/mfa/domain/totp.js';
import { base32Decode } from '../src/modules/mfa/testing/base32-decode.js';
import { AccessTokenIssuer } from '../src/modules/oidc/application/services/access-token-issuer.js';
import { RealmRepository } from '../src/modules/realms/domain/repositories/realm.repository.js';
import { SessionManager } from '../src/modules/sessions/application/services/session-manager.js';
import { UNKNOWN_DEVICE } from '../src/modules/sessions/domain/session-device.js';
import { CreateUserUseCase } from '../src/modules/users/application/use-cases/create-user.use-case.js';
import { UserRepository } from '../src/modules/users/domain/repositories/user.repository.js';
import { MailSender } from '../src/shared/application/mail/mail-sender.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';
import { InMemoryMailSender } from '../src/shared/testing/in-memory-mail-sender.js';
import { cookieFrom, signInThroughBrowser } from './support/browser-login.js';
import { userAccessToken } from './support/user-access-token.js';

describe('Account console API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const mail = new InMemoryMailSender();
  const suffix = Date.now();
  const shop = `account-shop-${suffix}`;
  const other = `account-other-${suffix}`;
  const consoleOrigin = 'https://console.example';
  const password = 'a-long-enough-password';
  const newPassword = 'another-long-password';
  let biaId: string;
  let token: string;

  const http = () => request(app.getHttpServer());
  const account = (path = '', realm = shop) =>
    `/realms/${realm}/account${path}`;
  const get = (path = '', bearer = token) =>
    http().get(account(path)).auth(bearer, { type: 'bearer' });
  const post = (path: string, body: object) =>
    http().post(account(path)).auth(token, { type: 'bearer' }).send(body);
  const changePassword = (body: object) =>
    http().put(account('/password')).auth(token, { type: 'bearer' }).send(body);
  const signIn = (withPassword: string) =>
    signInThroughBrowser(app, {
      realm: shop,
      clientId: 'account-console',
      redirectUri: `${consoleOrigin}/account/${shop}/callback`,
      identifier: 'bia',
      password: withPassword,
    });

  async function accountToken(clientId = 'account-console', scope?: string) {
    const realm = (await app.get(RealmRepository).findByName(shop))!;
    const user = (await app.get(UserRepository).findById(realm.id, biaId))!;
    const { session } = await app
      .get(SessionManager)
      .start(realm, user, ['pwd'], UNKNOWN_DEVICE);
    const issued = await app.get(AccessTokenIssuer).issue({
      realm,
      subject: user.id,
      clientId,
      sessionId: session.id,
      scope,
    });
    return issued.token;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AccountConsoleUrls)
      .useValue(new FakeAccountConsoleUrls(consoleOrigin))
      .overrideProvider(MailSender)
      .useValue(mail)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    const masterAdmin = await prisma.userRole.findFirstOrThrow({
      where: { role: { name: 'admin', realm: { name: 'master' } } },
    });
    const adminToken = await userAccessToken(app, 'master', masterAdmin.userId);
    for (const name of [shop, other]) {
      await http()
        .post('/admin/realms')
        .auth(adminToken, { type: 'bearer' })
        .send({ name, displayName: name })
        .expect(201);
    }
    const bia = await app.get(CreateUserUseCase).execute({
      realmName: shop,
      username: 'bia',
      email: 'bia@shop.example',
      password,
    });
    biaId = bia.id;
    token = await accountToken();
  });

  afterAll(async () => {
    await prisma.realm.deleteMany({ where: { name: { in: [shop, other] } } });
    await prisma.client.deleteMany({ where: { clientId: 'account-console' } });
    await app.close();
  });

  it('gives new realms a client the user can sign in through', async () => {
    const { code } = await signIn(password);

    expect(code).toEqual(expect.any(String));
  });

  it('shows the account of the signed-in user', async () => {
    const { body } = await get().expect(200);

    expect(body).toEqual({
      realmDisplayName: shop,
      username: 'bia',
      name: null,
      email: 'bia@shop.example',
      emailVerified: false,
      canChangeEmail: true,
      otpConfigured: false,
      otpRequired: false,
      recoveryCodesLeft: 0,
      passwordMinLength: expect.any(Number) as number,
      createdAt: expect.any(String) as string,
    });
  });

  it('changes the name and shows it to the apps that ask for the profile', async () => {
    const rename = (body: object) =>
      http().patch(account()).auth(token, { type: 'bearer' }).send(body);

    const { body } = await rename({ name: '  Bia Lima ' }).expect(200);
    expect(body).toMatchObject({ username: 'bia', name: 'Bia Lima' });
    await rename({ name: 'Bia Lima' }).expect(200);
    await rename({ name: 'x'.repeat(101) }).expect(400);
    await rename({ username: 'root' }).expect(400);

    const { body: claims } = await http()
      .get(`/realms/${shop}/protocol/openid-connect/userinfo`)
      .auth(await accountToken('account-console', 'openid profile'), {
        type: 'bearer',
      })
      .expect(200);
    expect(claims).toEqual({
      sub: biaId,
      preferred_username: 'bia',
      name: 'Bia Lima',
    });
    await expect(
      prisma.auditEvent.findMany({
        where: { userId: biaId, type: 'profile_updated' },
        select: { details: true },
      }),
    ).resolves.toEqual([{ details: ['name'] }]);

    await rename({ name: ' ' }).expect(200);
    expect((await get()).body).toMatchObject({ name: null });
  });

  it('refuses requests without a token, from other clients and to other realms', async () => {
    const fromAnotherApp = await userAccessToken(app, shop, biaId);

    await http().get(account()).expect(401);
    await get('', fromAnotherApp).expect(403);
    await http()
      .get(account('', other))
      .auth(token, { type: 'bearer' })
      .expect(403);
  });

  it('lets the console origin of the realm call it from the browser', async () => {
    const preflight = (origin: string) =>
      http()
        .options(account('/password'))
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'PUT');

    const allowed = await preflight(consoleOrigin).expect(204);
    const refused = await preflight('https://evil.example').expect(204);

    expect(allowed.headers['access-control-allow-origin']).toBe(consoleOrigin);
    expect(refused.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('turns two-step verification on and off', async () => {
    const wrong = await post('/otp/setup', { currentPassword: 'nope' });
    expect(wrong.status).toBe(422);
    expect(wrong.body).toMatchObject({ error: 'wrong_password' });

    const { body: setup } = await post('/otp/setup', {
      currentPassword: password,
    }).expect(200);
    const { secret, setupToken, qrCode } = setup as {
      secret: string;
      setupToken: string;
      qrCode: { size: number; path: string };
    };
    expect(qrCode.path).toMatch(/^M4 4h/);

    const { body: confirmed } = await post('/otp/confirm', {
      setupToken,
      code: totpCode(base32Decode(secret), totpStep(new Date())),
    }).expect(200);
    const { recoveryCodes } = confirmed as { recoveryCodes: string[] };
    expect((await get()).body).toMatchObject({
      otpConfigured: true,
      recoveryCodesLeft: recoveryCodes.length,
    });

    const { body: renewed } = await post('/otp/recovery-codes', {
      currentPassword: password,
    }).expect(200);
    const { recoveryCodes: newCodes } = renewed as { recoveryCodes: string[] };
    expect(newCodes).toHaveLength(recoveryCodes.length);
    expect(newCodes).not.toEqual(expect.arrayContaining([recoveryCodes[0]]));

    await post('/otp/setup', { currentPassword: password }).expect(409);
    await post('/otp/remove', { currentPassword: password }).expect(204);
    expect((await get()).body).toMatchObject({ otpConfigured: false });
    await post('/otp/recovery-codes', { currentPassword: password }).expect(
      409,
    );
  });

  it('refuses a tampered setup token', async () => {
    const response = await post('/otp/confirm', {
      setupToken: 'v1.a.b.c',
      code: '123456',
    });

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ error: 'otp_setup_expired' });
  });

  it('lists the own sessions and ends them', async () => {
    const doomed = await accountToken();
    const { body } = await get('/sessions').expect(200);
    const sessions = body as { id: string; current: boolean }[];
    expect(sessions.filter(({ current }) => current)).toHaveLength(1);

    const { body: seenByDoomed } = await get('/sessions', doomed).expect(200);
    const doomedId = (seenByDoomed as typeof sessions).find(
      ({ current }) => current,
    )!.id;
    await http()
      .delete(account(`/sessions/${doomedId}`))
      .auth(token, { type: 'bearer' })
      .expect(204);
    await get('', doomed).expect(401);

    await http()
      .delete(account('/sessions'))
      .auth(token, { type: 'bearer' })
      .expect(204);
    expect((await get('/sessions')).body).toHaveLength(1);
  });

  it('changes the email once the link sent to the new address is confirmed', async () => {
    await prisma.user.update({
      where: { id: biaId },
      data: { emailVerified: true },
    });
    const { count } = await prisma.passwordResetToken.createMany({
      data: [
        {
          realmId: (await app.get(RealmRepository).findByName(shop))!.id,
          userId: biaId,
          tokenHash: `pending-${suffix}`,
          expiresAt: new Date(Date.now() + 60_000),
        },
      ],
    });
    expect(count).toBe(1);

    await post('/email', {
      currentPassword: password,
      newEmail: 'bia@new.example',
      locale: 'en',
    }).expect(202);
    expect((await get()).body).toMatchObject({ email: 'bia@shop.example' });
    expect(mail.sent.map(({ to }) => to)).toEqual(['bia@new.example']);
    const tooSoon = await post('/email', {
      currentPassword: password,
      newEmail: 'bia@other.example',
    });
    expect(tooSoon.body).toMatchObject({ error: 'email_link_too_soon' });

    const link = new URL(
      /(http\S+verify-email\?\S+)/.exec(mail.sent[0].text)![1],
    );
    const page = await http().get(`${link.pathname}${link.search}`).expect(200);
    const done = await http()
      .post(`${link.pathname}?ui_locales=en`)
      .set('Cookie', cookieFrom(page, 'GATEHOUSE_LOGIN_CSRF')!)
      .type('form')
      .send({
        csrf_token: /name="csrf_token" value="([^"]+)"/.exec(page.text)![1],
        token: link.searchParams.get('token'),
      })
      .expect(200);

    expect(done.text).toContain('This is the new email of your account.');
    expect(done.text).toContain(`href="${consoleOrigin}/account/${shop}"`);
    expect((await get()).body).toMatchObject({
      email: 'bia@new.example',
      emailVerified: true,
    });
    expect(mail.sent[1]).toMatchObject({
      to: 'bia@shop.example',
      subject: `The email of your ${shop} account changed`,
    });
    await expect(
      prisma.passwordResetToken.count({ where: { userId: biaId } }),
    ).resolves.toBe(0);
  });

  it('changes the password and signs the other sessions out', async () => {
    const elsewhere = await accountToken();
    const weak = await changePassword({
      currentPassword: password,
      newPassword: 'short',
    });
    expect(weak.body).toMatchObject({ error: 'weak_password' });

    await changePassword({ currentPassword: password, newPassword }).expect(
      204,
    );

    await get('', elsewhere).expect(401);
    await get().expect(200);
    await expect(signIn(newPassword)).resolves.toMatchObject({
      code: expect.any(String) as string,
    });
  });
});
