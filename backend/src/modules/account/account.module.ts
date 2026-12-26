import { Module } from '@nestjs/common';
import { ClientsModule } from '../clients/clients.module.js';
import { MfaModule } from '../mfa/mfa.module.js';
import { OidcModule } from '../oidc/oidc.module.js';
import { RealmsModule } from '../realms/realms.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { UsersModule } from '../users/users.module.js';
import { AccountConsoleUrls } from './application/account-console-urls.js';
import { AccountConsoleProvisioner } from './application/services/account-console-provisioner.js';
import { AccountFinder } from './application/services/account-finder.js';
import { CurrentPassword } from './application/services/current-password.js';
import { OtpSetupTokens } from './application/services/otp-setup-tokens.js';
import { ChangeOwnPasswordUseCase } from './application/use-cases/change-own-password.use-case.js';
import { ConfirmOtpSetupUseCase } from './application/use-cases/confirm-otp-setup.use-case.js';
import { EndOtherSessionsUseCase } from './application/use-cases/end-other-sessions.use-case.js';
import { EndOwnSessionUseCase } from './application/use-cases/end-own-session.use-case.js';
import { EnsureAccountConsolesUseCase } from './application/use-cases/ensure-account-consoles.use-case.js';
import { GetAccountUseCase } from './application/use-cases/get-account.use-case.js';
import { ListOwnSessionsUseCase } from './application/use-cases/list-own-sessions.use-case.js';
import { RemoveOwnOtpUseCase } from './application/use-cases/remove-own-otp.use-case.js';
import { RenewRecoveryCodesUseCase } from './application/use-cases/renew-recovery-codes.use-case.js';
import { RequestEmailChangeUseCase } from './application/use-cases/request-email-change.use-case.js';
import { StartOtpSetupUseCase } from './application/use-cases/start-otp-setup.use-case.js';
import { UpdateOwnProfileUseCase } from './application/use-cases/update-own-profile.use-case.js';
import { ConfigAccountConsoleUrls } from './infrastructure/config-account-console-urls.js';
import { AccountController } from './presentation/controllers/account.controller.js';
import { AccountSessionsController } from './presentation/controllers/account-sessions.controller.js';
import { AccountGuard } from './presentation/guards/account.guard.js';
import { AuditModule } from '../audit/audit.module.js';

@Module({
  imports: [
    RealmsModule,
    UsersModule,
    MfaModule,
    SessionsModule,
    ClientsModule,
    OidcModule,
    AuditModule,
  ],
  controllers: [AccountController, AccountSessionsController],
  providers: [
    { provide: AccountConsoleUrls, useClass: ConfigAccountConsoleUrls },
    AccountConsoleProvisioner,
    AccountFinder,
    CurrentPassword,
    OtpSetupTokens,
    EnsureAccountConsolesUseCase,
    GetAccountUseCase,
    UpdateOwnProfileUseCase,
    ChangeOwnPasswordUseCase,
    RequestEmailChangeUseCase,
    StartOtpSetupUseCase,
    ConfirmOtpSetupUseCase,
    RemoveOwnOtpUseCase,
    RenewRecoveryCodesUseCase,
    ListOwnSessionsUseCase,
    EndOwnSessionUseCase,
    EndOtherSessionsUseCase,
    AccountGuard,
  ],
  exports: [AccountConsoleProvisioner, EnsureAccountConsolesUseCase],
})
export class AccountModule {}
