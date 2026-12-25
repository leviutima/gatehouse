import { Injectable, Logger } from '@nestjs/common';
import { DatabaseProbe } from '../database-probe.js';
import { ShutdownDrain } from '../shutdown-drain.js';

export const DATABASE_TIMEOUT_MS = 2000;

@Injectable()
export class CheckReadinessUseCase {
  private readonly logger = new Logger(CheckReadinessUseCase.name);

  constructor(
    private readonly database: DatabaseProbe,
    private readonly drain: ShutdownDrain,
  ) {}

  async execute(): Promise<boolean> {
    if (this.drain.isDraining) {
      return false;
    }
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error('The database took too long to answer')),
        DATABASE_TIMEOUT_MS,
      );
    });
    try {
      await Promise.race([this.database.ping(), timeout]);
      return true;
    } catch (error) {
      this.logger.error(
        'The database is not reachable',
        error instanceof Error ? error.stack : String(error),
      );
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
}
