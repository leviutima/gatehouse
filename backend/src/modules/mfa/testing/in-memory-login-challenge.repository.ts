import { TEST_NOW } from '../../../shared/testing/test-clock.js';
import {
  LoginChallenge,
  type LoginChallengeProps,
} from '../domain/entities/login-challenge.entity.js';
import {
  CreateLoginChallengeData,
  LoginChallengeRepository,
} from '../domain/repositories/login-challenge.repository.js';

export class InMemoryLoginChallengeRepository extends LoginChallengeRepository {
  challenges: LoginChallenge[] = [];
  private created = 0;

  create(data: CreateLoginChallengeData): Promise<LoginChallenge> {
    this.created += 1;
    const challenge = new LoginChallenge({
      id: `challenge-${this.created}`,
      verifiedAt: null,
      attempts: 0,
      createdAt: TEST_NOW,
      ...data,
    });
    this.challenges.push(challenge);
    return Promise.resolve(challenge);
  }

  findByTokenHash(tokenHash: string): Promise<LoginChallenge | null> {
    return Promise.resolve(
      this.challenges.find((challenge) => challenge.tokenHash === tokenHash) ??
        null,
    );
  }

  recordAttempt(id: string): Promise<number> {
    const current = this.challenges.find((challenge) => challenge.id === id);
    if (!current) {
      return Promise.resolve(Number.POSITIVE_INFINITY);
    }
    const attempts = current.attempts + 1;
    this.replace(id, { attempts });
    return Promise.resolve(attempts);
  }

  markVerified(id: string, at: Date): Promise<void> {
    this.replace(id, { verifiedAt: at });
    return Promise.resolve();
  }

  delete(id: string): Promise<void> {
    this.challenges = this.challenges.filter(
      (challenge) => challenge.id !== id,
    );
    return Promise.resolve();
  }

  deleteExpired(now: Date): Promise<void> {
    this.challenges = this.challenges.filter(
      (challenge) => !challenge.isExpiredAt(now),
    );
    return Promise.resolve();
  }

  private replace(id: string, changes: Partial<LoginChallengeProps>): void {
    this.challenges = this.challenges.map((challenge) =>
      challenge.id === id
        ? new LoginChallenge({
            id: challenge.id,
            realmId: challenge.realmId,
            userId: challenge.userId,
            clientId: challenge.clientId,
            tokenHash: challenge.tokenHash,
            pendingOtpSecret: challenge.pendingOtpSecret,
            verifiedAt: challenge.verifiedAt,
            attempts: challenge.attempts,
            expiresAt: challenge.expiresAt,
            createdAt: challenge.createdAt,
            ...changes,
          })
        : challenge,
    );
  }
}
