import { Controller, Get, Param, Post, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { SecretGenerator } from '../../../../shared/application/crypto/secret-generator.js';
import { Public } from '../../../../shared/presentation/decorators/public.decorator.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import type { RejectionReason } from '../../application/rejection-reason.js';
import {
  PASSWORD_RESET_LIFETIME_SECONDS,
  RequestPasswordResetUseCase,
} from '../../application/use-cases/request-password-reset.use-case.js';
import { ResetPasswordUseCase } from '../../application/use-cases/reset-password.use-case.js';
import { LoginCookies } from '../http/login-cookies.js';
import { pageLocale } from '../http/page-locale.js';
import { sendPage } from '../http/pages.js';
import { LoginTheme, type ResetPasswordError } from '../login/login-theme.js';

export const FORGOT_PASSWORD_PATH_SUFFIX = '/forgot-password';

@ApiExcludeController()
@Public()
@Controller('realms/:realm/protocol/openid-connect')
export class PasswordResetController {
  constructor(
    private readonly requestPasswordReset: RequestPasswordResetUseCase,
    private readonly resetPassword: ResetPasswordUseCase,
    private readonly cookies: LoginCookies,
    private readonly theme: LoginTheme,
    private readonly secretGenerator: SecretGenerator,
  ) {}

  @Get(`auth${FORGOT_PASSWORD_PATH_SUFFIX}`)
  async forgotPassword(
    @Param('realm') realmName: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const outcome = await this.requestPasswordReset.prepare(
      realmName,
      request.query,
    );
    switch (outcome.kind) {
      case 'rejected':
        return this.sendError(request, response, outcome.reason);
      case 'redirect':
        return response.redirect(302, outcome.location);
      case 'unavailable':
        return response.redirect(302, signInUrl(request.originalUrl));
      case 'ready':
        return this.sendForgotPassword(request, response, outcome.realm);
    }
  }

  @Post(`auth${FORGOT_PASSWORD_PATH_SUFFIX}`)
  async sendResetLink(
    @Param('realm') realmName: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const body = (request.body ?? {}) as Record<string, unknown>;
    if (!this.cookies.isCsrfValid(request, body.csrf_token)) {
      return response.redirect(303, request.originalUrl);
    }

    const returnTo = signInUrl(request.originalUrl);
    const outcome = await this.requestPasswordReset.execute({
      realmName,
      params: request.query,
      identifier: typeof body.identifier === 'string' ? body.identifier : '',
      returnTo,
      locale: pageLocale(request),
    });
    switch (outcome.kind) {
      case 'rejected':
        return this.sendError(request, response, outcome.reason);
      case 'redirect':
        return response.redirect(303, outcome.location);
      case 'unavailable':
        return response.redirect(303, returnTo);
      case 'ready':
        return sendPage(
          response,
          200,
          this.theme.forgotPasswordSentPage({
            locale: pageLocale(request),
            realmDisplayName: outcome.realm.displayName,
            lifetimeMinutes: PASSWORD_RESET_LIFETIME_SECONDS / 60,
            signInUrl: returnTo,
          }),
        );
    }
  }

  @Get('reset-password')
  async showResetPassword(
    @Param('realm') realmName: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const token = single(request.query.token);
    const check = await this.resetPassword.check(realmName, token);
    if (check.kind === 'invalid') {
      return this.sendInvalid(request, response);
    }
    return this.sendResetPassword(request, response, check.realm, token, null);
  }

  @Post('reset-password')
  async saveNewPassword(
    @Param('realm') realmName: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const body = (request.body ?? {}) as Record<string, unknown>;
    const token = single(body.token);
    if (!this.cookies.isCsrfValid(request, body.csrf_token)) {
      return response.redirect(
        303,
        withLocale(
          request,
          `${request.path}?token=${encodeURIComponent(token)}`,
        ),
      );
    }

    const outcome = await this.resetPassword.execute({
      realmName,
      token,
      password: single(body.password),
      confirmation: single(body.confirmation),
    });
    switch (outcome.kind) {
      case 'invalid':
        return this.sendInvalid(request, response);
      case 'mismatch':
      case 'weak_password':
        return this.sendResetPassword(
          request,
          response,
          outcome.realm,
          token,
          outcome.kind,
        );
      case 'done':
        return sendPage(
          response,
          200,
          this.theme.passwordResetDonePage({
            locale: pageLocale(request),
            realmDisplayName: outcome.realm.displayName,
            signInUrl: outcome.returnTo,
          }),
        );
    }
  }

  private sendForgotPassword(
    request: Request,
    response: Response,
    realm: Realm,
  ): void {
    sendPage(
      response,
      200,
      this.theme.forgotPasswordPage({
        locale: pageLocale(request),
        realmDisplayName: realm.displayName,
        loginIdentifier: realm.loginIdentifier,
        formAction: request.originalUrl,
        csrfToken: this.csrfToken(request, response, realm),
        signInUrl: signInUrl(request.originalUrl),
      }),
    );
  }

  private sendResetPassword(
    request: Request,
    response: Response,
    realm: Realm,
    token: string,
    error: ResetPasswordError | null,
  ): void {
    const { minLength, maxLength } = realm.passwordPolicy;
    sendPage(
      response,
      200,
      this.theme.resetPasswordPage({
        locale: pageLocale(request),
        realmDisplayName: realm.displayName,
        formAction: withLocale(request, request.path),
        csrfToken: this.csrfToken(request, response, realm),
        token,
        minLength,
        maxLength,
        error,
      }),
    );
  }

  private sendInvalid(request: Request, response: Response): void {
    sendPage(
      response,
      400,
      this.theme.passwordResetInvalidPage({ locale: pageLocale(request) }),
    );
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
}

function single(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function signInUrl(originalUrl: string): string {
  const separator = originalUrl.indexOf('?');
  const path = separator < 0 ? originalUrl : originalUrl.slice(0, separator);
  const query = separator < 0 ? '' : originalUrl.slice(separator);
  return path.endsWith(FORGOT_PASSWORD_PATH_SUFFIX)
    ? `${path.slice(0, -FORGOT_PASSWORD_PATH_SUFFIX.length)}${query}`
    : originalUrl;
}

function withLocale(request: Request, url: string): string {
  const uiLocales = single(request.query.ui_locales);
  if (!uiLocales) {
    return url;
  }
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}ui_locales=${encodeURIComponent(uiLocales)}`;
}
