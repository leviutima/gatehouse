import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CreateClientUseCase } from '../src/modules/clients/application/use-cases/create-client.use-case.js';
import { ClientType } from '../src/modules/clients/domain/client-type.js';
import { GrantType } from '../src/modules/clients/domain/grant-type.js';
import { CreateUserUseCase } from '../src/modules/users/application/use-cases/create-user.use-case.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';
import { signInThroughBrowser } from './support/browser-login.js';

interface TokenBody {
  access_token: string;
  refresh_token?: string;
}

describe('Token revocation (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let billingSecret: string;
  const realmName = `revoke-${Date.now()}`;
  const protocolPath = `/realms/${realmName}/protocol/openid-connect`;
  const appOrigin = 'https://app.example.com';
  const redirectUri = `${appOrigin}/callback`;
  const password = 'a-long-enough-password';

  const http = () => request(app.getHttpServer());

  async function userTokens(clientId = 'app'): Promise<TokenBody> {
    const login = await signInThroughBrowser(app, {
      realm: realmName,
      clientId,
      redirectUri,
      identifier: 'ana',
      password,
    });
    const { body } = await http()
      .post(`${protocolPath}/token`)
      .type('form')
      .send({
        grant_type: 'authorization_code',
        client_id: clientId,
        code: login.code,
        redirect_uri: redirectUri,
        code_verifier: login.pkce.verifier,
      })
      .expect(200);
    return body as TokenBody;
  }

  async function billingToken(): Promise<string> {
    const { body } = await http()
      .post(`${protocolPath}/token`)
      .type('form')
      .auth('billing', billingSecret)
      .send({ grant_type: 'client_credentials' })
      .expect(200);
    return (body as TokenBody).access_token;
  }

  const revoke = (form: Record<string, string>) =>
    http().post(`${protocolPath}/revoke`).type('form').send(form);

  const userInfo = (accessToken: string) =>
    http()
      .get(`${protocolPath}/userinfo`)
      .auth(accessToken, { type: 'bearer' });

  const refresh = (refreshToken: string) =>
    http().post(`${protocolPath}/token`).type('form').send({
      grant_type: 'refresh_token',
      client_id: 'app',
      refresh_token: refreshToken,
    });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.realm.create({
      data: { name: realmName, displayName: 'Revocation Shop' },
    });
    const createClient = app.get(CreateClientUseCase);
    for (const clientId of ['app', 'other-app']) {
      await createClient.execute({
        realmName,
        clientId,
        name: clientId,
        type: ClientType.PUBLIC,
        redirectUris: [redirectUri],
        webOrigins: [appOrigin],
        grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.REFRESH_TOKEN],
      });
    }
    const billing = await createClient.execute({
      realmName,
      clientId: 'billing',
      name: 'Billing',
      type: ClientType.CONFIDENTIAL,
      redirectUris: [],
      grantTypes: [GrantType.CLIENT_CREDENTIALS],
    });
    billingSecret = billing.secret!;
    await app.get(CreateUserUseCase).execute({
      realmName,
      username: 'ana',
      email: 'ana@shop.example',
      password,
    });
  });

  afterAll(async () => {
    await prisma.realm.deleteMany({ where: { name: realmName } });
    await app.close();
  });

  it('revokes an access token and leaves the rest of the login alone', async () => {
    const tokens = await userTokens();
    await userInfo(tokens.access_token).expect(200);

    await revoke({ client_id: 'app', token: tokens.access_token })
      .expect(200)
      .expect('Cache-Control', 'no-store');

    await userInfo(tokens.access_token).expect(401);
    const { body: refreshed } = await refresh(tokens.refresh_token!).expect(
      200,
    );
    await userInfo((refreshed as TokenBody).access_token).expect(200);
  });

  it('revokes a refresh token together with its whole family and their access tokens', async () => {
    const tokens = await userTokens();
    const { body } = await refresh(tokens.refresh_token!).expect(200);
    const rotated = body as TokenBody;
    await userInfo(tokens.access_token).expect(200);
    await userInfo(rotated.access_token).expect(200);

    await revoke({
      client_id: 'app',
      token: tokens.refresh_token!,
      token_type_hint: 'refresh_token',
    }).expect(200);

    await refresh(rotated.refresh_token!)
      .expect(400)
      .expect(({ body: error }) => expect(error.error).toBe('invalid_grant'));
    await userInfo(tokens.access_token).expect(401);
    await userInfo(rotated.access_token).expect(401);
  });

  it('keeps the other logins of the same user alive', async () => {
    const first = await userTokens();
    const second = await userTokens();

    await revoke({
      client_id: 'app',
      token: first.refresh_token!,
      token_type_hint: 'refresh_token',
    }).expect(200);

    await userInfo(first.access_token).expect(401);
    await userInfo(second.access_token).expect(200);
    await refresh(second.refresh_token!).expect(200);
  });

  it('lets a confidential client revoke its own token with HTTP Basic', async () => {
    const token = await billingToken();
    await userInfo(token).expect(403);

    await http()
      .post(`${protocolPath}/revoke`)
      .type('form')
      .auth('billing', billingSecret)
      .send({ token })
      .expect(200);

    await userInfo(token).expect(401);
  });

  it('answers 200 without revoking a token of another client', async () => {
    const tokens = await userTokens('other-app');

    await revoke({ client_id: 'app', token: tokens.access_token }).expect(200);
    await revoke({ client_id: 'app', token: tokens.refresh_token! }).expect(
      200,
    );

    await userInfo(tokens.access_token).expect(200);
    await http()
      .post(`${protocolPath}/token`)
      .type('form')
      .send({
        grant_type: 'refresh_token',
        client_id: 'other-app',
        refresh_token: tokens.refresh_token,
      })
      .expect(200);
  });

  it('answers 200 for a token it does not know', () => {
    return revoke({ client_id: 'app', token: 'not-a-token' })
      .expect(200)
      .expect(({ text }) => expect(text).toBe(''));
  });

  it('requires the token', () => {
    return revoke({ client_id: 'app' })
      .expect(400)
      .expect(({ body }) => expect(body.error).toBe('invalid_request'));
  });

  it('rejects a client that fails authentication', async () => {
    const token = await billingToken();

    await http()
      .post(`${protocolPath}/revoke`)
      .type('form')
      .auth('billing', 'wrong-secret')
      .send({ token })
      .expect(401)
      .expect(({ body }) => expect(body.error).toBe('invalid_client'));
    await userInfo(token).expect(403);
  });

  it('only accepts a form-encoded body', () => {
    return http()
      .post(`${protocolPath}/revoke`)
      .send({ client_id: 'app', token: 'anything' })
      .expect(400)
      .expect(({ body }) => expect(body.error).toBe('invalid_request'));
  });

  it('lets a registered browser origin call it', async () => {
    const response = await http()
      .options(`${protocolPath}/revoke`)
      .set('Origin', appOrigin)
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);

    expect(response.headers['access-control-allow-origin']).toBe(appOrigin);
  });

  it('answers 404 for an unknown realm', () => {
    return http()
      .post('/realms/missing-realm/protocol/openid-connect/revoke')
      .type('form')
      .send({ client_id: 'app', token: 'anything' })
      .expect(404);
  });
});
