import { Injectable } from '@nestjs/common';
import { SecretGenerator } from '../../../../shared/application/crypto/secret-generator.js';
import { SecretHasher } from '../../../../shared/application/crypto/secret-hasher.js';
import { Clock } from '../../../../shared/application/time/clock.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import type { LoginChallenge } from '../../domain/entities/login-challenge.entity.js';
import { LoginChallengeRepository } from '../../domain/repositories/login-challenge.repository.js';

export const LOGIN_CHALLENGE_LIFETIME_SECONDS = 5 * 60;
export const LOGIN_CHALLENGE_MAX_ATTEMPTS = 5;

export interface StartLoginChallenge {
  realm: Realm;
  user: User;
  clientId: string;
  pendingOtpSecret: string | null;
}

export interface StartedLoginChallenge {
  challenge: LoginChallenge;
  token: string;
}

@Injectable()
export class LoginChallenges {
  constructor(
    private readonly challenges: LoginChallengeRepository,
    private readonly secretGenerator: SecretGenerator,
    private readonly secretHasher: SecretHasher,
    private readonly clock: Clock,
  ) {}

  async start({
    realm,
    user,
    clientId,
    pendingOtpSecret,
  }: StartLoginChallenge): Promise<StartedLoginChallenge> {
    const now = this.clock.now();
    await this.challenges.deleteExpired(now);
    const token = this.secretGenerator.generate();
    const challenge = await this.challenges.create({
      realmId: realm.id,
      userId: user.id,
      clientId,
      tokenHash: this.secretHasher.hash(token),
      pendingOtpSecret,
      expiresAt: new Date(
        now.getTime() + LOGIN_CHALLENGE_LIFETIME_SECONDS * 1000,
      ),
    });
    return { challenge, token };
  }

  async resume(
    realm: Realm,
    token: string | undefined,
  ): Promise<LoginChallenge | null> {
    if (!token) {
      return null;
    }
    const challenge = await this.challenges.findByTokenHash(
      this.secretHasher.hash(token),
    );
    if (!challenge || challenge.realmId !== realm.id) {
      return null;
    }
    if (challenge.isExpiredAt(this.clock.now())) {
      await this.challenges.delete(challenge.id);
      return null;
    }
    return challenge;
  }

  async failedAttempt(challenge: LoginChallenge): Promise<boolean> {
    const attempts = await this.challenges.recordAttempt(challenge.id);
    if (attempts < LOGIN_CHALLENGE_MAX_ATTEMPTS) {
      return true;
    }
    await this.challenges.delete(challenge.id);
    return false;
  }

  markVerified(challenge: LoginChallenge): Promise<void> {
    return this.challenges.markVerified(challenge.id, this.clock.now());
  }

  end(challenge: LoginChallenge): Promise<void> {
    return this.challenges.delete(challenge.id);
  }
}
