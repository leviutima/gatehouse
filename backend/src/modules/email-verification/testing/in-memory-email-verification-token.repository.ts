import { EmailVerificationToken } from '../domain/entities/email-verification-token.entity.js';
import {
  IssueEmailVerificationTokenData,
  EmailVerificationTokenRepository,
} from '../domain/repositories/email-verification-token.repository.js';

export class InMemoryEmailVerificationTokenRepository extends EmailVerificationTokenRepository {
  tokens: EmailVerificationToken[] = [];
  private issued = 0;

  issue(
    data: IssueEmailVerificationTokenData,
    replaceIfCreatedBy: Date,
  ): Promise<boolean> {
    const current = this.tokens.find((token) => token.userId === data.userId);
    if (current && current.createdAt > replaceIfCreatedBy) {
      return Promise.resolve(false);
    }
    this.issued += 1;
    const token = new EmailVerificationToken({
      id: `verification-${this.issued}`,
      ...data,
    });
    this.tokens = [
      ...this.tokens.filter((other) => other.userId !== data.userId),
      token,
    ];
    return Promise.resolve(true);
  }

  findByTokenHash(tokenHash: string): Promise<EmailVerificationToken | null> {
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
