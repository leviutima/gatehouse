import type { LoginChallenge as LoginChallengeRow } from '../../../../generated/prisma/client.js';
import { LoginChallenge } from '../../domain/entities/login-challenge.entity.js';

export const LoginChallengeMapper = {
  toDomain(row: LoginChallengeRow): LoginChallenge {
    return new LoginChallenge({
      id: row.id,
      realmId: row.realmId,
      userId: row.userId,
      clientId: row.clientId,
      tokenHash: row.tokenHash,
      pendingOtpSecret: row.pendingOtpSecret,
      verifiedAt: row.verifiedAt,
      attempts: row.attempts,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
    });
  },
};
