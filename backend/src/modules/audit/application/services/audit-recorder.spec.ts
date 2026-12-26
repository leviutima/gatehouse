import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { InMemoryAuditEventRepository } from '../../testing/in-memory-audit-event.repository.js';
import { AuditRecorder } from './audit-recorder.js';

const DAY = 24 * 60 * 60;

describe('AuditRecorder', () => {
  let events: InMemoryAuditEventRepository;
  let clock: ManualClock;
  let recorder: AuditRecorder;

  beforeEach(() => {
    events = new InMemoryAuditEventRepository();
    clock = new ManualClock();
    recorder = new AuditRecorder(events, clock);
  });

  const signIn = (userId = 'ana') =>
    recorder.record({
      realmId: 'shop-id',
      type: 'sign_in',
      actorId: userId,
      actorName: userId,
      userId,
      userName: userId,
      ipAddress: '203.0.113.7',
      userAgent: 'Firefox',
    });

  it('stamps the event with the current time', async () => {
    await signIn();

    expect(events.events).toMatchObject([
      { type: 'sign_in', createdAt: clock.now(), details: [], subject: null },
    ]);
  });

  it('keeps events for 180 days', async () => {
    await signIn();
    clock.advance(179 * DAY);
    await signIn();
    expect(events.events).toHaveLength(2);

    clock.advance(2 * DAY);
    await signIn();
    expect(events.events).toHaveLength(2);
  });

  it('forgets who a user was and keeps what happened', async () => {
    await signIn('ana');
    await signIn('bob');
    await recorder.record({
      realmId: 'shop-id',
      type: 'user_unlocked',
      actorId: 'bob',
      actorName: 'bob',
      userId: 'ana',
      userName: 'ana',
      ipAddress: '198.51.100.2',
    });

    await recorder.forgetUser('ana');

    expect(events.events).toMatchObject([
      { actorName: null, userName: null, ipAddress: null, userAgent: null },
      { actorName: 'bob', userName: 'bob', ipAddress: '203.0.113.7' },
      { actorName: 'bob', userName: null, ipAddress: '198.51.100.2' },
    ]);
  });
});
