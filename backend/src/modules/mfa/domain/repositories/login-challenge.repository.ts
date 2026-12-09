import type { LoginChallenge } from '../entities/login-challenge.entity.js';

export interface CreateLoginChallengeData {
  realmId: string;
  userId: string;
  clientId: string;
  tokenHash: string;
  pendingOtpSecret: string | null;
  expiresAt: Date;
}

export abstract class LoginChallengeRepository {
  abstract create(data: CreateLoginChallengeData): Promise<LoginChallenge>;
  abstract findByTokenHash(tokenHash: string): Promise<LoginChallenge | null>;
  abstract recordAttempt(id: string): Promise<number>;
  abstract markVerified(id: string, at: Date): Promise<void>;
  abstract delete(id: string): Promise<void>;
  abstract deleteExpired(now: Date): Promise<void>;
}
