import {
  Body,
  Controller,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UseFilters,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from '../../../../shared/presentation/decorators/public.decorator.js';
import { openApiSchema } from '../../../../shared/presentation/openapi/openapi-schema.js';
import { requestDevice } from '../../../sessions/presentation/http/request-device.js';
import {
  AuthorizeNativelyUseCase,
  type AuthorizeNativelyOutcome,
  type NativeLoginStep,
} from '../../application/use-cases/authorize-natively.use-case.js';
import { OAuthErrorFilter } from '../filters/oauth-error.filter.js';
import {
  assertFormEncoded,
  parseFormRequest,
} from '../http/token-request.parser.js';
import {
  AuthorizationChallengeError,
  authorizationChallengeErrorSchema,
  authorizationChallengeRequestSchema,
  AuthorizationChallengeResponse,
  authorizationChallengeResponseSchema,
} from '../schemas/authorization-challenge.schema.js';
import { oauthErrorResponseSchema } from '../schemas/oauth-error-response.schema.js';

@ApiTags('OpenID Connect')
@Public()
@UseFilters(OAuthErrorFilter)
@Controller('realms/:realm/protocol/openid-connect')
export class AuthorizationChallengeController {
  constructor(private readonly authorizeNatively: AuthorizeNativelyUseCase) {}

  @Post('auth/challenge')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @ApiOperation({
    summary: 'Authorization challenge endpoint',
    description:
      'Signs a user in from the own screen of a first-party app, without a browser. Send username and password; when the answer is insufficient_authorization, send auth_session and otp. The authorization code is exchanged at the token endpoint with PKCE. Only clients with nativeLogin turned on may use it.',
  })
  @ApiParam({ name: 'realm', example: 'master' })
  @ApiConsumes('application/x-www-form-urlencoded')
  @ApiBody({
    schema: openApiSchema(authorizationChallengeRequestSchema, 'input'),
  })
  @ApiOkResponse({
    schema: openApiSchema(authorizationChallengeResponseSchema),
  })
  @ApiBadRequestResponse({ schema: openApiSchema(oauthErrorResponseSchema) })
  @ApiForbiddenResponse({
    schema: openApiSchema(authorizationChallengeErrorSchema),
  })
  async challenge(
    @Param('realm') realmName: string,
    @Headers('content-type') contentType: string | undefined,
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthorizationChallengeResponse | AuthorizationChallengeError> {
    assertFormEncoded(contentType);
    const { username, password, auth_session, otp, ...params } =
      parseFormRequest(authorizationChallengeRequestSchema, body);
    const step: NativeLoginStep =
      auth_session === undefined
        ? {
            kind: 'password',
            credentials: {
              identifier: username ?? '',
              password: password ?? '',
            },
          }
        : { kind: 'code', authSession: auth_session, code: otp ?? '' };

    const outcome = await this.authorizeNatively.execute({
      realmName,
      params,
      step,
      device: requestDevice(request),
    });
    if (outcome.kind === 'authorized') {
      return { authorization_code: outcome.code };
    }
    response.status(HttpStatus.FORBIDDEN);
    return toError(outcome);
  }
}

function toError(
  outcome: Exclude<AuthorizeNativelyOutcome, { kind: 'authorized' }>,
): AuthorizationChallengeError {
  switch (outcome.kind) {
    case 'denied':
      return {
        error: 'access_denied',
        error_description: 'The username or the password is wrong',
      };
    case 'code_required':
      return {
        error: 'insufficient_authorization',
        error_description: 'A verification code is required',
        auth_session: outcome.authSession,
      };
    case 'wrong_code':
      return {
        error: 'access_denied',
        error_description: 'The verification code is wrong',
        auth_session: outcome.authSession,
      };
    case 'expired':
      return {
        error: 'invalid_session',
        error_description: 'The sign-in expired, start again',
      };
    case 'browser_required':
      return {
        error: 'redirect_to_web',
        error_description: 'The user has to finish signing in in a browser',
      };
  }
}
