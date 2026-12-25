import type { EmailVerificationToken as EmailVerificationTokenRow } from '../../../../generated/prisma/client.js';
import { EmailVerificationToken } from '../../domain/entities/email-verification-token.entity.js';

export const EmailVerificationTokenMapper = {
  toDomain(row: EmailVerificationTokenRow): EmailVerificationToken {
    return new EmailVerificationToken({
      id: row.id,
      realmId: row.realmId,
      userId: row.userId,
      email: row.email,
      replacesEmail: row.replacesEmail,
      tokenHash: row.tokenHash,
      returnTo: row.returnTo,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
    });
  },
};
