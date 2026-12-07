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
import { userAccessToken } from './support/user-access-token.js';

interface SessionBody {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  clients: string[];
  current: boolean;
}

describe('Admin user sessions (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const suffix = Date.now();
  const shop = `sessions-shop-${suffix}`;
  const other = `sessions-other-${suffix}`;
  const redirectUri = 'https://app.example.com/callback';
  const password = 'a-long-enough-password';
  const tokenPath = `/realms/${shop}/protocol/openid-connect/token`;
  const userinfoPath = `/realms/${shop}/protocol/openid-connect/userinfo`;
  let globalToken: string;
  let anaId: string;
  let biaId: string;

  const http = () => request(app.getHttpServer());
  const sessionsPath = (userId: string) =>
    `/admin/realms/${shop}/users/${userId}/sessions`;
  const adminToken = () => userAccessToken(app, shop, anaId);

  async function createRealm(name: string) {
    await http()
      .post('/admin/realms')
      .auth(globalToken, { type: 'bearer' })
      .send({
        name,
        displayName: name,
        admin: { username: 'ana', email: `ana@${name}.example`, password },
      })
      .expect(201);
    const admin = await prisma.user.findFirstOrThrow({
      where: { username: 'ana', realm: { name } },
    });
    return admin.id;
  }

  async function signInBia(userAgent: string) {
    return signInThroughBrowser(app, {
      realm: shop,
      clientId: 'web',
      redirectUri,
      identifier: 'bia',
      password,
      userAgent,
    });
  }

  async function sessionsOf(userId: string): Promise<SessionBody[]> {
    const { body } = await http()
      .get(sessionsPath(userId))
      .auth(await adminToken(), { type: 'bearer' })
      .expect(200);
    return body as SessionBody[];
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    const masterAdmin = await prisma.userRole.findFirstOrThrow({
      where: { role: { name: 'admin', realm: { name: 'master' } } },
    });
    globalToken = await userAccessToken(app, 'master', masterAdmin.userId);
    anaId = await createRealm(shop);
    await createRealm(other);
    await app.get(CreateClientUseCase).execute({
      realmName: shop,
      clientId: 'web',
      name: 'Web',
      type: ClientType.PUBLIC,
      redirectUris: [redirectUri],
      grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.REFRESH_TOKEN],
    });
    const bia = await app.get(CreateUserUseCase).execute({
      realmName: shop,
      username: 'bia',
      email: 'bia@shop.example',
      password,
    });
    biaId = bia.id;
  });

  afterAll(async () => {
    await prisma.realm.deleteMany({ where: { name: { in: [shop, other] } } });
    await app.close();
  });

  it('lists where the user is signed in, most recent first', async () => {
    const laptop = await signInBia('Laptop Browser');
    const { body: tokens } = await http()
      .post(tokenPath)
      .type('form')
      .send({
        grant_type: 'authorization_code',
        client_id: 'web',
        code: laptop.code,
        redirect_uri: redirectUri,
        code_verifier: laptop.pkce.verifier,
      })
      .expect(200);
    expect(tokens.refresh_token).toEqual(expect.any(String));
    await signInBia('Phone Browser');

    const sessions = await sessionsOf(biaId);

    expect(sessions).toEqual([
      {
        id: expect.any(String),
        startedAt: expect.any(String),
        lastSeenAt: expect.any(String),
        expiresAt: expect.any(String),
        amr: ['pwd'],
        ipAddress: expect.stringMatching(/127\.0\.0\.1|::1/),
        userAgent: 'Phone Browser',
        clients: [],
        current: false,
      },
      expect.objectContaining({
        userAgent: 'Laptop Browser',
        clients: ['web'],
        current: false,
      }),
    ]);
  });

  it('marks the session the request was made with', async () => {
    const sessions = await sessionsOf(anaId);

    expect(sessions.filter((session) => session.current)).toHaveLength(1);
  });

  it('ends one session so its tokens stop working at once', async () => {
    const laptop = await signInBia('Tablet Browser');
    const { body: tokens } = await http()
      .post(tokenPath)
      .type('form')
      .send({
        grant_type: 'authorization_code',
        client_id: 'web',
        code: laptop.code,
        redirect_uri: redirectUri,
        code_verifier: laptop.pkce.verifier,
      })
      .expect(200);
    const tablet = (await sessionsOf(biaId)).find(
      (session) => session.userAgent === 'Tablet Browser',
    )!;
    await http()
      .get(userinfoPath)
      .auth(tokens.access_token as string, { type: 'bearer' })
      .expect(200);

    await http()
      .delete(`${sessionsPath(biaId)}/${tablet.id}`)
      .auth(await adminToken(), { type: 'bearer' })
      .expect(204);

    await http()
      .get(userinfoPath)
      .auth(tokens.access_token as string, { type: 'bearer' })
      .expect(401);
    await http()
      .post(tokenPath)
      .type('form')
      .send({
        grant_type: 'refresh_token',
        client_id: 'web',
        refresh_token: tokens.refresh_token,
      })
      .expect(400);
    const left = await sessionsOf(biaId);
    expect(left.map((session) => session.userAgent)).toEqual([
      'Phone Browser',
      'Laptop Browser',
    ]);
  });

  it('does not end a session of another user through this user', async () => {
    const [anaSession] = await sessionsOf(anaId);

    await http()
      .delete(`${sessionsPath(biaId)}/${anaSession.id}`)
      .auth(await adminToken(), { type: 'bearer' })
      .expect(404);
  });

  it('ends every session of the user', async () => {
    await http()
      .delete(sessionsPath(biaId))
      .auth(await adminToken(), { type: 'bearer' })
      .expect(204);

    await expect(sessionsOf(biaId)).resolves.toEqual([]);
  });

  it('does not let the admin of another realm see the sessions', async () => {
    const otherAdmin = await prisma.user.findFirstOrThrow({
      where: { username: 'ana', realm: { name: other } },
    });
    const token = await userAccessToken(app, other, otherAdmin.id);

    await http()
      .get(sessionsPath(biaId))
      .auth(token, { type: 'bearer' })
      .expect(403);
  });
});
