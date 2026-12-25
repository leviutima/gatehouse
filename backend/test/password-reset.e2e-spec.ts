import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request, { Response } from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CreateClientUseCase } from '../src/modules/clients/application/use-cases/create-client.use-case.js';
import { ClientType } from '../src/modules/clients/domain/client-type.js';
import { GrantType } from '../src/modules/clients/domain/grant-type.js';
import { CreateUserUseCase } from '../src/modules/users/application/use-cases/create-user.use-case.js';
import { MailSender } from '../src/shared/application/mail/mail-sender.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';
import { InMemoryMailSender } from '../src/shared/testing/in-memory-mail-sender.js';

describe('Password reset (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const mail = new InMemoryMailSender();
  const realmName = `reset-${Date.now()}`;
  const protocolPath = `/realms/${realmName}/protocol/openid-connect`;
  const authPath = `${protocolPath}/auth`;
  const forgotPath = `${authPath}/forgot-password`;
  const resetPath = `${protocolPath}/reset-password`;
  const redirectUri = 'https://app.example.com/callback';
  const oldPassword = 'the-old-password';
  const newPassword = 'the-brand-new-password';

  const query = new URLSearchParams({
    response_type: 'code',
    client_id: 'web',
    redirect_uri: redirectUri,
    scope: 'openid',
    code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    code_challenge_method: 'S256',
    ui_locales: 'en',
  }).toString();

  const http = () => request(app.getHttpServer());

  function cookie(response: Response, name: string): string | undefined {
    const header = response.headers['set-cookie'] as unknown;
    const cookies = Array.isArray(header) ? (header as string[]) : [];
    return cookies.find((value) => value.startsWith(`${name}=`))?.split(';')[0];
  }

  function csrfOf(page: Response): string {
    return /name="csrf_token" value="([^"]+)"/.exec(page.text)![1];
  }

  async function signIn(identifier: string, password: string, status: number) {
    const loginPage = await http().get(`${authPath}?${query}`).expect(200);
    return http()
      .post(`${authPath}?${query}`)
      .set('Cookie', cookie(loginPage, 'GATEHOUSE_LOGIN_CSRF')!)
      .type('form')
      .send({ csrf_token: csrfOf(loginPage), identifier, password })
      .expect(status);
  }

  async function askForLink(identifier: string, status = 200) {
    const page = await http().get(`${forgotPath}?${query}`).expect(200);
    return http()
      .post(`${forgotPath}?${query}`)
      .set('Cookie', cookie(page, 'GATEHOUSE_LOGIN_CSRF')!)
      .type('form')
      .send({ csrf_token: csrfOf(page), identifier })
      .expect(status);
  }

  function linkOf(text: string): string {
    const url = new URL(/(http\S+reset-password\?\S+)/.exec(text)![1]);
    return `${url.pathname}${url.search}`;
  }

  function attribute(page: Response, name: string): string {
    const value = new RegExp(`${name}="([^"]+)"`).exec(page.text)![1];
    return value.replaceAll('&amp;', '&');
  }

  async function chooseNewPassword(
    link: string,
    password: string,
    confirmation = password,
    status = 200,
  ) {
    const page = await http().get(link).expect(200);
    return http()
      .post(attribute(page, 'action'))
      .set('Cookie', cookie(page, 'GATEHOUSE_LOGIN_CSRF')!)
      .type('form')
      .send({
        csrf_token: csrfOf(page),
        token: attribute(page, 'name="token" value'),
        password,
        confirmation,
      })
      .expect(status);
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailSender)
      .useValue(mail)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.realm.create({
      data: { name: realmName, displayName: 'Reset Shop' },
    });
    await app.get(CreateClientUseCase).execute({
      realmName,
      clientId: 'web',
      name: 'Web',
      type: ClientType.PUBLIC,
      redirectUris: [redirectUri],
      grantTypes: [GrantType.AUTHORIZATION_CODE],
    });
    for (const username of ['ana', 'bia']) {
      await app.get(CreateUserUseCase).execute({
        realmName,
        username,
        email: `${username}@shop.example`,
        password: oldPassword,
      });
    }
  });

  beforeEach(async () => {
    await prisma.passwordResetToken.deleteMany({
      where: { user: { realm: { name: realmName } } },
    });
    mail.sent.length = 0;
    mail.enabled = true;
  });

  afterAll(async () => {
    await prisma.realm.deleteMany({ where: { name: realmName } });
    await app.close();
  });

  it('links the sign-in page to the forgot password page, keeping the request', async () => {
    const page = await http().get(`${authPath}?${query}`).expect(200);

    expect(page.text).toContain(
      `<a href="${forgotPath}?${query.replaceAll('&', '&amp;')}">Forgot password?</a>`,
    );
  });

  it('emails a link to the account and answers the same for an unknown one', async () => {
    const known = await askForLink('ana');
    const unknown = await askForLink('nobody');

    expect(known.text).toContain('Check your email');
    expect(unknown.text).toBe(known.text);
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0]).toMatchObject({
      to: 'ana@shop.example',
      subject: 'Reset your Reset Shop password',
    });
    expect(linkOf(mail.sent[0].text)).toMatch(
      new RegExp(`^${resetPath}\\?token=[\\w-]{43}&ui_locales=en$`),
    );
    expect(mail.sent[0].text).toContain(
      `http://localhost:9000${resetPath}?token=`,
    );
  });

  it('sends one email for requests made together, and another after the cooldown', async () => {
    const answers = await Promise.all(
      Array.from({ length: 5 }, () => askForLink('ana')),
    );

    expect(new Set(answers.map((answer) => answer.text)).size).toBe(1);
    expect(mail.sent).toHaveLength(1);
    const first = linkOf(mail.sent[0].text);
    await http().get(first).expect(200);

    await prisma.passwordResetToken.updateMany({
      where: { user: { username: 'ana', realm: { name: realmName } } },
      data: { createdAt: new Date(Date.now() - 61_000) },
    });
    await askForLink('ana');

    expect(mail.sent).toHaveLength(2);
    await http().get(first).expect(400);
    await http().get(linkOf(mail.sent[1].text)).expect(200);
  });

  it('changes the password, ends the old sessions and sends the user back to sign in', async () => {
    const before = await signIn('ana', oldPassword, 303);
    const session = cookie(before, 'GATEHOUSE_SESSION')!;
    await askForLink('ana');
    const link = linkOf(mail.sent[0].text);

    const done = await chooseNewPassword(link, newPassword);

    expect(done.text).toContain('Password changed');
    expect(done.text).toContain(
      `<a class="button" href="${authPath}?${query.replaceAll('&', '&amp;')}">`,
    );
    await signIn('ana', oldPassword, 200);
    await signIn('ana', newPassword, 303);
    const resumed = await http()
      .get(`${authPath}?${query}`)
      .set('Cookie', session)
      .expect(200);
    expect(resumed.text).toContain('Sign in to Reset Shop');
  });

  it('accepts each link once', async () => {
    await askForLink('bia');
    const link = linkOf(mail.sent[0].text);
    await chooseNewPassword(link, newPassword);

    const reused = await http().get(link).expect(400);
    expect(reused.text).toContain('Invalid link');
  });

  it('keeps the link while the new password is not accepted', async () => {
    await askForLink('bia');
    const link = linkOf(mail.sent[0].text);

    const mismatch = await chooseNewPassword(
      link,
      newPassword,
      'something-else',
    );
    expect(mismatch.text).toContain('The passwords do not match.');
    const weak = await chooseNewPassword(link, 'short');
    expect(weak.text).toContain('The password must have between');

    await chooseNewPassword(link, 'yet-another-new-password');
  });

  it('refuses a form without its CSRF token', async () => {
    await http()
      .post(`${forgotPath}?${query}`)
      .type('form')
      .send({ identifier: 'ana' })
      .expect(303);
    expect(mail.sent).toEqual([]);
  });

  it('offers nothing when mail is not configured', async () => {
    mail.enabled = false;

    const page = await http().get(`${authPath}?${query}`).expect(200);
    expect(page.text).not.toContain('Forgot password?');
    await http()
      .get(`${forgotPath}?${query}`)
      .expect(302)
      .expect('Location', `${authPath}?${query}`);
  });

  it('starts only from a valid sign-in request', async () => {
    await http()
      .get(`${forgotPath}?${query.replace('client_id=web', 'client_id=nope')}`)
      .expect(400);
  });
});
