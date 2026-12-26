import { Module } from '@nestjs/common';
import { TokenVerifier } from '../../shared/application/auth/token-verifier.js';
import { ClientsModule } from '../clients/clients.module.js';
import { DpopModule } from '../dpop/dpop.module.js';
import { EmailVerificationModule } from '../email-verification/email-verification.module.js';
import { MfaModule } from '../mfa/mfa.module.js';
import { PasswordResetModule } from '../password-reset/password-reset.module.js';
import { RealmsModule } from '../realms/realms.module.js';
import { RolesModule } from '../roles/roles.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { SigningKeysModule } from '../signing-keys/signing-keys.module.js';
import { UsersModule } from '../users/users.module.js';
import { AccessTokenReader } from './application/access-token-reader.js';
import { CodeChallengeVerifier } from './application/code-challenge-verifier.js';
import { EmailVerificationMailer } from './application/email-verification-mailer.js';
import { PasswordResetMailer } from './application/password-reset-mailer.js';
import { RealmIssuer } from './application/realm-issuer.js';
import { AccessTokenActivity } from './application/services/access-token-activity.js';
import { AccessTokenIssuer } from './application/services/access-token-issuer.js';
import { AuthorizationCodeIssuer } from './application/services/authorization-code-issuer.js';
import { AuthorizationCompleter } from './application/services/authorization-completer.js';
import { AuthorizationRequestValidator } from './application/services/authorization-request-validator.js';
import { DpopTokenBinder } from './application/services/dpop-token-binder.js';
import { IdTokenHintReader } from './application/services/id-token-hint-reader.js';
import { IdTokenIssuer } from './application/services/id-token-issuer.js';
import { LoginFinisher } from './application/services/login-finisher.js';
import { RefreshFamilyRevoker } from './application/services/refresh-family-revoker.js';
import { RefreshTokenIssuer } from './application/services/refresh-token-issuer.js';
import { UserTokenIssuer } from './application/services/user-token-issuer.js';
import { AuthorizeNativelyUseCase } from './application/use-cases/authorize-natively.use-case.js';
import { AuthorizeUseCase } from './application/use-cases/authorize.use-case.js';
import { EndSessionUseCase } from './application/use-cases/end-session.use-case.js';
import { GetDiscoveryDocumentUseCase } from './application/use-cases/get-discovery-document.use-case.js';
import { ExchangeAuthorizationCodeUseCase } from './application/use-cases/exchange-authorization-code.use-case.js';
import { GetUserInfoUseCase } from './application/use-cases/get-user-info.use-case.js';
import { IntrospectTokenUseCase } from './application/use-cases/introspect-token.use-case.js';
import { IssueClientCredentialsTokenUseCase } from './application/use-cases/issue-client-credentials-token.use-case.js';
import { RefreshTokensUseCase } from './application/use-cases/refresh-tokens.use-case.js';
import { RequestPasswordResetUseCase } from './application/use-cases/request-password-reset.use-case.js';
import { ResetPasswordUseCase } from './application/use-cases/reset-password.use-case.js';
import { RevokeTokenUseCase } from './application/use-cases/revoke-token.use-case.js';
import { SendEmailVerificationUseCase } from './application/use-cases/send-email-verification.use-case.js';
import { SignInUseCase } from './application/use-cases/sign-in.use-case.js';
import { VerifyEmailUseCase } from './application/use-cases/verify-email.use-case.js';
import { VerifySecondFactorUseCase } from './application/use-cases/verify-second-factor.use-case.js';
import { AuthorizationCodeRepository } from './domain/repositories/authorization-code.repository.js';
import { RefreshTokenRepository } from './domain/repositories/refresh-token.repository.js';
import { RevokedAccessTokenRepository } from './domain/repositories/revoked-access-token.repository.js';
import { ConfigRealmIssuer } from './infrastructure/config-realm-issuer.js';
import { S256CodeChallengeVerifier } from './infrastructure/crypto/s256-code-challenge-verifier.js';
import { JwtAccessTokenReader } from './infrastructure/jwt-access-token-reader.js';
import { RealmAccessTokenVerifier } from './infrastructure/realm-access-token-verifier.js';
import { PrismaAuthorizationCodeRepository } from './infrastructure/repositories/prisma-authorization-code.repository.js';
import { PrismaRefreshTokenRepository } from './infrastructure/repositories/prisma-refresh-token.repository.js';
import { PrismaRevokedAccessTokenRepository } from './infrastructure/repositories/prisma-revoked-access-token.repository.js';
import { AuthorizationChallengeController } from './presentation/controllers/authorization-challenge.controller.js';
import { AuthorizationController } from './presentation/controllers/authorization.controller.js';
import { DiscoveryController } from './presentation/controllers/discovery.controller.js';
import { EmailVerificationController } from './presentation/controllers/email-verification.controller.js';
import { IntrospectionController } from './presentation/controllers/introspection.controller.js';
import { JwksController } from './presentation/controllers/jwks.controller.js';
import { LogoutController } from './presentation/controllers/logout.controller.js';
import { PasswordResetController } from './presentation/controllers/password-reset.controller.js';
import { RevocationController } from './presentation/controllers/revocation.controller.js';
import { TokenController } from './presentation/controllers/token.controller.js';
import { UserInfoController } from './presentation/controllers/user-info.controller.js';
import { LoginCookies } from './presentation/http/login-cookies.js';
import { DefaultLoginTheme } from './presentation/login/default-login-theme.js';
import { LoginTheme } from './presentation/login/login-theme.js';
import { ThemedEmailVerificationMailer } from './presentation/login/themed-email-verification-mailer.js';
import { ThemedPasswordResetMailer } from './presentation/login/themed-password-reset-mailer.js';
import { AuditModule } from '../audit/audit.module.js';
import { AccessAudit } from './application/services/access-audit.js';

