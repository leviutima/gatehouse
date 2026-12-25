import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request, { Response } from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CreateClientUseCase } from '../src/modules/clients/application/use-cases/create-client.use-case.js';
import { ClientType } from '../src/modules/clients/domain/client-type.js';
import { GrantType } from '../src/modules/clients/domain/grant-type.js';
import { AdminRoleProvisioner } from '../src/modules/roles/application/services/admin-role-provisioner.js';
import { CreateUserUseCase } from '../src/modules/users/application/use-cases/create-user.use-case.js';
import { UserRepository } from '../src/modules/users/domain/repositories/user.repository.js';
import { MailSender } from '../src/shared/application/mail/mail-sender.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';
import { InMemoryMailSender } from '../src/shared/testing/in-memory-mail-sender.js';
import { cookieFrom } from './support/browser-login.js';
import { userAccessToken } from './support/user-access-token.js';

describe('Email verification (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const mail = new InMemoryMailSender();
  const realmName = `verify-${Date.now()}`;
  const protocolPath = `/realms/${realmName}/protocol/openid-connect`;
  const redirectUri = 'https://app.example.com/callback';
  const password = 'a-long-enough-password';
  const authUrl = `${protocolPath}/auth?${new URLSearchParams({
    response_type: 'code',
    client_id: 'web',
    redirect_uri: redirectUri,
    scope: 'openid',
    code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    code_challenge_method: 'S256',
    ui_locales: 'en',
  }).toString()}`;

  const http = () => request(app.getHttpServer());

  const csrfOf = (page: Response) =>
    /name="csrf_token" value="([^"]+)"/.exec(page.text)![1];

  async function signIn(username: string) {
    const page = await http().get(authUrl).expect(200);
    return http()
      .post(authUrl)
      .set('Cookie', cookieFrom(page, 'GATEHOUSE_LOGIN_CSRF')!)
      .type('form')
      .send({ csrf_token: csrfOf(page), identifier: username, password });
  }

  function linkIn(text: string): string {
    const url = new URL(/(http\S+verify-email\?\S+)/.exec(text)![1]);
    return `${url.pathname}${url.search}`;
  }

  async function confirm(link: string) {
    const page = await http().get(link).expect(200);
    const token = /name="token" value="([^"]+)"/.exec(page.text)![1];
    return http()
      .post(/action="([^"]+)"/.exec(page.text)![1].replaceAll('&amp;', '&'))
      .set('Cookie', cookieFrom(page, 'GATEHOUSE_LOGIN_CSRF')!)
      .type('form')
      .send({ csrf_token: csrfOf(page), token });
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailSender)
      .useValue(mail)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.realm.create({
      data: {
        name: realmName,
        displayName: 'Verify Shop',
        emailVerificationRequired: true,
      },
    });
    await app.get(CreateClientUseCase).execute({
      realmName,
      clientId: 'web',
      name: 'Web',
      type: ClientType.PUBLIC,
      redirectUris: [redirectUri],
      grantTypes: [GrantType.AUTHORIZATION_CODE],
    });
    for (const username of ['ana', 'bia', 'caio']) {
      await app.get(CreateUserUseCase).execute({
        realmName,
        username,
        email: `${username}@shop.example`,
        password,
      });
    }
  });

  beforeEach(() => {
    mail.sent.length = 0;
    mail.enabled = true;
  });

  afterAll(async () => {
    await prisma.realm.deleteMany({ where: { name: realmName } });
    await app.close();
  });

  it('holds the sign-in until the user opens the emailed link', async () => {
    const held = await signIn('ana');

    expect(held.status).toBe(200);
    expect(held.text).toContain('We sent a link to ana@shop.example.');
    expect(cookieFrom(held, 'GATEHOUSE_SESSION')).toBeUndefined();
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0]).toMatchObject({
      to: 'ana@shop.example',
      subject: 'Confirm your email for Verify Shop',
    });

    const link = linkIn(mail.sent[0].text);
    const done = await confirm(link);
    expect(done.status).toBe(200);
    expect(done.text).toContain('Email confirmed');
    expect(done.text).toContain(`href="${authUrl.replaceAll('&', '&amp;')}"`);

    expect((await signIn('ana')).status).toBe(303);
    await http().get(link).expect(400);
  });

  it('sends one email when the user signs in several times in a row', async () => {
    const answers = await Promise.all([
      signIn('bia'),
      signIn('bia'),
      signIn('bia'),
    ]);

    expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200]);
    expect(mail.sent).toHaveLength(1);
  });

  it('refuses the confirmation without its CSRF token', async () => {
    await http()
      .post(`${protocolPath}/verify-email`)
      .type('form')
      .send({ token: 'any' })
      .expect(303);
  });

  it('says nothing about a wrong password', async () => {
    const page = await http().get(authUrl).expect(200);
    const answer = await http()
      .post(authUrl)
      .set('Cookie', cookieFrom(page, 'GATEHOUSE_LOGIN_CSRF')!)
      .type('form')
      .send({
        csrf_token: csrfOf(page),
        identifier: 'caio',
        password: 'wrong-password',
      })
      .expect(200);

    expect(answer.text).not.toContain('caio@shop.example');
    expect(mail.sent).toEqual([]);
  });

  it('forgets the emailed address when the user is anonymized', async () => {
    await signIn('caio');
    const { id } = await prisma.user.findFirstOrThrow({
      where: { username: 'caio', realm: { name: realmName } },
    });
    expect(
      await prisma.emailVerificationToken.count({ where: { userId: id } }),
    ).toBe(1);

    await app.get(UserRepository).anonymize(id, {
      username: `anonymized-${id}`,
      email: `${id}@anonymized.invalid`,
      passwordHash: 'unusable',
      anonymizedAt: new Date(),
    });

    expect(
      await prisma.emailVerificationToken.count({ where: { userId: id } }),
    ).toBe(0);
  });

  it('lets an admin require it only once their own email is verified', async () => {
    const realm = await prisma.realm.update({
      where: { name: realmName },
      data: { emailVerificationRequired: false },
    });
    const { id } = await app.get(CreateUserUseCase).execute({
      realmName,
      username: 'admin',
      email: 'admin@shop.example',
      password,
    });
    const roles = app.get(AdminRoleProvisioner, { strict: false });
    await roles.ensureAdminRole(realm.id);
    await roles.grantAdmin(realm.id, id);
    const token = await userAccessToken(app, realmName, id);
    const turnOn = () =>
      http()
        .patch(`/admin/realms/${realmName}`)
        .auth(token, { type: 'bearer' })
        .send({ emailVerificationRequired: true });

    await turnOn()
      .expect(409)
      .expect(({ body }) => expect(body.error).toBe('own_email_not_verified'));
    await prisma.user.update({ where: { id }, data: { emailVerified: true } });
    await turnOn()
      .expect(200)
      .expect(({ body }) => expect(body.emailVerificationRequired).toBe(true));
  });

  it('lets users in when mail is not configured', async () => {
    mail.enabled = false;

    expect((await signIn('bia')).status).toBe(303);
  });
});
