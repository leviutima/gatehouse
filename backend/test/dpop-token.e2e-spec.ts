import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { decodeJwt } from 'jose';
import request, { Response } from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CreateClientUseCase } from '../src/modules/clients/application/use-cases/create-client.use-case.js';
import { ClientType } from '../src/modules/clients/domain/client-type.js';
import { GrantType } from '../src/modules/clients/domain/grant-type.js';
import { DpopTestKey } from '../src/modules/dpop/testing/dpop-test-key.js';
import { RealmIssuer } from '../src/modules/oidc/application/realm-issuer.js';
import { CreateUserUseCase } from '../src/modules/users/application/use-cases/create-user.use-case.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';
import { signInThroughBrowser } from './support/browser-login.js';

interface TokenBody {
  access_token: string;
  token_type: string;
  refresh_token?: string;
}

describe('DPoP at the token endpoint (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let tokenUrl: string;
  let billingSecret: string;
  let strictSecret: string;
  let key: DpopTestKey;
  const realmName = `dpop-${Date.now()}`;
  const tokenPath = `/realms/${realmName}/protocol/openid-connect/token`;
  const redirectUri = 'https://app.example.com/callback';
  const password = 'a-long-enough-password';

  const http = () => request(app.getHttpServer());

  const post = (form: Record<string, string>, proof?: string) => {
    const call = http().post(tokenPath).type('form');
    return proof === undefined
      ? call.send(form)
      : call.set('DPoP', proof).send(form);
  };

  const nonceOf = (response: Response) =>
    response.headers['dpop-nonce'] as string;

  async function currentNonce(): Promise<string> {
    return nonceOf(await post({ grant_type: 'none' }));
  }

  async function proof(withKey = key, nonce?: string): Promise<string> {
    return withKey.proof({
      method: 'POST',
      url: tokenUrl,
      nonce: nonce ?? (await currentNonce()),
    });
  }

  async function signIn(dpopJkt?: string) {
    return signInThroughBrowser(app, {
      realm: realmName,
      clientId: 'spa',
      dpopJkt,
      redirectUri,
      identifier: 'ana',
      password,
    });
  }

  const exchangeForm = (login: Awaited<ReturnType<typeof signIn>>) => ({
    grant_type: 'authorization_code',
    client_id: 'spa',
    code: login.code,
    redirect_uri: redirectUri,
    code_verifier: login.pkce.verifier,
  });

  const refreshForm = (refreshToken: string) => ({
    grant_type: 'refresh_token',
    client_id: 'spa',
    refresh_token: refreshToken,
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    tokenUrl = `${app.get(RealmIssuer).forRealm(realmName)}/protocol/openid-connect/token`;
    key = await DpopTestKey.generate();

    await prisma.realm.create({
      data: { name: realmName, displayName: 'DPoP Shop' },
    });
    const createClient = app.get(CreateClientUseCase);
    await createClient.execute({
      realmName,
      clientId: 'spa',
      name: 'SPA',
      type: ClientType.PUBLIC,
      redirectUris: [redirectUri],
      grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.REFRESH_TOKEN],
    });
    for (const [clientId, requireDpop] of [
      ['billing', false],
      ['strict', true],
    ] as const) {
      const { secret } = await createClient.execute({
        realmName,
        clientId,
        name: clientId,
        type: ClientType.CONFIDENTIAL,
        redirectUris: [],
        grantTypes: [GrantType.CLIENT_CREDENTIALS],
        requireDpop,
      });
      if (requireDpop) {
        strictSecret = secret!;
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

  const clientCredentials = (secret: string, dpop?: string) =>
    post(
      {
        grant_type: 'client_credentials',
        client_id: secret === strictSecret ? 'strict' : 'billing',
        client_secret: secret,
      },
      dpop,
    );

  it('asks for a nonce first, then binds the token to the key of the proof', async () => {
    const first = await clientCredentials(
      billingSecret,
      await key.proof({ method: 'POST', url: tokenUrl }),
    )
      .expect(400)
      .expect(({ body }) => expect(body.error).toBe('use_dpop_nonce'));

    const { body } = await clientCredentials(
      billingSecret,
      await proof(key, nonceOf(first)),
    ).expect(200);

    expect((body as TokenBody).token_type).toBe('DPoP');
    expect(decodeJwt((body as TokenBody).access_token).cnf).toEqual({
      jkt: key.thumbprint,
    });
  });

  it('hands out a fresh nonce on every response', async () => {
    const response = await clientCredentials(billingSecret).expect(200);

    expect(nonceOf(response)).toMatch(/^\d+\.[\w-]+$/);
  });

  it('still issues bearer tokens to a client that sends no proof', async () => {
    const { body } = await clientCredentials(billingSecret).expect(200);

    expect((body as TokenBody).token_type).toBe('Bearer');
    expect(decodeJwt((body as TokenBody).access_token)).not.toHaveProperty(
      'cnf',
    );
  });

  it('refuses a client that requires DPoP but sent no proof', async () => {
    await clientCredentials(strictSecret)
      .expect(400)
      .expect(({ body }) => expect(body.error).toBe('invalid_dpop_proof'));
    await clientCredentials(strictSecret, await proof()).expect(200);
  });

  it('refuses a proof used twice', async () => {
    const reused = await proof();

    await clientCredentials(billingSecret, reused).expect(200);
    await clientCredentials(billingSecret, reused)
      .expect(400)
      .expect(({ body }) => expect(body.error).toBe('invalid_dpop_proof'));
  });

  it('refuses a proof made for another URL', async () => {
    const elsewhere = await key.proof({
      method: 'POST',
      url: `${tokenUrl}/elsewhere`,
      nonce: await currentNonce(),
    });

    await clientCredentials(billingSecret, elsewhere)
      .expect(400)
      .expect(({ body }) => expect(body.error).toBe('invalid_dpop_proof'));
  });

  it('keeps the authorization code usable after asking for a nonce', async () => {
    const login = await signIn();
    const first = await post(
      exchangeForm(login),
      await key.proof({ method: 'POST', url: tokenUrl }),
    )
      .expect(400)
      .expect(({ body }) => expect(body.error).toBe('use_dpop_nonce'));

    const { body } = await post(
      exchangeForm(login),
      await proof(key, nonceOf(first)),
    ).expect(200);
    expect((body as TokenBody).token_type).toBe('DPoP');
  });

  it('binds the code to the key named at the authorization endpoint', async () => {
    const login = await signIn(key.thumbprint);

    const { body } = await post(exchangeForm(login), await proof()).expect(200);
    expect(decodeJwt((body as TokenBody).access_token).cnf).toEqual({
      jkt: key.thumbprint,
    });
  });

  it('refuses a bound code exchanged with another key or without a proof', async () => {
    const thief = await DpopTestKey.generate();
    const stolen = await signIn(key.thumbprint);
    const bare = await signIn(key.thumbprint);

    await post(exchangeForm(stolen), await proof(thief))
      .expect(400)
      .expect(({ body }) => expect(body.error).toBe('invalid_dpop_proof'));
    await post(exchangeForm(bare))
      .expect(400)
      .expect(({ body }) => expect(body.error).toBe('invalid_dpop_proof'));
  });

  it('burns a bound code once someone tried it with the wrong key', async () => {
    const thief = await DpopTestKey.generate();
    const login = await signIn(key.thumbprint);
    await post(exchangeForm(login), await proof(thief)).expect(400);

    await post(exchangeForm(login), await proof())
      .expect(400)
      .expect(({ body }) => expect(body.error).toBe('invalid_grant'));
  });

  it('binds the refresh token of a public client to its key', async () => {
    const { body } = await post(
      exchangeForm(await signIn()),
      await proof(),
    ).expect(200);
    const refreshToken = (body as TokenBody).refresh_token!;
    const thief = await DpopTestKey.generate();

    await post(refreshForm(refreshToken))
      .expect(400)
      .expect(({ body: error }) =>
        expect(error.error).toBe('invalid_dpop_proof'),
      );
    await post(refreshForm(refreshToken), await proof(thief))
      .expect(400)
      .expect(({ body: error }) =>
        expect(error.error).toBe('invalid_dpop_proof'),
      );

    const { body: refreshed } = await post(
      refreshForm(refreshToken),
      await proof(),
    ).expect(200);
    expect((refreshed as TokenBody).token_type).toBe('DPoP');
    expect(decodeJwt((refreshed as TokenBody).access_token).cnf).toEqual({
      jkt: key.thumbprint,
    });
  });

  it('leaves the refresh token of a bearer login unbound', async () => {
    const { body } = await post(exchangeForm(await signIn())).expect(200);

    const { body: refreshed } = await post(
      refreshForm((body as TokenBody).refresh_token!),
    ).expect(200);
    expect((refreshed as TokenBody).token_type).toBe('Bearer');
  });
});
