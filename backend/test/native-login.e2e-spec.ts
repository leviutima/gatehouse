import { createHash, randomBytes } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CreateClientUseCase } from '../src/modules/clients/application/use-cases/create-client.use-case.js';
import { ClientType } from '../src/modules/clients/domain/client-type.js';
import { GrantType } from '../src/modules/clients/domain/grant-type.js';
import { totpCode, totpStep } from '../src/modules/mfa/domain/totp.js';
import { CreateUserUseCase } from '../src/modules/users/application/use-cases/create-user.use-case.js';
import { UserRepository } from '../src/modules/users/domain/repositories/user.repository.js';
import { KeyEncryptor } from '../src/shared/application/crypto/key-encryptor.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';

describe('Native login (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const realmName = `native-${Date.now()}`;
  const base = `/realms/${realmName}/protocol/openid-connect`;
  const redirectUri = 'lifehub://callback';
  const password = 'a-long-enough-password';
  const secret = Buffer.alloc(20, 7);
  const verifier = randomBytes(32).toString('base64url');
  const authorization = {
    client_id: 'app',
    redirect_uri: redirectUri,
    scope: 'openid',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  };

  const post = (path: string, body: Record<string, string>) =>
    request(app.getHttpServer())
      .post(`${base}/${path}`)
      .type('form')
      .send(body);
  const challenge = (body: Record<string, string>) =>
    post('auth/challenge', { ...authorization, ...body });
  const exchange = (code: string, codeVerifier = verifier) =>
    post('token', {
      grant_type: 'authorization_code',
      client_id: 'app',
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    });
  const otp = () => totpCode(secret, totpStep(new Date()));

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.realm.create({
      data: { name: realmName, displayName: 'Life Hub' },
    });
    for (const [clientId, nativeLogin] of [
      ['app', true],
      ['web', false],
    ] as const) {
      await app.get(CreateClientUseCase).execute({
        realmName,
        clientId,
        name: clientId,
        type: ClientType.PUBLIC,
        redirectUris: [redirectUri],
        grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.REFRESH_TOKEN],
        nativeLogin,
      });
    }
    for (const username of ['ana', 'bia', 'caio', 'duda']) {
      await app.get(CreateUserUseCase).execute({
        realmName,
        username,
        email: `${username}@hub.example`,
        password,
      });
    }
    const bia = await prisma.user.findFirstOrThrow({
      where: { username: 'bia', realm: { name: realmName } },
    });
    await app
      .get(UserRepository)
      .enrollOtp(
        bia.id,
        app.get(KeyEncryptor).encrypt(secret.toString('base64url')),
      );
  });

  afterAll(async () => {
    await prisma.realm.deleteMany({ where: { name: realmName } });
    await app.close();
  });

  it('signs in without a browser and keeps the session with refresh tokens', async () => {
    const response = await challenge({ username: 'ana', password })
      .expect(200)
      .expect('Cache-Control', 'no-store');
    expect(response.headers['set-cookie']).toBeUndefined();

    const { body } = response as { body: { authorization_code: string } };
    const tokens = await exchange(body.authorization_code).expect(200);
    const { refresh_token } = tokens.body as { refresh_token: string };
    await post('token', {
      grant_type: 'refresh_token',
      client_id: 'app',
      refresh_token,
    }).expect(200);

    await expect(
      prisma.auditEvent.count({
        where: { realm: { name: realmName }, type: 'sign_in' },
      }),
    ).resolves.toBe(1);
  });

  it('only gives tokens to whoever holds the PKCE verifier', async () => {
    const { body } = (await challenge({ username: 'ana', password }).expect(
      200,
    )) as { body: { authorization_code: string } };

    await exchange(
      body.authorization_code,
      randomBytes(32).toString('base64url'),
    ).expect(400);
  });

  it('answers the same for a wrong password and an unknown user', async () => {
    const wrong = await challenge({ username: 'ana', password: 'nope' });
    const unknown = await challenge({ username: 'nobody', password });

    expect(wrong.status).toBe(403);
    expect(wrong.body).toMatchObject({ error: 'access_denied' });
    expect(unknown.status).toBe(403);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('locks the user after too many wrong passwords, like the login page', async () => {
    const { maxLoginFailures } = await prisma.realm.update({
      where: { name: realmName },
      data: { bruteForceProtected: true, maxLoginFailures: 3 },
    });
    for (let attempt = 0; attempt < maxLoginFailures; attempt += 1) {
      await challenge({ username: 'caio', password: 'nope' }).expect(403);
    }

    await challenge({ username: 'caio', password }).expect(403);
  });

  it('asks for the code, accepts another try and then signs in', async () => {
    const first = await challenge({ username: 'bia', password }).expect(403);
    expect(first.body).toEqual({
      error: 'insufficient_authorization',
      error_description: expect.any(String),
      auth_session: expect.any(String),
    });
    const { auth_session } = first.body as { auth_session: string };

    const wrong = await challenge({ auth_session, otp: '000000' }).expect(403);
    expect(wrong.body).toMatchObject({ error: 'access_denied', auth_session });

    const right = await challenge({ auth_session, otp: otp() }).expect(200);
    const { authorization_code } = right.body as { authorization_code: string };
    await exchange(authorization_code).expect(200);

    const reused = await challenge({ auth_session, otp: otp() }).expect(403);
    expect(reused.body).toMatchObject({ error: 'invalid_session' });
  });

  it('sends the user to the browser when two-step verification is still to be set up', async () => {
    await prisma.realm.update({
      where: { name: realmName },
      data: { otpRequired: true },
    });
    try {
      const { body } = await challenge({ username: 'duda', password }).expect(
        403,
      );
      expect(body).toEqual({
        error: 'redirect_to_web',
        error_description: expect.any(String),
      });
    } finally {
      await prisma.realm.update({
        where: { name: realmName },
        data: { otpRequired: false },
      });
    }
  });

  it('refuses a client that was not allowed to, before looking at the password', async () => {
    const right = await challenge({
      client_id: 'web',
      username: 'ana',
      password,
    }).expect(400);
    const wrong = await challenge({
      client_id: 'web',
      username: 'ana',
      password: 'nope',
    }).expect(400);

    expect(right.body).toMatchObject({ error: 'unauthorized_client' });
    expect(wrong.body).toEqual(right.body);
  });

  it.each([
    ['an unknown client', { client_id: 'ghost' }],
    ['an unregistered redirect_uri', { redirect_uri: 'evil://callback' }],
    ['the plain PKCE method', { code_challenge_method: 'plain' }],
  ])('refuses %s', async (_name, change) => {
    const { body } = await challenge({
      username: 'ana',
      password,
      ...change,
    }).expect(400);

    expect(body).toMatchObject({ error: 'invalid_request' });
  });
});
