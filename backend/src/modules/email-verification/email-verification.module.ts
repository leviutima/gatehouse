import { Module } from '@nestjs/common';
import { EmailVerificationTokenRepository } from './domain/repositories/email-verification-token.repository.js';
import { PrismaEmailVerificationTokenRepository } from './infrastructure/repositories/prisma-email-verification-token.repository.js';

@Module({
  providers: [
    {
      provide: EmailVerificationTokenRepository,
      useClass: PrismaEmailVerificationTokenRepository,
    },
  ],
  exports: [EmailVerificationTokenRepository],
})
export class EmailVerificationModule {}
