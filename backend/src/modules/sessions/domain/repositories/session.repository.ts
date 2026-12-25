import type { Session } from '../entities/session.entity.js';

export interface CreateSessionData {
  realmId: string;
  userId: string;
  tokenHash: string;
  authTime: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  amr: readonly string[];
  ipAddress: string | null;
  userAgent: string | null;
}

export type RenewSessionData = Omit<CreateSessionData, 'realmId' | 'userId'>;

export interface UserSession {
  session: Session;
  clientIds: readonly string[];
}

export abstract class SessionRepository {
  abstract findById(id: string): Promise<Session | null>;
  abstract findByTokenHash(tokenHash: string): Promise<Session | null>;
  abstract listForUser(realmId: string, userId: string): Promise<UserSession[]>;
  abstract create(data: CreateSessionData): Promise<Session>;
  abstract renew(id: string, data: RenewSessionData): Promise<Session | null>;
  abstract touch(id: string, lastSeenAt: Date): Promise<void>;
  abstract delete(id: string): Promise<void>;
  abstract deleteForUser(
    realmId: string,
    userId: string,
    id: string,
  ): Promise<boolean>;
  abstract deleteAllForUser(realmId: string, userId: string): Promise<void>;
  abstract deleteOthersForUser(
    realmId: string,
    userId: string,
    keptId: string,
  ): Promise<void>;
}
