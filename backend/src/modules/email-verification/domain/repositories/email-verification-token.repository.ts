import type { EmailVerificationToken } from '../entities/email-verification-token.entity.js';

export interface IssueEmailVerificationTokenData {
  realmId: string;
  userId: string;
  email: string;
  replacesEmail: string | null;
  tokenHash: string;
  returnTo: string;
  createdAt: Date;
  expiresAt: Date;
}

export abstract class EmailVerificationTokenRepository {
  abstract issue(
    data: IssueEmailVerificationTokenData,
    replaceIfCreatedBy: Date,
  ): Promise<boolean>;
  abstract findByTokenHash(
    tokenHash: string,
  ): Promise<EmailVerificationToken | null>;
  abstract consume(id: string): Promise<boolean>;
  abstract deleteExpired(now: Date): Promise<void>;
}
