import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { DatabaseProbe } from '../src/modules/health/application/database-probe.js';

describe('Health (e2e)', () => {
  let app: INestApplication<App>;

  const get = (path: string) => request(app.getHttpServer()).get(path);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each(['/health/live', '/health/ready'])(
    'answers %s without a token',
    async (path) => {
      const response = await get(path).expect(200);

      expect(response.body).toEqual({ status: 'ok' });
      expect(response.headers['cache-control']).toBe('no-store');
    },
  );

  it('stays live but not ready while the database is down', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    vi.spyOn(app.get(DatabaseProbe), 'ping').mockRejectedValue(
      new Error('refused'),
    );

    const response = await get('/health/ready').expect(503);

    expect(response.body).toEqual({ status: 'unavailable' });
    await get('/health/live').expect(200);
  });
});
