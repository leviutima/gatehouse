import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request, { Response } from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CreateClientUseCase } from '../src/modules/clients/application/use-cases/create-client.use-case.js';
import { ClientType } from '../src/modules/clients/domain/client-type.js';
import { GrantType } from '../src/modules/clients/domain/grant-type.js';
import { totpCode, totpStep } from '../src/modules/mfa/domain/totp.js';
import { base32Decode } from '../src/modules/mfa/testing/base32-decode.js';
import { CreateUserUseCase } from '../src/modules/users/application/use-cases/create-user.use-case.js';
import { UserRepository } from '../src/modules/users/domain/repositories/user.repository.js';
import { KeyEncryptor } from '../src/shared/application/crypto/key-encryptor.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';

describe('Two-step verification (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const realmName = `mfa-${Date.now()}`;
  const authPath = `/realms/${realmName}/protocol/openid-connect/auth`;
  const redirectUri = 'https://app.example.com/callback';
  const password = 'a-long-enough-password';
  const secret = Buffer.alloc(20, 9);

  const query = new URLSearchParams({
    response_type: 'code',
    client_id: 'web',
    redirect_uri: redirectUri,
    scope: 'openid',
    state: 'state-1',
    code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    code_challenge_method: 'S256',
    ui_locales: 'en',
  }).toString();

  const http = () => request(app.getHttpServer());
  const code = (key: Buffer, offsetSteps = 0) =>
    totpCode(key, totpStep(new Date()) + offsetSteps);

  function cookie(response: Response, name: string): string | undefined {
    const header = response.headers['set-cookie'] as unknown;
    const cookies = Array.isArray(header) ? (header as string[]) : [];
    return cookies.find((value) => value.startsWith(`${name}=`))?.split(';')[0];
  }

  function csrfOf(page: Response): string {
    return /name="csrf_token" value="([^"]+)"/.exec(page.text)![1];
  }

  async function signIn(username: string) {
    const loginPage = await http().get(`${authPath}?${query}`).expect(200);
    const csrfCookie = cookie(loginPage, 'GATEHOUSE_LOGIN_CSRF')!;
    const page = await http()
      .post(`${authPath}?${query}`)
      .set('Cookie', csrfCookie)
      .type('form')
      .send({ csrf_token: csrfOf(loginPage), identifier: username, password })
      .expect(200);
    const challengeCookie = cookie(page, 'GATEHOUSE_LOGIN_CHALLENGE')!;
    return {
      page,
      cookies: [csrfCookie, challengeCookie].join('; '),
      csrfToken: csrfOf(page),
    };
  }

  function submit(cookies: string, csrfToken: string, value: string) {
    return http()
      .post(`${authPath}/otp?${query}`)
      .set('Cookie', cookies)
      .type('form')
      .send({ csrf_token: csrfToken, code: value });
  }

  const userWhere = (username: string) => ({
    username,
    realm: { name: realmName },
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.realm.create({
      data: { name: realmName, displayName: 'MFA Shop' },
    });
    await app.get(CreateClientUseCase).execute({
      realmName,
      clientId: 'web',
      name: 'Web',
      type: ClientType.PUBLIC,
      redirectUris: [redirectUri],
      grantTypes: [GrantType.AUTHORIZATION_CODE],
    });
    for (const username of ['carla', 'dani', 'edu']) {
      await app.get(CreateUserUseCase).execute({
        realmName,
        username,
        email: `${username}@shop.example`,
        password,
      });
    }
    const carla = await prisma.user.findFirstOrThrow({
      where: userWhere('carla'),
    });
    await app
      .get(UserRepository)
      .enrollOtp(
        carla.id,
        app.get(KeyEncryptor).encrypt(secret.toString('base64url')),
      );
  });

  afterAll(async () => {
    await prisma.realm.deleteMany({ where: { name: realmName } });
    await app.close();
  });

  it('signs users without an authenticator straight in', async () => {
    const loginPage = await http().get(`${authPath}?${query}`).expect(200);
    await http()
      .post(`${authPath}?${query}`)
      .set('Cookie', cookie(loginPage, 'GATEHOUSE_LOGIN_CSRF')!)
      .type('form')
      .send({ csrf_token: csrfOf(loginPage), identifier: 'edu', password })
      .expect(303);
  });

  it('asks for a code after the password, in a short-lived cookie', async () => {
    const { page } = await signIn('carla');

    expect(page.text).toContain('Two-step verification');
    expect(page.text).toContain(`action="${authPath}/otp?`);
    expect(cookie(page, 'GATEHOUSE_SESSION')).toBeUndefined();
    const header = (page.headers['set-cookie'] as unknown as string[]).find(
      (value) => value.startsWith('GATEHOUSE_LOGIN_CHALLENGE='),
    );
    expect(header).toMatch(/Max-Age=300/);
    expect(header).toMatch(/HttpOnly/);
    expect(header).toMatch(/SameSite=Strict/);
  });

  it('shows the code page again after a wrong code', async () => {
    const { cookies, csrfToken } = await signIn('carla');

    const response = await submit(cookies, csrfToken, '000000').expect(200);

    expect(response.text).toContain('That code did not work.');
    expect(cookie(response, 'GATEHOUSE_SESSION')).toBeUndefined();
  });

  it('finishes the sign-in with the right code and records it in the session', async () => {
    const { cookies, csrfToken } = await signIn('carla');

    const response = await submit(cookies, csrfToken, code(secret)).expect(303);

    const location = new URL(response.headers.location as string);
    expect(location.searchParams.get('code')).toBeTruthy();
    expect(cookie(response, 'GATEHOUSE_SESSION')).toBeTruthy();
    expect(cookie(response, 'GATEHOUSE_LOGIN_CHALLENGE')).toBe(
      'GATEHOUSE_LOGIN_CHALLENGE=',
    );
    const sessions = await prisma.session.findMany({
      where: { user: userWhere('carla') },
    });
    expect(sessions.at(-1)?.amr).toEqual(['pwd', 'otp']);
  });

  it('does not accept the same code twice', async () => {
    const first = await signIn('carla');
    const used = code(secret, 1);
    await submit(first.cookies, first.csrfToken, used).expect(303);

    const second = await signIn('carla');
    await submit(second.cookies, second.csrfToken, used)
      .expect(200)
      .expect(({ text }) => expect(text).toContain('That code did not work.'));
  });

  it('sends a request without the challenge cookie back to the login page', async () => {
    const { cookies, csrfToken } = await signIn('carla');
    const csrfOnly = cookies.split('; ')[0];

    const response = await submit(csrfOnly, csrfToken, code(secret)).expect(
      200,
    );

    expect(response.text).toContain('Your verification expired.');
    expect(response.text).toContain(`action="${authPath}?`);
  });

  it('sets up the authenticator at sign-in when the realm requires MFA', async () => {
    await prisma.realm.update({
      where: { name: realmName },
      data: { otpRequired: true },
    });

    try {
      const { page, cookies, csrfToken } = await signIn('dani');
      expect(page.text).toContain('<svg class="qr"');
      const shownSecret = /<code class="secret">([A-Z2-7]+)<\/code>/.exec(
        page.text,
      )![1];

      const codesPage = await submit(
        cookies,
        csrfToken,
        code(base32Decode(shownSecret)),
      ).expect(200);
      const recoveryCodes = [
        ...codesPage.text.matchAll(/<li>([a-z2-7-]{19})<\/li>/g),
      ].map((match) => match[1]);
      expect(recoveryCodes).toHaveLength(10);
      expect(cookie(codesPage, 'GATEHOUSE_SESSION')).toBeUndefined();

      await submit(cookies, csrfToken, '').expect(303);

      const dani = await prisma.user.findFirstOrThrow({
        where: userWhere('dani'),
      });
      expect(dani.otpSecret).toBeTruthy();
      expect(dani.otpSecret).not.toContain(shownSecret);

      const later = await signIn('dani');
      expect(later.page.text).toContain('Two-step verification');
      await submit(later.cookies, later.csrfToken, recoveryCodes[0]).expect(
        303,
      );
      await expect(
        prisma.recoveryCode.count({
          where: { userId: dani.id, usedAt: null },
        }),
      ).resolves.toBe(9);
    } finally {
      await prisma.realm.update({
        where: { name: realmName },
        data: { otpRequired: false },
      });
    }
  });
});
