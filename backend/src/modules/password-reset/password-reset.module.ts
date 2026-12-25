import { Module } from '@nestjs/common';
import { PasswordResetTokenRepository } from './domain/repositories/password-reset-token.repository.js';
import { PrismaPasswordResetTokenRepository } from './infrastructure/repositories/prisma-password-reset-token.repository.js';

@Module({
  providers: [
    {
      provide: PasswordResetTokenRepository,
      useClass: PrismaPasswordResetTokenRepository,
    },
  ],
  exports: [PasswordResetTokenRepository],
})
export class PasswordResetModule {}
