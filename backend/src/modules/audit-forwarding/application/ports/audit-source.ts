import type {
  AuditPosition,
  PendingAuditEvent,
} from '../../domain/forwarded-event.js';

export abstract class AuditSource {
  abstract position(): Promise<AuditPosition | null>;
  abstract savePosition(position: AuditPosition): Promise<void>;
  abstract after(
    position: AuditPosition | null,
    before: Date,
    limit: number,
  ): Promise<PendingAuditEvent[]>;
}
