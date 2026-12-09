import { Module } from '@nestjs/common';
import { RealmsModule } from '../realms/realms.module.js';
import { UsersModule } from '../users/users.module.js';
import { LoginChallenges } from './application/services/login-challenges.js';
import { SecondFactor } from './application/services/second-factor.js';
import { ResetUserOtpUseCase } from './application/use-cases/reset-user-otp.use-case.js';
import { LoginChallengeRepository } from './domain/repositories/login-challenge.repository.js';
import { RecoveryCodeRepository } from './domain/repositories/recovery-code.repository.js';
import { PrismaLoginChallengeRepository } from './infrastructure/repositories/prisma-login-challenge.repository.js';
import { PrismaRecoveryCodeRepository } from './infrastructure/repositories/prisma-recovery-code.repository.js';

@Module({
  imports: [RealmsModule, UsersModule],
  providers: [
    { provide: RecoveryCodeRepository, useClass: PrismaRecoveryCodeRepository },
    {
      provide: LoginChallengeRepository,
      useClass: PrismaLoginChallengeRepository,
    },
    SecondFactor,
    LoginChallenges,
    ResetUserOtpUseCase,
  ],
  exports: [SecondFactor, LoginChallenges, ResetUserOtpUseCase],
})
export class MfaModule {}
