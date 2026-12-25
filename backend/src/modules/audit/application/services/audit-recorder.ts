import { Injectable, Logger } from '@nestjs/common';
import { Clock } from '../../../../shared/application/time/clock.js';
import {
  AuditEventRepository,
  type NewAuditEvent,
} from '../../domain/repositories/audit-event.repository.js';

export const AUDIT_RETENTION_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;
const PURGE_EVERY_MS = 60 * 60 * 1000;

export type AuditEntry = Pick<NewAuditEvent, 'realmId' | 'type'> &
  Partial<Omit<NewAuditEvent, 'realmId' | 'type' | 'createdAt'>>;

@Injectable()
export class AuditRecorder {
  private readonly logger = new Logger(AuditRecorder.name);
  private purgedAt = 0;

  constructor(
    private readonly events: AuditEventRepository,
    private readonly clock: Clock,
  ) {}

  async record(entry: AuditEntry): Promise<void> {
    const now = this.clock.now();
    try {
      await this.events.append({
        actorId: null,
        actorName: null,
        actorRealm: null,
        userId: null,
        userName: null,
        subject: null,
        clientId: null,
        details: [],
        ipAddress: null,
        userAgent: null,
        ...entry,
        createdAt: now,
      });
      await this.purge(now);
    } catch (error) {
      this.logger.error(
        `Could not record the audit event ${entry.type}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  forgetUser(userId: string): Promise<void> {
    return this.events.forgetUser(userId);
  }

  private async purge(now: Date): Promise<void> {
    if (now.getTime() - this.purgedAt < PURGE_EVERY_MS) {
      return;
    }
    this.purgedAt = now.getTime();
    await this.events.deleteBefore(
      new Date(now.getTime() - AUDIT_RETENTION_DAYS * DAY_MS),
    );
  }
}
