import {
  BeforeApplicationShutdown,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../../shared/infrastructure/config/env.schema.js';
import { ForwardAuditEventsUseCase } from '../application/use-cases/forward-audit-events.use-case.js';

const FIRST_AFTER_MS = 60_000;
const EVERY_MS = 15_000;
const RETRY_AFTER_MS = 60_000;

@Injectable()
export class AuditForwardingLoop
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(AuditForwardingLoop.name);
  private timer: NodeJS.Timeout | null = null;
  private running: Promise<void> = Promise.resolve();
  private stopped = false;
  private failing = false;

  constructor(
    private readonly forwardAuditEvents: ForwardAuditEventsUseCase,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.get('GATEHOUSE_AUDIT_FORWARD_URL', { infer: true })) {
      this.schedule(FIRST_AFTER_MS);
    }
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.stopped = true;
    if (this.timer) {
      clearTimeout(this.timer);
    }
    await this.running;
  }

  private schedule(delay: number): void {
    if (!this.stopped) {
      this.timer = setTimeout(() => {
        this.running = this.step();
      }, delay);
    }
  }

  private async step(): Promise<void> {
    try {
      await this.forwardAuditEvents.execute(() => this.stopped);
      if (this.failing) {
        this.logger.log('The audit events are being sent again');
      }
      this.failing = false;
    } catch (error) {
      if (!this.failing) {
        this.logger.warn(
          `The audit events will be sent later: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      this.failing = true;
    }
    this.schedule(this.failing ? RETRY_AFTER_MS : EVERY_MS);
  }
}
