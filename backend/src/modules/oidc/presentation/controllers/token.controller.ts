import {
  Body,
  Controller,
  Header,
  Headers,
  HttpCode,
  Param,
  Post,
  Res,
  UseFilters,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBadRequestResponse,
  ApiBasicAuth,
  ApiBody,
  ApiConsumes,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Public } from '../../../../shared/presentation/decorators/public.decorator.js';
import { DpopNonces } from '../../../dpop/application/dpop-nonces.js';
import { errorResponseSchema } from '../../../../shared/presentation/openapi/error-response.schema.js';
import { openApiSchema } from '../../../../shared/presentation/openapi/openapi-schema.js';
import { OAuthError } from '../../application/errors/oauth.error.js';
import { ExchangeAuthorizationCodeUseCase } from '../../application/use-cases/exchange-authorization-code.use-case.js';
import { IssueClientCredentialsTokenUseCase } from '../../application/use-cases/issue-client-credentials-token.use-case.js';
import { RefreshTokensUseCase } from '../../application/use-cases/refresh-tokens.use-case.js';
import type { IssuedUserTokens } from '../../application/services/user-token-issuer.js';
import { OAuthErrorFilter } from '../filters/oauth-error.filter.js';
import {
  assertFormEncoded,
  parseTokenRequest,
  resolveClientCredentials,
} from '../http/token-request.parser.js';
import { oauthErrorResponseSchema } from '../schemas/oauth-error-response.schema.js';
import { tokenRequestSchema } from '../schemas/token-request.schema.js';
import {
  TokenResponse,
  tokenResponseSchema,
} from '../schemas/token-response.schema.js';

const CLIENT_CREDENTIALS = 'client_credentials';
const AUTHORIZATION_CODE = 'authorization_code';
const REFRESH_TOKEN = 'refresh_token';

@ApiTags('OpenID Connect')
@Public()
@UseFilters(OAuthErrorFilter)
@Controller('realms/:realm/protocol/openid-connect')
export class TokenController {
  constructor(
    private readonly issueClientCredentialsToken: IssueClientCredentialsTokenUseCase,
    private readonly exchangeAuthorizationCode: ExchangeAuthorizationCodeUseCase,
    private readonly refreshTokens: RefreshTokensUseCase,
    private readonly dpopNonces: DpopNonces,
  ) {}

  @Post('token')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Header('Pragma', 'no-cache')
  @ApiOperation({
    summary: 'Token endpoint',
    description:
      'Issues tokens for the client_credentials, authorization_code and refresh_token grants. Confidential clients authenticate with client_secret_basic or client_secret_post; public clients send only client_id and prove the code with PKCE. A DPoP header (RFC 9449) binds the tokens to the key of the proof; every response carries a fresh DPoP-Nonce to put in the next proof.',
  })
  @ApiParam({ name: 'realm', example: 'master' })
  @ApiConsumes('application/x-www-form-urlencoded')
  @ApiBody({ schema: openApiSchema(tokenRequestSchema, 'input') })
  @ApiBasicAuth('client_secret_basic')
  @ApiOkResponse({ schema: openApiSchema(tokenResponseSchema) })
  @ApiBadRequestResponse({ schema: openApiSchema(oauthErrorResponseSchema) })
  @ApiUnauthorizedResponse({ schema: openApiSchema(oauthErrorResponseSchema) })
  @ApiNotFoundResponse({ schema: openApiSchema(errorResponseSchema) })
  async token(
    @Param('realm') realm: string,
    @Headers('content-type') contentType: string | undefined,
    @Headers('authorization') authorization: string | undefined,
    @Headers('dpop') dpopProof: string | undefined,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<TokenResponse> {
    response.setHeader('DPoP-Nonce', this.dpopNonces.issue());
    assertFormEncoded(contentType);
    const request = parseTokenRequest(body);
    const credentials = () => resolveClientCredentials(authorization, request);

    if (request.grant_type === CLIENT_CREDENTIALS) {
      const { token, tokenType, expiresIn } =
        await this.issueClientCredentialsToken.execute({
          realmName: realm,
          credentials: credentials(),
          dpopProof,
        });
      return {
        access_token: token,
        token_type: tokenType,
        expires_in: expiresIn,
      };
    }

    if (request.grant_type === AUTHORIZATION_CODE) {
      const tokens = await this.exchangeAuthorizationCode.execute({
        realmName: realm,
        credentials: credentials(),
        code: request.code,
        redirectUri: request.redirect_uri,
        codeVerifier: request.code_verifier,
        dpopProof,
      });
      return toUserTokenResponse(tokens);
    }

    if (request.grant_type === REFRESH_TOKEN) {
      const tokens = await this.refreshTokens.execute({
        realmName: realm,
        credentials: credentials(),
        refreshToken: request.refresh_token,
        scope: request.scope,
        dpopProof,
      });
      return toUserTokenResponse(tokens);
    }

    throw OAuthError.unsupportedGrantType(request.grant_type);
  }
}

function toUserTokenResponse(tokens: IssuedUserTokens): TokenResponse {
  return {
    access_token: tokens.accessToken,
    token_type: tokens.tokenType,
    expires_in: tokens.expiresIn,
    ...(tokens.idToken === null ? {} : { id_token: tokens.idToken }),
    ...(tokens.refreshToken === null
      ? {}
      : { refresh_token: tokens.refreshToken }),
    scope: tokens.scope,
  };
}
