import { TEST_NOW } from '../../../shared/testing/test-clock.js';
import { Session } from '../domain/entities/session.entity.js';
import {
  CreateSessionData,
  RenewSessionData,
  SessionRepository,
  UserSession,
} from '../domain/repositories/session.repository.js';

export class InMemorySessionRepository extends SessionRepository {
  sessions: Session[] = [];
  readonly clientIdsBySession = new Map<string, string[]>();

  findById(id: string): Promise<Session | null> {
    return Promise.resolve(
      this.sessions.find((session) => session.id === id) ?? null,
    );
  }

  findByTokenHash(tokenHash: string): Promise<Session | null> {
    return Promise.resolve(
      this.sessions.find((session) => session.tokenHash === tokenHash) ?? null,
    );
  }

  listForUser(realmId: string, userId: string): Promise<UserSession[]> {
    return Promise.resolve(
      this.sessions
        .filter(
          (session) => session.realmId === realmId && session.userId === userId,
        )
        .sort((a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime())
        .map((session) => ({
          session,
          clientIds: this.clientIdsBySession.get(session.id) ?? [],
        })),
    );
  }

  create(data: CreateSessionData): Promise<Session> {
    const session = new Session({
      id: `session-${this.sessions.length + 1}`,
      createdAt: TEST_NOW,
      ...data,
    });
    this.sessions.push(session);
    return Promise.resolve(session);
  }

  renew(id: string, data: RenewSessionData): Promise<Session | null> {
    const index = this.sessions.findIndex((session) => session.id === id);
    if (index < 0) {
      return Promise.resolve(null);
    }
    const { realmId, userId, createdAt } = this.sessions[index];
    const renewed = new Session({ id, realmId, userId, createdAt, ...data });
    this.sessions[index] = renewed;
    return Promise.resolve(renewed);
  }

  touch(id: string, lastSeenAt: Date): Promise<void> {
    const index = this.sessions.findIndex((session) => session.id === id);
    const current = this.sessions[index];
    this.sessions[index] = new Session({
      id: current.id,
      realmId: current.realmId,
      userId: current.userId,
      tokenHash: current.tokenHash,
      authTime: current.authTime,
      lastSeenAt,
      expiresAt: current.expiresAt,
      amr: current.amr,
      ipAddress: current.ipAddress,
      userAgent: current.userAgent,
      createdAt: current.createdAt,
    });
    return Promise.resolve();
  }

  delete(id: string): Promise<void> {
    this.sessions = this.sessions.filter((session) => session.id !== id);
    return Promise.resolve();
  }

  deleteForUser(realmId: string, userId: string, id: string): Promise<boolean> {
    const before = this.sessions.length;
    this.sessions = this.sessions.filter(
      (session) =>
        !(
          session.id === id &&
          session.realmId === realmId &&
          session.userId === userId
        ),
    );
    return Promise.resolve(this.sessions.length < before);
  }

  deleteAllForUser(realmId: string, userId: string): Promise<void> {
    this.sessions = this.sessions.filter(
      (session) => !(session.realmId === realmId && session.userId === userId),
    );
    return Promise.resolve();
  }

  deleteOthersForUser(
    realmId: string,
    userId: string,
    keptId: string,
  ): Promise<void> {
    this.sessions = this.sessions.filter(
      (session) =>
        session.id === keptId ||
        session.realmId !== realmId ||
        session.userId !== userId,
    );
    return Promise.resolve();
  }
}
