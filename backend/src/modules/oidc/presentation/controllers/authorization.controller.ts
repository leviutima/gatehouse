import { Controller, Get, Param, Post, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { sessionDevice } from '../../../sessions/domain/session-device.js';
import type { Request, Response } from 'express';
import { SecretGenerator } from '../../../../shared/application/crypto/secret-generator.js';
import { Public } from '../../../../shared/presentation/decorators/public.decorator.js';
import { LOGIN_CHALLENGE_LIFETIME_SECONDS } from '../../../mfa/application/services/login-challenges.js';
import type { OtpSetup } from '../../../mfa/application/services/second-factor.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { AuthorizeUseCase } from '../../application/use-cases/authorize.use-case.js';
import {
  EMAIL_VERIFICATION_LIFETIME_HOURS,
  SendEmailVerificationUseCase,
} from '../../application/use-cases/send-email-verification.use-case.js';
import { SignInUseCase } from '../../application/use-cases/sign-in.use-case.js';
import { VerifySecondFactorUseCase } from '../../application/use-cases/verify-second-factor.use-case.js';
import { PasswordResetMailer } from '../../application/password-reset-mailer.js';
import type { RejectionReason } from '../../application/rejection-reason.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { LoginCookies } from '../http/login-cookies.js';
import { pageLocale } from '../http/page-locale.js';
import { sendPage } from '../http/pages.js';
import { LoginTheme } from '../login/login-theme.js';
import { FORGOT_PASSWORD_PATH_SUFFIX } from './password-reset.controller.js';

const OTP_PATH_SUFFIX = '/otp';

interface LoginFormState {
  identifier: string;
  failed: boolean;
  expired: boolean;
}

interface SignedIn {
  realm: Realm;
  location: string;
  sessionToken: string;
}

function requestDevice(request: Request) {
  return sessionDevice(request.ip, request.get('user-agent'));
}

@ApiExcludeController()
@Public()
@Controller('realms/:realm/protocol/openid-connect')
export class AuthorizationController {
  constructor(
    private readonly authorizeUseCase: AuthorizeUseCase,
    private readonly signInUseCase: SignInUseCase,
    private readonly verifySecondFactorUseCase: VerifySecondFactorUseCase,
    private readonly sendEmailVerification: SendEmailVerificationUseCase,
    private readonly cookies: LoginCookies,
    private readonly theme: LoginTheme,
    private readonly secretGenerator: SecretGenerator,
    private readonly passwordResetMailer: PasswordResetMailer,
  ) {}

  @Get('auth')
  async authorize(
    @Param('realm') realmName: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const outcome = await this.authorizeUseCase.execute({
      realmName,
      params: request.query,
      sessionToken: this.cookies.sessionToken(request),
    });

    switch (outcome.kind) {
      case 'rejected':
        return this.sendError(request, response, outcome.reason);
      case 'redirect':
        return response.redirect(302, outcome.location);
      case 'login_required':
        return this.sendLogin(request, response, outcome.realm, {
          identifier: '',
          failed: false,
          expired: false,
        });
    }
  }

  @Post('auth')
  async signIn(
    @Param('realm') realmName: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const body = (request.body ?? {}) as Record<string, unknown>;
    if (!this.cookies.isCsrfValid(request, body.csrf_token)) {
      return response.redirect(303, request.originalUrl);
    }

    const identifier =
      typeof body.identifier === 'string' ? body.identifier : '';
    const outcome = await this.signInUseCase.execute({
      realmName,
      params: request.query,
      credentials: {
        identifier,
        password: typeof body.password === 'string' ? body.password : '',
      },
      device: requestDevice(request),
      sessionToken: this.cookies.sessionToken(request),
    });

    switch (outcome.kind) {
      case 'rejected':
        return this.sendError(request, response, outcome.reason);
      case 'redirect':
        return response.redirect(303, outcome.location);
      case 'failed':
        return this.sendLogin(request, response, outcome.realm, {
          identifier,
          failed: true,
          expired: false,
        });
      case 'second_factor':
        this.cookies.setChallenge(
          response,
          outcome.realm.name,
          outcome.challengeToken,
          LOGIN_CHALLENGE_LIFETIME_SECONDS,
        );
        return outcome.setup
          ? this.sendOtpSetup(
              request,
              response,
              outcome.realm,
              outcome.setup,
              false,
            )
          : this.sendOtp(request, response, outcome.realm, false);
      case 'email_unverified':
        return this.askToVerifyEmail(request, response, outcome);
      case 'signed_in':
        return this.signedIn(response, outcome);
    }
  }

  @Post(`auth${OTP_PATH_SUFFIX}`)
  async verifySecondFactor(
    @Param('realm') realmName: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const body = (request.body ?? {}) as Record<string, unknown>;
    if (!this.cookies.isCsrfValid(request, body.csrf_token)) {
      return response.redirect(303, authAction(request.originalUrl));
    }

    const outcome = await this.verifySecondFactorUseCase.execute({
      realmName,
      params: request.query,
      challengeToken: this.cookies.challengeToken(request),
      code: typeof body.code === 'string' ? body.code : '',
      device: requestDevice(request),
      sessionToken: this.cookies.sessionToken(request),
    });

    switch (outcome.kind) {
      case 'rejected':
        return this.sendError(request, response, outcome.reason);
      case 'redirect':
        return response.redirect(303, outcome.location);
      case 'expired':
        this.cookies.clearChallenge(response, outcome.realm.name);
        return this.sendLogin(request, response, outcome.realm, {
          identifier: '',
          failed: false,
          expired: true,
        });
      case 'otp_failed':
        return this.sendOtp(request, response, outcome.realm, true);
      case 'setup_failed':
        return this.sendOtpSetup(
          request,
          response,
          outcome.realm,
          outcome.setup,
          true,
        );
      case 'recovery_codes':
        return sendPage(
          response,
          200,
          this.theme.recoveryCodesPage({
            locale: pageLocale(request),
            realmDisplayName: outcome.realm.displayName,
            formAction: request.originalUrl,
            csrfToken: this.csrfToken(request, response, outcome.realm),
            codes: outcome.codes,
          }),
        );
      case 'email_unverified':
        this.cookies.clearChallenge(response, outcome.realm.name);
        return this.askToVerifyEmail(request, response, outcome);
      case 'signed_in':
        this.cookies.clearChallenge(response, outcome.realm.name);
        return this.signedIn(response, outcome);
    }
  }

  private signedIn(response: Response, outcome: SignedIn): void {
    this.cookies.setSession(
      response,
      outcome.realm.name,
      outcome.sessionToken,
      outcome.realm.sessionMaxLifespan,
    );
    response.redirect(303, outcome.location);
  }

  private async askToVerifyEmail(
    request: Request,
    response: Response,
    { realm, user }: { realm: Realm; user: User },
  ): Promise<void> {
    const signInUrl = authAction(request.originalUrl);
    const locale = pageLocale(request);
    await this.sendEmailVerification.execute({
      realm,
      user,
      returnTo: signInUrl,
      locale,
    });
    sendPage(
      response,
      200,
      this.theme.emailUnverifiedPage({
        locale,
        realmDisplayName: realm.displayName,
        email: user.email,
        lifetimeHours: EMAIL_VERIFICATION_LIFETIME_HOURS,
        signInUrl,
      }),
    );
  }

  private sendLogin(
    request: Request,
    response: Response,
    realm: Realm,
    { identifier, failed, expired }: LoginFormState,
  ): void {
    sendPage(
      response,
      200,
      this.theme.loginPage({
        locale: pageLocale(request),
        realmDisplayName: realm.displayName,
        loginIdentifier: realm.loginIdentifier,
        formAction: authAction(request.originalUrl),
        csrfToken: this.csrfToken(request, response, realm),
        identifier,
        failed,
        expired,
        forgotPasswordUrl: this.passwordResetMailer.enabled
          ? forgotPasswordAction(request.originalUrl)
          : null,
      }),
    );
  }

  private sendOtp(
    request: Request,
    response: Response,
    realm: Realm,
    failed: boolean,
  ): void {
    sendPage(
      response,
      200,
      this.theme.otpPage({
        locale: pageLocale(request),
        realmDisplayName: realm.displayName,
        formAction: otpAction(request.originalUrl),
        csrfToken: this.csrfToken(request, response, realm),
        failed,
      }),
    );
  }

  private sendOtpSetup(
    request: Request,
    response: Response,
    realm: Realm,
    setup: OtpSetup,
    failed: boolean,
  ): void {
    sendPage(
      response,
      200,
      this.theme.otpSetupPage({
        locale: pageLocale(request),
        realmDisplayName: realm.displayName,
        formAction: otpAction(request.originalUrl),
        csrfToken: this.csrfToken(request, response, realm),
        failed,
        secret: setup.secret,
        otpauthUri: setup.otpauthUri,
      }),
    );
  }

  private csrfToken(
    request: Request,
    response: Response,
    realm: Realm,
  ): string {
    const token =
      this.cookies.csrfToken(request) ?? this.secretGenerator.generate();
    this.cookies.setCsrf(response, realm.name, token);
    return token;
  }

  private sendError(
    request: Request,
    response: Response,
    reason: RejectionReason,
  ): void {
    sendPage(
      response,
      400,
      this.theme.errorPage({ locale: pageLocale(request), reason }),
    );
  }
}

function splitUrl(originalUrl: string): [string, string] {
  const separator = originalUrl.indexOf('?');
  return separator < 0
    ? [originalUrl, '']
    : [originalUrl.slice(0, separator), originalUrl.slice(separator)];
}

function authAction(originalUrl: string): string {
  const [path, query] = splitUrl(originalUrl);
  return path.endsWith(OTP_PATH_SUFFIX)
    ? `${path.slice(0, -OTP_PATH_SUFFIX.length)}${query}`
    : originalUrl;
}

function otpAction(originalUrl: string): string {
  const [path, query] = splitUrl(originalUrl);
  return path.endsWith(OTP_PATH_SUFFIX)
    ? originalUrl
    : `${path}${OTP_PATH_SUFFIX}${query}`;
}

function forgotPasswordAction(originalUrl: string): string {
  const [path, query] = splitUrl(authAction(originalUrl));
  return `${path}${FORGOT_PASSWORD_PATH_SUFFIX}${query}`;
}
