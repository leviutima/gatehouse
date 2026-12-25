import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { ClientType } from '../src/modules/clients/domain/client-type.js';
import { GrantType } from '../src/modules/clients/domain/grant-type.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';
import {
  authorizationQuery,
  cookieFrom,
  pkce,
  signInThroughBrowser,
} from './support/browser-login.js';
import { userAccessToken } from './support/user-access-token.js';

interface Event {
  type: string;
  category: string;
  actor: { id: string | null; name: string | null; realm: string } | null;
  user: { id: string; name: string | null } | null;
  subject: string | null;
  clientId: string | null;
  details: string[];
  ipAddress: string | null;
  userAgent: string | null;
}

describe('Admin audit log (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const shop = `audit-shop-${Date.now()}`;
  const redirectUri = 'https://app.example.com/callback';
  const password = 'a-long-enough-password';
  const realmPath = `/admin/realms/${shop}`;
  let globalToken: string;
  let adminToken: string;
  let anaId: string;
  let bobId: string;

  const http = () => request(app.getHttpServer());
  const login = (identifier: string) => ({
    realm: shop,
    clientId: 'web',
    redirectUri,
    identifier,
    password,
    userAgent: 'audit-test-browser',
  });

  async function events(query = '', realm = shop): Promise<Event[]> {
    const { body } = await http()
      .get(`/admin/realms/${realm}/audit${query}`)
      .auth(globalToken, { type: 'bearer' })
      .expect(200);
    return body as Event[];
  }

  async function failSignIn(identifier: string, typed: string) {
    const path = `/realms/${shop}/protocol/openid-connect/auth?${authorizationQuery(login(identifier), pkce())}`;
    const page = await http().get(path).expect(200);
    await http()
      .post(path)
      .set('Cookie', cookieFrom(page, 'GATEHOUSE_LOGIN_CSRF')!)
      .type('form')
      .send({
        csrf_token: /name="csrf_token" value="([^"]+)"/.exec(page.text)![1],
        identifier,
        password: typed,
      });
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
    await http()
      .post('/admin/realms')
      .auth(globalToken, { type: 'bearer' })
      .send({
        name: shop,
        displayName: shop,
        admin: { username: 'ana', email: 'ana@shop.example', password },
      })
      .expect(201);
    const ana = await prisma.user.findFirstOrThrow({
      where: { username: 'ana', realm: { name: shop } },
    });
    anaId = ana.id;
    adminToken = await userAccessToken(app, shop, anaId);

    await http()
      .post(`${realmPath}/clients`)
      .auth(adminToken, { type: 'bearer' })
      .send({
        clientId: 'web',
        name: 'Web',
        type: ClientType.PUBLIC,
        redirectUris: [redirectUri],
        grantTypes: [GrantType.AUTHORIZATION_CODE],
      })
      .expect(201);
    const { body } = await http()
      .post(`${realmPath}/users`)
      .auth(adminToken, { type: 'bearer' })
      .send({ username: 'bob', email: 'bob@shop.example', password })
      .expect(201);
    bobId = body.id as string;
  });

  afterAll(async () => {
    await prisma.realm.deleteMany({ where: { name: shop } });
    await prisma.auditEvent.deleteMany({ where: { subject: shop } });
    await app.close();
  });

  it('records what the admin created, and the realm itself in master', async () => {
    const [user, client] = await events('?category=admin');
    expect(user).toMatchObject({
      type: 'user_created',
      category: 'admin',
      actor: { id: anaId, name: 'ana', realm: shop },
      user: { id: bobId, name: 'bob' },
    });
    expect(client).toMatchObject({ type: 'client_created', subject: 'web' });

    const master = await events('?category=admin', 'master');
    expect(master).toContainEqual(
      expect.objectContaining({ type: 'realm_created', subject: shop }),
    );
  });

  it('records sign-ins and failed attempts with the device', async () => {
    await failSignIn('bob', 'not-the-password');
    await failSignIn('typed-in-the-wrong-field', 'x');
    await signInThroughBrowser(app, login('bob'));

    const [signIn, unknown, wrong] = await events('?category=access');
    expect(signIn).toMatchObject({
      type: 'sign_in',
      user: { id: bobId, name: 'bob' },
      clientId: 'web',
      details: ['pwd'],
      userAgent: 'audit-test-browser',
      ipAddress: expect.any(String),
    });
    expect(unknown).toMatchObject({
      type: 'sign_in_failed',
      actor: null,
      user: null,
      details: ['unknown_user'],
    });
    expect(wrong).toMatchObject({
      type: 'sign_in_failed',
      user: { id: bobId },
      details: ['wrong_password'],
    });
    expect(JSON.stringify([signIn, unknown, wrong])).not.toMatch(
      /typed-in-the-wrong-field|not-the-password/,
    );
  });

  it('names the changed fields, never the values', async () => {
    await http()
      .patch(`${realmPath}/users/${bobId}`)
      .auth(adminToken, { type: 'bearer' })
      .send({ emailVerified: true })
      .expect(200);
    await http()
      .put(`${realmPath}/users/${bobId}/password`)
      .auth(adminToken, { type: 'bearer' })
      .send({ password: 'another-long-password' })
      .expect(204);

    const [set, updated] = await events('?category=admin');
    expect(updated).toMatchObject({
      type: 'user_updated',
      details: ['emailVerified'],
    });
    expect(set).toMatchObject({ type: 'user_password_set', details: [] });
    expect(JSON.stringify(set)).not.toContain('another-long-password');
  });

  it('lists only the fields that really changed', async () => {
    const save = (changes: object) =>
      http()
        .patch(realmPath)
        .auth(adminToken, { type: 'bearer' })
        .send({ passwordMinLength: 12, keyRotationDays: 90, ...changes })
        .expect(200);
    await save({ displayName: 'Shop' });
    await http()
      .patch(`${realmPath}/clients/web`)
      .auth(adminToken, { type: 'bearer' })
      .send({
        name: 'Web',
        redirectUris: [redirectUri, 'https://app.example.com/other'],
      })
      .expect(200);
    const before = await events('?category=admin');
    expect(before.slice(0, 2)).toMatchObject([
      { type: 'client_updated', subject: 'web', details: ['redirectUris'] },
      { type: 'realm_updated', subject: shop, details: ['displayName'] },
    ]);

    await save({ displayName: 'Shop' });
    expect(await events('?category=admin')).toHaveLength(before.length);
  });

  it('records the full name of a role given and deleted', async () => {
    await http()
      .post(`${realmPath}/clients/web/roles`)
      .auth(adminToken, { type: 'bearer' })
      .send({ name: 'viewer' })
      .expect(201);
    await http()
      .put(`${realmPath}/users/${bobId}/client-roles/web/viewer`)
      .auth(adminToken, { type: 'bearer' })
      .expect(204);

    const [given, created] = await events('?category=admin');
    expect(created).toMatchObject({
      type: 'role_created',
      subject: 'web/viewer',
    });
    expect(given).toMatchObject({
      type: 'user_role_assigned',
      subject: 'web/viewer',
      user: { id: bobId },
    });
  });

  it('does not record an action that was refused', async () => {
    const before = await events('?category=admin');
    await http()
      .post(`${realmPath}/users`)
      .auth(adminToken, { type: 'bearer' })
      .send({ username: 'bob', email: 'bob@shop.example', password })
      .expect(409);
    await http()
      .delete(`${realmPath}/users/${anaId}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(409);

    expect(await events('?category=admin')).toHaveLength(before.length);
  });

  it('pages and filters by user', async () => {
    const page = await http()
      .get(`${realmPath}/audit?limit=1&userId=${bobId}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(200);

    expect(page.body).toHaveLength(1);
    expect(Number(page.headers['x-total-count'])).toBeGreaterThan(4);
    await http()
      .get(`${realmPath}/audit?category=nope`)
      .auth(adminToken, { type: 'bearer' })
      .expect(400);
  });

  it('is closed to users without the admin role and to other realms', async () => {
    const bobToken = await userAccessToken(app, shop, bobId);
    await http().get(`${realmPath}/audit`).expect(401);
    await http()
      .get(`${realmPath}/audit`)
      .auth(bobToken, { type: 'bearer' })
      .expect(403);
    await http()
      .get('/admin/realms/master/audit')
      .auth(adminToken, { type: 'bearer' })
      .expect(403);
  });

  it('forgets who the user was once anonymized and keeps the history', async () => {
    await http()
      .post(`${realmPath}/users/${bobId}/anonymize`)
      .auth(adminToken, { type: 'bearer' })
      .expect(200);

    const history = await events(`?userId=${bobId}`);
    expect(history[0]).toMatchObject({
      type: 'user_anonymized',
      actor: { name: 'ana' },
      user: { id: bobId, name: null },
    });
    expect(history.length).toBeGreaterThan(4);
    expect(JSON.stringify(history)).not.toMatch(/bob|audit-test-browser/);
    expect(history.find(({ type }) => type === 'sign_in')).toMatchObject({
      actor: { id: bobId, name: null },
      ipAddress: null,
      userAgent: null,
    });
  });
});
