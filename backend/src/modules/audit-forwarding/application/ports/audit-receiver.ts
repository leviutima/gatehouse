import type { ForwardedEvent } from '../../domain/forwarded-event.js';

export abstract class AuditReceiver {
  abstract send(events: readonly ForwardedEvent[]): Promise<void>;
}
