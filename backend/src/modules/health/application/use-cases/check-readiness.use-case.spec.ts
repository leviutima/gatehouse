import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../../shared/infrastructure/config/env.schema.js';
import { DatabaseProbe } from '../database-probe.js';
import { ShutdownDrain } from '../shutdown-drain.js';
import {
  CheckReadinessUseCase,
  DATABASE_TIMEOUT_MS,
} from './check-readiness.use-case.js';

describe('CheckReadinessUseCase', () => {
  const drainOf = (seconds: number) =>
    new ShutdownDrain(
      new ConfigService<Env, true>({
        GATEHOUSE_SHUTDOWN_DRAIN_SECONDS: seconds,
      }),
    );
  const readiness = (ping: () => Promise<void>, drain = drainOf(0)) =>
    new CheckReadinessUseCase(
      { ping } satisfies DatabaseProbe,
      drain,
    ).execute();

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('is ready when the database answers', async () => {
    await expect(readiness(() => Promise.resolve())).resolves.toBe(true);
  });

  it('is not ready when the database refuses', async () => {
    await expect(
      readiness(() => Promise.reject(new Error('refused'))),
    ).resolves.toBe(false);
  });

  it('stops being ready while it drains before shutting down', async () => {
    const drain = drainOf(0.05);
    const stopped = drain.beforeApplicationShutdown();

    await expect(readiness(() => Promise.resolve(), drain)).resolves.toBe(
      false,
    );
    await stopped;
  });

  it('does not wait forever for a database that hangs', async () => {
    vi.useFakeTimers();
    const ready = readiness(() => new Promise(() => undefined));

    await vi.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS);

    await expect(ready).resolves.toBe(false);
  });
});
