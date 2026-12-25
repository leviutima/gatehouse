import type { PasswordResetToken as PasswordResetTokenRow } from '../../../../generated/prisma/client.js';
import { PasswordResetToken } from '../../domain/entities/password-reset-token.entity.js';

export const PasswordResetTokenMapper = {
  toDomain(row: PasswordResetTokenRow): PasswordResetToken {
    return new PasswordResetToken({
      id: row.id,
      realmId: row.realmId,
      userId: row.userId,
      tokenHash: row.tokenHash,
      returnTo: row.returnTo,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
    });
  },
};