@Module({
  imports: [
    AuditModule,
    RealmsModule,
    ClientsModule,
    SigningKeysModule,
    UsersModule,
    SessionsModule,
    RolesModule,
    DpopModule,
    MfaModule,
    PasswordResetModule,
    EmailVerificationModule,
  ],
  controllers: [
    JwksController,
    TokenController,
    AuthorizationController,
    AuthorizationChallengeController,
    PasswordResetController,
    EmailVerificationController,
    UserInfoController,
    LogoutController,
    RevocationController,
    IntrospectionController,
    DiscoveryController,
  ],
  providers: [
    { provide: RealmIssuer, useClass: ConfigRealmIssuer },
    { provide: TokenVerifier, useClass: RealmAccessTokenVerifier },
    { provide: AccessTokenReader, useClass: JwtAccessTokenReader },
    {
      provide: AuthorizationCodeRepository,
      useClass: PrismaAuthorizationCodeRepository,
    },
    { provide: RefreshTokenRepository, useClass: PrismaRefreshTokenRepository },
    {
      provide: RevokedAccessTokenRepository,
      useClass: PrismaRevokedAccessTokenRepository,
    },
    { provide: LoginTheme, useClass: DefaultLoginTheme },
    {
      provide: EmailVerificationMailer,
      useClass: ThemedEmailVerificationMailer,
    },
    { provide: PasswordResetMailer, useClass: ThemedPasswordResetMailer },
    { provide: CodeChallengeVerifier, useClass: S256CodeChallengeVerifier },
    AccessTokenIssuer,
    AccessTokenActivity,
    IssueClientCredentialsTokenUseCase,
    AuthorizationCodeIssuer,
    AuthorizationRequestValidator,
    AuthorizationCompleter,
    AccessAudit,
    LoginFinisher,
    AuthorizeUseCase,
    SignInUseCase,
    VerifySecondFactorUseCase,
    AuthorizeNativelyUseCase,
    SendEmailVerificationUseCase,
    VerifyEmailUseCase,
    RequestPasswordResetUseCase,
    ResetPasswordUseCase,
    IdTokenIssuer,
    ExchangeAuthorizationCodeUseCase,
    RefreshTokenIssuer,
    RefreshFamilyRevoker,
    DpopTokenBinder,
    UserTokenIssuer,
    RefreshTokensUseCase,
    RevokeTokenUseCase,
    IntrospectTokenUseCase,
    GetUserInfoUseCase,
    IdTokenHintReader,
    EndSessionUseCase,
    GetDiscoveryDocumentUseCase,
    LoginCookies,
  ],
  exports: [TokenVerifier, SendEmailVerificationUseCase],
})
export class OidcModule {}
