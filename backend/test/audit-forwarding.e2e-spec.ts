import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { ForwardAuditEventsUseCase } from '../src/modules/audit-forwarding/application/use-cases/forward-audit-events.use-case.js';
import { REGISTRATION } from '../src/modules/audit-forwarding/domain/registration.js';
import { AUDIT_EVENT_TYPES } from '../src/modules/audit/domain/audit-event-type.js';
import { PrismaService } from '../src/shared/infrastructure/prisma/prisma.service.js';

interface Received {
  id: string;
  type: string;
  data: Record<string, string | null>;
}

async function textOf(request: IncomingMessage): Promise<string> {
  let text = '';
  for await (const chunk of request) {
    text += (chunk as Buffer).toString();
  }
  return text;
}

describe('Audit forwarding (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let realmId: string;
  const realm = `forwarding-${Date.now()}`;
  const received: Received[] = [];
  let registered = false;
  let sent = '';

  const server = createServer((request, response) => {
    void textOf(request).then((text) => {
      const answer = (status: number, body?: unknown) => {
        response.writeHead(status, { 'Content-Type': 'application/json' });
        response.end(body === undefined ? undefined : JSON.stringify(body));
      };
      if (request.url === '/realms/master/protocol/openid-connect/token') {
        return answer(200, { access_token: 'token', expires_in: 300 });
      }
      if (request.headers.authorization !== 'Bearer token') {
        return answer(401, {});
      }
      if (request.method === 'PUT') {
        registered = request.url === '/v1/services/gatehouse';
        return answer(204);
      }
      if (!registered) {
        return answer(409, {});
      }
      sent += text;
      received.push(...(JSON.parse(text) as { events: Received[] }).events);
      return answer(200, { rejected: [] });
    });
  });

  beforeAll(async () => {
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    const config = app.get(ConfigService);
    config.set('PORT', port);
    config.set('GATEHOUSE_AUDIT_FORWARD_URL', `http://127.0.0.1:${port}`);
    config.set('GATEHOUSE_AUDIT_FORWARD_CLIENT_SECRET', 'test-secret');
    prisma = app.get(PrismaService);
    ({ id: realmId } = await prisma.realm.create({
      data: { name: realm, displayName: realm },
    }));
    await prisma.auditForwarding.deleteMany();
  });

  afterAll(async () => {
    await prisma.realm.delete({ where: { id: realmId } });
    await prisma.auditForwarding.deleteMany();
    await app.close();
    await new Promise((done) => server.close(done));
  });

  it('sends each event once, without anything that names a person', async () => {
    const createdAt = new Date(Date.now() - 60_000);
    const userId = randomUUID();
    await prisma.auditEvent.createMany({
      data: Array.from({ length: 3 }, () => ({
        realmId,
        type: 'sign_in_failed',
        userId,
        userName: 'maria.silva',
        actorName: 'joao.souza',
        subject: 'private-subject',
        details: ['private-detail'],
        ipAddress: '203.0.113.7',
        userAgent: 'private-browser',
        clientId: 'web',
        createdAt,
      })),
    });

    const forward = app.get(ForwardAuditEventsUseCase);
    await forward.execute();
    await forward.execute();

    const mine = received.filter(({ data }) => data.realm === realm);
    expect(new Set(mine.map(({ id }) => id)).size).toBe(3);
    expect(mine).toHaveLength(3);
    expect(mine[0]).toMatchObject({
      type: 'sign_in_failed',
      data: { category: 'access', realm, userId, clientId: 'web' },
    });
    expect(sent).not.toMatch(/maria|joao|private|203\.0\.113\.7/);
  });

  it('introduces every kind of event it can send', () => {
    expect(REGISTRATION.events.map(({ type }) => type).sort()).toEqual(
      [...AUDIT_EVENT_TYPES].sort(),
    );
  });
});
