import { Controller, Get, Param, Post, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { requestDevice } from '../../../sessions/presentation/http/request-device.js';
import { SecretGenerator } from '../../../../shared/application/crypto/secret-generator.js';
import { Public } from '../../../../shared/presentation/decorators/public.decorator.js';
import { VerifyEmailUseCase } from '../../application/use-cases/verify-email.use-case.js';
import { LoginCookies } from '../http/login-cookies.js';
import { pageLocale } from '../http/page-locale.js';
import { sendPage } from '../http/pages.js';
import { single, withLocale } from '../http/request-values.js';
import { LoginTheme } from '../login/login-theme.js';

@ApiExcludeController()
@Public()
@Controller('realms/:realm/protocol/openid-connect/verify-email')
export class EmailVerificationController {
  constructor(
    private readonly verifyEmail: VerifyEmailUseCase,
    private readonly cookies: LoginCookies,
    private readonly theme: LoginTheme,
    private readonly secretGenerator: SecretGenerator,
  ) {}

  @Get()
  async show(
    @Param('realm') realmName: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    const token = single(request.query.token);
    const check = await this.verifyEmail.check({ realmName, token });
    if (check.kind === 'invalid') {
      return this.sendInvalid(request, response);
    }
    const csrfToken =
      this.cookies.csrfToken(request) ?? this.secretGenerator.generate();
    this.cookies.setCsrf(response, check.realm.name, csrfToken);
    sendPage(
      response,
      200,
      this.theme.verifyEmailPage({
        locale: pageLocale(request),
        realmDisplayName: check.realm.displayName,
        formAction: withLocale(request, request.path),
        csrfToken,
        token,
        email: check.email,
      }),
    );
  }

  @Post()
  async confirm(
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

    const outcome = await this.verifyEmail.execute({
      realmName,
      token,
      locale: pageLocale(request),
      device: requestDevice(request),
    });
    if (outcome.kind === 'invalid') {
      return this.sendInvalid(request, response);
    }
    sendPage(
      response,
      200,
      this.theme.emailVerifiedPage({
        locale: pageLocale(request),
        realmDisplayName: outcome.realm.displayName,
        signInUrl: outcome.returnTo,
        changed: outcome.changed,
      }),
    );
  }

  private sendInvalid(request: Request, response: Response): void {
    sendPage(
      response,
      400,
      this.theme.emailVerificationInvalidPage({ locale: pageLocale(request) }),
    );
  }
}
