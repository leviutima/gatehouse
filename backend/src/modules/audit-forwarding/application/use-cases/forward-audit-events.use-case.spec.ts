import { FixedClock, TEST_NOW } from '../../../../shared/testing/test-clock.js';
import type {
  AuditPosition,
  ForwardedEvent,
  PendingAuditEvent,
} from '../../domain/forwarded-event.js';
import { AuditReceiver } from '../ports/audit-receiver.js';
import { AuditSource } from '../ports/audit-source.js';
import {
  FORWARDING_BATCH,
  ForwardAuditEventsUseCase,
} from './forward-audit-events.use-case.js';

const pending = (index: number, secondsAgo: number): PendingAuditEvent => ({
  id: `event-${String(index).padStart(4, '0')}`,
  type: 'sign_in',
  realm: 'shop',
  userId: 'user-1',
  actorId: null,
  clientId: 'web',
  createdAt: new Date(TEST_NOW.getTime() - secondsAgo * 1000),
});

class FakeSource extends AuditSource {
  saved: AuditPosition | null = null;

  constructor(private readonly events: PendingAuditEvent[]) {
    super();
  }

  position() {
    return Promise.resolve(this.saved);
  }

  savePosition(position: AuditPosition) {
    this.saved = position;
    return Promise.resolve();
  }

  after(position: AuditPosition | null, before: Date, limit: number) {
    return Promise.resolve(
      this.events
        .filter(
          ({ id, createdAt }) =>
            createdAt < before && (!position || id > position.eventId),
        )
        .slice(0, limit),
    );
  }
}

class FakeReceiver extends AuditReceiver {
  batches: (readonly ForwardedEvent[])[] = [];
  down = false;

  send(events: readonly ForwardedEvent[]) {
    if (this.down) {
      return Promise.reject(new Error('down'));
    }
    this.batches.push(events);
    return Promise.resolve();
  }
}

describe('ForwardAuditEventsUseCase', () => {
  const setup = (events: PendingAuditEvent[]) => {
    const source = new FakeSource(events);
    const receiver = new FakeReceiver();
    return {
      source,
      receiver,
      useCase: new ForwardAuditEventsUseCase(
        source,
        receiver,
        new FixedClock(),
      ),
    };
  };
  const many = Array.from({ length: FORWARDING_BATCH + 1 }, (_, index) =>
    pending(index, 1000 - index),
  );

  it('sends every event once, in batches', async () => {
    const { receiver, useCase } = setup(many);
    await useCase.execute();
    await useCase.execute();
    expect(receiver.batches.map((batch) => batch.length)).toEqual([
      FORWARDING_BATCH,
      1,
    ]);
  });

  it('waits a little so that no event is skipped', async () => {
    const { receiver, useCase } = setup([pending(1, 30), pending(2, 5)]);
    await useCase.execute();
    expect(receiver.batches.flat().map(({ id }) => id)).toEqual(['event-0001']);
  });

  it('starts again from the same place after a failure', async () => {
    const { source, receiver, useCase } = setup([pending(1, 30)]);
    receiver.down = true;
    await expect(useCase.execute()).rejects.toThrow('down');
    expect(source.saved).toBeNull();
    receiver.down = false;
    await useCase.execute();
    expect(receiver.batches.flat()).toHaveLength(1);
  });

  it('stops between batches when the server is shutting down', async () => {
    const { receiver, useCase } = setup(many);
    await useCase.execute(() => receiver.batches.length > 0);
    expect(receiver.batches).toHaveLength(1);
  });
});
