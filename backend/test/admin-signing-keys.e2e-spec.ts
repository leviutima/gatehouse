import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';
import { userAccessToken } from './support/user-access-token.js';

describe('Admin signing keys (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const suffix = Date.now();
  const shop = `keys-shop-${suffix}`;
  const other = `keys-other-${suffix}`;
  const keysPath = `/admin/realms/${shop}/keys`;
  const certsPath = `/realms/${shop}/protocol/openid-connect/certs`;
  const password = 'a-long-enough-password';
  let globalToken: string;
  let shopAdminId: string;

  const http = () => request(app.getHttpServer());
  const shopToken = () => userAccessToken(app, shop, shopAdminId);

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

  async function kids(
    token: string,
  ): Promise<{ kid: string; status: string }[]> {
    const { body } = await http()
      .get(keysPath)
      .auth(token, { type: 'bearer' })
      .expect(200);
    return body as { kid: string; status: string }[];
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
    shopAdminId = await createRealm(shop);
    await createRealm(other);
  });

  afterAll(async () => {
    await prisma.realm.deleteMany({ where: { name: { in: [shop, other] } } });
    await app.close();
  });

  it('lists the active key of the realm', async () => {
    const token = await shopToken();

    const { body } = await http()
      .get(keysPath)
      .auth(token, { type: 'bearer' })
      .expect(200);

    expect(body).toEqual([
      {
        kid: expect.any(String),
        algorithm: 'ES256',
        status: 'ACTIVE',
        createdAt: expect.any(String),
        retireAt: null,
      },
    ]);
  });

  it('rotates the key and keeps the tokens signed before working until they expire', async () => {
    const oldToken = await shopToken();
    const [before] = await kids(oldToken);

    const { body: rotated } = await http()
      .post(`${keysPath}/rotate`)
      .auth(oldToken, { type: 'bearer' })
      .expect(201);

    expect(rotated.kid).not.toBe(before.kid);
    const keys = await kids(oldToken);
    expect(keys).toEqual([
      expect.objectContaining({ kid: rotated.kid, status: 'ACTIVE' }),
      expect.objectContaining({ kid: before.kid, status: 'PASSIVE' }),
    ]);
    const passive = await prisma.signingKey.findUniqueOrThrow({
      where: { id: before.kid },
    });
    const realm = await prisma.realm.findUniqueOrThrow({
      where: { name: shop },
    });
    const keepFor = passive.retireAt!.getTime() - Date.now();
    expect(keepFor).toBeGreaterThan((realm.accessTokenLifespan + 290) * 1000);
    expect(keepFor).toBeLessThanOrEqual(
      (realm.accessTokenLifespan + 300) * 1000,
    );

    const { body: jwks } = await http().get(certsPath).expect(200);
    expect(jwks.keys.map((key: { kid: string }) => key.kid)).toEqual([
      rotated.kid,
      before.kid,
    ]);
  });

  it('signs new tokens with the new key', async () => {
    const token = await shopToken();
    const header = JSON.parse(
      Buffer.from(token.split('.')[0], 'base64url').toString(),
    ) as { kid: string };
    const [active] = await kids(token);

    expect(header.kid).toBe(active.kid);
  });

  it('revokes a passive key so its tokens stop working at once', async () => {
    const token = await shopToken();
    const [, passive] = await kids(token);
    expect(passive.status).toBe('PASSIVE');

    await http()
      .delete(`${keysPath}/${passive.kid}`)
      .auth(token, { type: 'bearer' })
      .expect(204);

    const { body: jwks } = await http().get(certsPath).expect(200);
    expect(jwks.keys.map((key: { kid: string }) => key.kid)).not.toContain(
      passive.kid,
    );
  });

  it('rejects a token signed by a revoked key', async () => {
    const oldToken = await shopToken();
    await http()
      .post(`${keysPath}/rotate`)
      .auth(oldToken, { type: 'bearer' })
      .expect(201);
    const [, passive] = await kids(oldToken);

    await http()
      .delete(`${keysPath}/${passive.kid}`)
      .auth(oldToken, { type: 'bearer' })
      .expect(204);

    await http().get(keysPath).auth(oldToken, { type: 'bearer' }).expect(401);
  });

  it('refuses to revoke the active key', async () => {
    const token = await shopToken();
    const [active] = await kids(token);

    const { body } = await http()
      .delete(`${keysPath}/${active.kid}`)
      .auth(token, { type: 'bearer' })
      .expect(409);

    expect(body.error).toBe('active_signing_key_cannot_be_revoked');
  });

  it('does not revoke a key of another realm through this realm', async () => {
    const token = await shopToken();
    const [otherKey] = await prisma.signingKey.findMany({
      where: { realm: { name: other } },
    });

    await http()
      .delete(`${keysPath}/${otherKey.id}`)
      .auth(token, { type: 'bearer' })
      .expect(404);
  });

  it('does not let the admin of another realm manage these keys', async () => {
    const otherAdmin = await prisma.user.findFirstOrThrow({
      where: { username: 'ana', realm: { name: other } },
    });
    const token = await userAccessToken(app, other, otherAdmin.id);

    await http()
      .post(`${keysPath}/rotate`)
      .auth(token, { type: 'bearer' })
      .expect(403);
  });
});
