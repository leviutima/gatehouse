import { TEST_NOW } from '../../../shared/testing/test-clock.js';
import { PasswordResetToken } from '../domain/entities/password-reset-token.entity.js';
import {
  IssuePasswordResetTokenData,
  PasswordResetTokenRepository,
} from '../domain/repositories/password-reset-token.repository.js';

export class InMemoryPasswordResetTokenRepository extends PasswordResetTokenRepository {
  tokens: PasswordResetToken[] = [];
  private issued = 0;

  issue(data: IssuePasswordResetTokenData): Promise<PasswordResetToken> {
    this.issued += 1;
    const token = new PasswordResetToken({
      id: `reset-${this.issued}`,
      createdAt: TEST_NOW,
      ...data,
    });
    this.tokens = [
      ...this.tokens.filter((current) => current.userId !== data.userId),
      token,
    ];
    return Promise.resolve(token);
  }

  findByTokenHash(tokenHash: string): Promise<PasswordResetToken | null> {
    return Promise.resolve(
      this.tokens.find((token) => token.tokenHash === tokenHash) ?? null,
    );
  }

  consume(id: string): Promise<boolean> {
    const before = this.tokens.length;
    this.tokens = this.tokens.filter((token) => token.id !== id);
    return Promise.resolve(this.tokens.length < before);
  }

  deleteExpired(now: Date): Promise<void> {
    this.tokens = this.tokens.filter((token) => !token.isExpiredAt(now));
    return Promise.resolve();
  }
}
