import { setTimeout as sleep } from 'node:timers/promises';
import { BeforeApplicationShutdown, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../shared/infrastructure/config/env.schema.js';

@Injectable()
export class ShutdownDrain implements BeforeApplicationShutdown {
  private started = false;

  constructor(private readonly config: ConfigService<Env, true>) {}

  get isDraining(): boolean {
    return this.started;
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.started = true;
    const seconds = this.config.get('GATEHOUSE_SHUTDOWN_DRAIN_SECONDS', {
      infer: true,
    });
    if (seconds > 0) {
      await sleep(seconds * 1000);
    }
  }
}
