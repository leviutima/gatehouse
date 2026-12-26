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

describe('Admin deletions (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const suffix = Date.now();
  const shop = `deletions-shop-${suffix}`;
  const doomed = `deletions-doomed-${suffix}`;
  const redirectUri = 'https://app.example.com/callback';
  const password = 'a-long-enough-password';
  const usersPath = `/admin/realms/${shop}/users`;
  const userinfoPath = `/realms/${shop}/protocol/openid-connect/userinfo`;
  const tokenPath = `/realms/${shop}/protocol/openid-connect/token`;
  let globalToken: string;
  let anaId: string;

  const http = () => request(app.getHttpServer());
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

  async function signedInUser(username: string) {
    const user = await app.get(CreateUserUseCase).execute({
      realmName: shop,
      username,
      email: `${username}@shop.example`,
      password,
    });
    const login = await signInThroughBrowser(app, {
      realm: shop,
      clientId: 'web',
      redirectUri,
      identifier: username,
      password,
    });
    const { body } = await http()
      .post(tokenPath)
      .type('form')
      .send({
        grant_type: 'authorization_code',
        client_id: 'web',
        code: login.code,
        redirect_uri: redirectUri,
        code_verifier: login.pkce.verifier,
      })
      .expect(200);
    return { id: user.id, accessToken: body.access_token as string };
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
    await createRealm(doomed);
    await app.get(CreateClientUseCase).execute({
      realmName: shop,
      clientId: 'web',
      name: 'Web',
      type: ClientType.PUBLIC,
      redirectUris: [redirectUri],
      grantTypes: [GrantType.AUTHORIZATION_CODE, GrantType.REFRESH_TOKEN],
    });
  });

  afterAll(async () => {
    await prisma.realm.deleteMany({ where: { name: { in: [shop, doomed] } } });
    await app.close();
  });

  describe('anonymizing a user', () => {
    it('wipes the personal data, keeps the id and signs the user out', async () => {
      const carla = await signedInUser('carla');
      await prisma.user.update({
        where: { id: carla.id },
        data: { name: 'Carla Dias' },
      });
      await http()
        .get(userinfoPath)
        .auth(carla.accessToken, { type: 'bearer' })
        .expect(200);

      const { body } = await http()
        .post(`${usersPath}/${carla.id}/anonymize`)
        .auth(await adminToken(), { type: 'bearer' })
        .expect(200);

      expect(body).toMatchObject({
        id: carla.id,
        username: `anonymized-${carla.id}`,
        name: null,
        email: `${carla.id}@anonymized.invalid`,
        emailVerified: false,
        enabled: false,
        otpConfigured: false,
        anonymizedAt: expect.any(String),
      });
      await http()
        .get(userinfoPath)
        .auth(carla.accessToken, { type: 'bearer' })
        .expect(401);
      await expect(
        prisma.session.count({ where: { userId: carla.id } }),
      ).resolves.toBe(0);
      await expect(
        prisma.user.count({
          where: { realm: { name: shop }, email: 'carla@shop.example' },
        }),
      ).resolves.toBe(0);
    });

    it('frees the username and email for a new account', async () => {
      await app.get(CreateUserUseCase).execute({
        realmName: shop,
        username: 'carla',
        email: 'carla@shop.example',
        password,
      });
    });

    it('never changes an anonymized user again', async () => {
      const [anonymized] = await prisma.user.findMany({
        where: { realm: { name: shop }, anonymizedAt: { not: null } },
      });
      const token = await adminToken();

      const { body } = await http()
        .patch(`${usersPath}/${anonymized.id}`)
        .auth(token, { type: 'bearer' })
        .send({ enabled: true })
        .expect(409);
      expect(body.error).toBe('user_anonymized');
      await http()
        .put(`${usersPath}/${anonymized.id}/password`)
        .auth(token, { type: 'bearer' })
        .send({ password: 'another-long-password' })
        .expect(409);
      await http()
        .post(`${usersPath}/${anonymized.id}/anonymize`)
        .auth(token, { type: 'bearer' })
        .expect(409);
    });
  });

  describe('deleting a user', () => {
    it('removes the user and signs them out', async () => {
      const dani = await signedInUser('dani');

      await http()
        .delete(`${usersPath}/${dani.id}`)
        .auth(await adminToken(), { type: 'bearer' })
        .expect(204);

      await http()
        .get(`${usersPath}/${dani.id}`)
        .auth(await adminToken(), { type: 'bearer' })
        .expect(404);
      await http()
        .get(userinfoPath)
        .auth(dani.accessToken, { type: 'bearer' })
        .expect(401);
    });

    it('does not let admins remove themselves', async () => {
      const { body } = await http()
        .delete(`${usersPath}/${anaId}`)
        .auth(await adminToken(), { type: 'bearer' })
        .expect(409);

      expect(body.error).toBe('cannot_remove_yourself');
    });

    it('keeps the last enabled admin of the realm', async () => {
      const { body } = await http()
        .post(`${usersPath}/${anaId}/anonymize`)
        .auth(globalToken, { type: 'bearer' })
        .expect(409);

      expect(body.error).toBe('last_realm_admin');
    });
  });

  describe('deleting a client', () => {
    it('removes the client so its tokens stop working', async () => {
      const eva = await signedInUser('eva');

      await http()
        .delete(`/admin/realms/${shop}/clients/web`)
        .auth(await adminToken(), { type: 'bearer' })
        .expect(204);

      await http()
        .get(`/admin/realms/${shop}/clients/web`)
        .auth(await adminToken(), { type: 'bearer' })
        .expect(404);
      await http()
        .get(userinfoPath)
        .auth(eva.accessToken, { type: 'bearer' })
        .expect(401);
    });

    it('keeps the admin console client of the master realm', async () => {
      const { body } = await http()
        .delete('/admin/realms/master/clients/admin-console')
        .auth(globalToken, { type: 'bearer' })
        .expect(409);

      expect(body.error).toBe('protected_client');
    });
  });

  describe('deleting a realm', () => {
    it('is only for admins of the master realm', async () => {
      const doomedAdmin = await prisma.user.findFirstOrThrow({
        where: { username: 'ana', realm: { name: doomed } },
      });
      const token = await userAccessToken(app, doomed, doomedAdmin.id);

      await http()
        .delete(`/admin/realms/${doomed}`)
        .auth(token, { type: 'bearer' })
        .expect(403);
    });

    it('removes the realm and everything in it', async () => {
      await http()
        .delete(`/admin/realms/${doomed}`)
        .auth(globalToken, { type: 'bearer' })
        .expect(204);

      await http()
        .get(`/admin/realms/${doomed}`)
        .auth(globalToken, { type: 'bearer' })
        .expect(404);
      await expect(
        prisma.user.count({ where: { realm: { name: doomed } } }),
      ).resolves.toBe(0);
      await http()
        .get(`/realms/${doomed}/protocol/openid-connect/certs`)
        .expect(404);
    });

    it('never deletes the master realm', async () => {
      const { body } = await http()
        .delete('/admin/realms/master')
        .auth(globalToken, { type: 'bearer' })
        .expect(409);

      expect(body.error).toBe('master_realm_cannot_be_deleted');
    });
  });
});
