import { Injectable } from '@nestjs/common';
import { Clock } from '../../../../shared/application/time/clock.js';
import { toForwardedEvent } from '../../domain/forwarded-event.js';
import { AuditReceiver } from '../ports/audit-receiver.js';
import { AuditSource } from '../ports/audit-source.js';

export const FORWARDING_BATCH = 500;
export const SETTLING_MS = 10_000;

@Injectable()
export class ForwardAuditEventsUseCase {
  constructor(
    private readonly source: AuditSource,
    private readonly receiver: AuditReceiver,
    private readonly clock: Clock,
  ) {}

  async execute(stopped = () => false): Promise<void> {
    while (!stopped() && (await this.forward()));
  }

  private async forward(): Promise<boolean> {
    const events = await this.source.after(
      await this.source.position(),
      new Date(this.clock.now().getTime() - SETTLING_MS),
      FORWARDING_BATCH,
    );
    const last = events.at(-1);
    if (!last) {
      return false;
    }
    await this.receiver.send(events.map(toForwardedEvent));
    await this.source.savePosition({
      createdAt: last.createdAt,
      eventId: last.id,
    });
    return events.length === FORWARDING_BATCH;
  }
}
