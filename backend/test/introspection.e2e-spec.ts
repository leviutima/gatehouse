import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { decodeJwt } from 'jose';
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

describe('Token introspection (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let apiSecret: string;
  let billingSecret: string;
  const realmName = `introspect-${Date.now()}`;
  const protocolPath = `/realms/${realmName}/protocol/openid-connect`;
  const introspectPath = `${protocolPath}/token/introspect`;
  const redirectUri = 'https://app.example.com/callback';
  const password = 'a-long-enough-password';

  const http = () => request(app.getHttpServer());

  async function userTokens(): Promise<TokenBody> {
    const login = await signInThroughBrowser(app, {
      realm: realmName,
      clientId: 'app',
      redirectUri,
      identifier: 'ana',
      password,
    });
    const { body } = await http()
      .post(`${protocolPath}/token`)
      .type('form')
      .send({
        grant_type: 'authorization_code',
        client_id: 'app',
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

  const introspect = (token: string) =>
    http()
      .post(introspectPath)
      .type('form')
      .auth('api', apiSecret)
      .send({ token })
      .expect(200)
      .expect('Cache-Control', 'no-store');

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.realm.create({
      data: { name: realmName, displayName: 'Introspection Shop' },
    });
    const createClient = app.get(CreateClientUseCase);
    await createClient.execute({
      realmName,
      clientId: 'app',
      name: 'App',
      type: ClientType.PUBLIC,
      redirectUris: [redirectUri],
      grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.REFRESH_TOKEN],
    });
    for (const clientId of ['api', 'billing']) {
      const { secret } = await createClient.execute({
        realmName,
        clientId,
        name: clientId,
        type: ClientType.CONFIDENTIAL,
        redirectUris: [],
        grantTypes: [GrantType.CLIENT_CREDENTIALS],
      });
      if (clientId === 'api') {
        apiSecret = secret!;
      } else {
        billingSecret = secret!;
      }
    }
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

  it('describes an active user token to a resource server', async () => {
    const { access_token } = await userTokens();
    const claims = decodeJwt(access_token);

    const { body } = await introspect(access_token);

    expect(body).toMatchObject({
      active: true,
      token_type: 'Bearer',
      username: 'ana',
      client_id: 'app',
      sub: claims.sub,
      iss: claims.iss,
      exp: claims.exp,
      iat: claims.iat,
      jti: claims.jti,
      sid: claims.sid,
      scope: 'openid profile email',
    });
  });

  it('describes an active service token without a username', async () => {
    const { body } = await introspect(await billingToken());

    expect(body).toMatchObject({ active: true, client_id: 'billing' });
    expect(body).not.toHaveProperty('username');
  });

  it('sees a token revoked a moment ago', async () => {
    const { access_token } = await userTokens();

    await http()
      .post(`${protocolPath}/revoke`)
      .type('form')
      .send({ client_id: 'app', token: access_token })
      .expect(200);

    const { body } = await introspect(access_token);
    expect(body).toEqual({ active: false });
  });

  it('sees the tokens of a user who signed out', async () => {
    const { access_token } = await userTokens();
    await prisma.session.deleteMany({
      where: { id: decodeJwt(access_token).sid as string },
    });

    const { body } = await introspect(access_token);
    expect(body).toEqual({ active: false });
  });

  it('answers active false for something that is not a token', async () => {
    const { body } = await introspect('not-a-token');

    expect(body).toEqual({ active: false });
  });

  it('answers active false for a refresh token, which it does not introspect', async () => {
    const { refresh_token } = await userTokens();

    const { body } = await introspect(refresh_token!);
    expect(body).toEqual({ active: false });
  });

  it('refuses a public client', async () => {
    const { access_token } = await userTokens();

    await http()
      .post(introspectPath)
      .type('form')
      .send({ client_id: 'app', token: access_token })
      .expect(401)
      .expect(({ body }) => expect(body.error).toBe('invalid_client'));
  });

  it('refuses a client with the wrong secret', () => {
    return http()
      .post(introspectPath)
      .type('form')
      .auth('api', 'wrong-secret')
      .send({ token: 'anything' })
      .expect(401)
      .expect(({ body }) => expect(body.error).toBe('invalid_client'));
  });

  it('requires the token', () => {
    return http()
      .post(introspectPath)
      .type('form')
      .auth('api', apiSecret)
      .send({})
      .expect(400)
      .expect(({ body }) => expect(body.error).toBe('invalid_request'));
  });

  it('answers 404 for an unknown realm', () => {
    return http()
      .post('/realms/missing-realm/protocol/openid-connect/token/introspect')
      .type('form')
      .auth('api', apiSecret)
      .send({ token: 'anything' })
      .expect(404);
  });
});
