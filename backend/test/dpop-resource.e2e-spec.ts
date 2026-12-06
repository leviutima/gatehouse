import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request, { Response } from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CreateClientUseCase } from '../src/modules/clients/application/use-cases/create-client.use-case.js';
import { ClientType } from '../src/modules/clients/domain/client-type.js';
import { GrantType } from '../src/modules/clients/domain/grant-type.js';
import { DpopTestKey } from '../src/modules/dpop/testing/dpop-test-key.js';
import { CreateUserUseCase } from '../src/modules/users/application/use-cases/create-user.use-case.js';
import type { Env } from '../src/shared/infrastructure/config/env.schema.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';
import { signInThroughBrowser } from './support/browser-login.js';

interface TokenBody {
  access_token: string;
  token_type: string;
}

describe('DPoP at the resource server (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let baseUrl: string;
  let key: DpopTestKey;
  const realmName = `dpop-rs-${Date.now()}`;
  const protocolPath = `/realms/${realmName}/protocol/openid-connect`;
  const userInfoPath = `${protocolPath}/userinfo`;
  const redirectUri = 'https://app.example.com/callback';
  const password = 'a-long-enough-password';

  const http = () => request(app.getHttpServer());

  const nonceOf = (response: Response) =>
    response.headers['dpop-nonce'] as string;

  async function freshNonce(): Promise<string> {
    return nonceOf(
      await http()
        .post(`${protocolPath}/token`)
        .type('form')
        .send({ grant_type: 'none' }),
    );
  }

  async function tokenFor(dpop: boolean): Promise<string> {
    const login = await signInThroughBrowser(app, {
      realm: realmName,
      clientId: 'spa',
      redirectUri,
      identifier: 'ana',
      password,
    });
    const proof = dpop
      ? await key.proof({
          method: 'POST',
          url: `${baseUrl}${protocolPath}/token`,
          nonce: await freshNonce(),
        })
      : undefined;
    const call = http().post(`${protocolPath}/token`).type('form');
    const { body } = await (
      proof === undefined ? call : call.set('DPoP', proof)
    )
      .send({
        grant_type: 'authorization_code',
        client_id: 'spa',
        code: login.code,
        redirect_uri: redirectUri,
        code_verifier: login.pkce.verifier,
      })
      .expect(200);
    return (body as TokenBody).access_token;
  }

  async function proofFor(
    token: string,
    options: { nonce?: string | null; withKey?: DpopTestKey } = {},
  ): Promise<string> {
    const nonce =
      options.nonce === null
        ? undefined
        : (options.nonce ?? (await freshNonce()));
    return (options.withKey ?? key).proof({
      method: 'GET',
      url: `${baseUrl}${userInfoPath}`,
      accessToken: token,
      nonce,
    });
  }

  const userInfo = (authorization: string, proof?: string) => {
    const call = http().get(userInfoPath).set('Authorization', authorization);
    return proof === undefined ? call : call.set('DPoP', proof);
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    baseUrl = app
      .get<ConfigService<Env, true>>(ConfigService)
      .get('GATEHOUSE_ISSUER', { infer: true });
    key = await DpopTestKey.generate();

    await prisma.realm.create({
      data: { name: realmName, displayName: 'DPoP Resource Shop' },
    });
    await app.get(CreateClientUseCase).execute({
      realmName,
      clientId: 'spa',
      name: 'SPA',
      type: ClientType.PUBLIC,
      redirectUris: [redirectUri],
      grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.REFRESH_TOKEN],
    });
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

  it('serves a bound token presented with a proof of its key', async () => {
    const token = await tokenFor(true);

    const response = await userInfo(
      `DPoP ${token}`,
      await proofFor(token),
    ).expect(200);

    expect(response.body).toMatchObject({ preferred_username: 'ana' });
    expect(nonceOf(response)).toMatch(/^\d+\.[\w-]+$/);
  });

  it('refuses a stolen bound token presented as a bearer token', async () => {
    const token = await tokenFor(true);

    await userInfo(`Bearer ${token}`)
      .expect(401)
      .expect('WWW-Authenticate', 'Bearer error="invalid_token"');
  });

  it('refuses a stolen bound token with a proof of another key', async () => {
    const token = await tokenFor(true);
    const thief = await DpopTestKey.generate();

    await userInfo(`DPoP ${token}`, await proofFor(token, { withKey: thief }))
      .expect(401)
      .expect(
        'WWW-Authenticate',
        'DPoP error="invalid_dpop_proof", algs="ES256"',
      );
  });

  it('asks for a nonce and accepts the retry that carries it', async () => {
    const token = await tokenFor(true);

    const first = await userInfo(
      `DPoP ${token}`,
      await proofFor(token, { nonce: null }),
    )
      .expect(401)
      .expect('WWW-Authenticate', 'DPoP error="use_dpop_nonce", algs="ES256"');

    await userInfo(
      `DPoP ${token}`,
      await proofFor(token, { nonce: nonceOf(first) }),
    ).expect(200);
  });

  it('refuses a proof replayed by someone who copied the request', async () => {
    const token = await tokenFor(true);
    const proof = await proofFor(token);

    await userInfo(`DPoP ${token}`, proof).expect(200);
    await userInfo(`DPoP ${token}`, proof)
      .expect(401)
      .expect(
        'WWW-Authenticate',
        'DPoP error="invalid_dpop_proof", algs="ES256"',
      );
  });

  it('keeps serving plain bearer tokens', async () => {
    await userInfo(`Bearer ${await tokenFor(false)}`).expect(200);
  });

  it('challenges a request without a token with both schemes', () => {
    return http()
      .get(userInfoPath)
      .expect(401)
      .expect('WWW-Authenticate', 'Bearer, DPoP algs="ES256"');
  });
});
