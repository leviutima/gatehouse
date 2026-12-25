import type { PasswordResetToken } from '../entities/password-reset-token.entity.js';

export interface IssuePasswordResetTokenData {
  realmId: string;
  userId: string;
  tokenHash: string;
  returnTo: string | null;
  createdAt: Date;
  expiresAt: Date;
}

export abstract class PasswordResetTokenRepository {
  abstract issue(
    data: IssuePasswordResetTokenData,
    replaceIfCreatedBy: Date,
  ): Promise<boolean>;
  abstract findByTokenHash(
    tokenHash: string,
  ): Promise<PasswordResetToken | null>;
  abstract consume(id: string): Promise<boolean>;
  abstract deleteExpired(now: Date): Promise<void>;
}
