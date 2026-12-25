import { Logger } from '@nestjs/common';
import { DatabaseProbe } from '../database-probe.js';
import {
  CheckReadinessUseCase,
  DATABASE_TIMEOUT_MS,
} from './check-readiness.use-case.js';

describe('CheckReadinessUseCase', () => {
  const readiness = (ping: () => Promise<void>) =>
    new CheckReadinessUseCase({ ping } satisfies DatabaseProbe).execute();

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

  it('does not wait forever for a database that hangs', async () => {
    vi.useFakeTimers();
    const ready = readiness(() => new Promise(() => undefined));

    await vi.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS);

    await expect(ready).resolves.toBe(false);
  });
});
