import {
  Body,
  Controller,
  Header,
  Headers,
  HttpCode,
  Param,
  Post,
  UseFilters,
} from '@nestjs/common';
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
import { errorResponseSchema } from '../../../../shared/presentation/openapi/error-response.schema.js';
import { openApiSchema } from '../../../../shared/presentation/openapi/openapi-schema.js';
import { RevokeTokenUseCase } from '../../application/use-cases/revoke-token.use-case.js';
import { OAuthErrorFilter } from '../filters/oauth-error.filter.js';
import {
  assertFormEncoded,
  parseFormRequest,
  resolveClientCredentials,
} from '../http/token-request.parser.js';
import { oauthErrorResponseSchema } from '../schemas/oauth-error-response.schema.js';
import { revocationRequestSchema } from '../schemas/revocation-request.schema.js';

@ApiTags('OpenID Connect')
@Public()
@UseFilters(OAuthErrorFilter)
@Controller('realms/:realm/protocol/openid-connect')
export class RevocationController {
  constructor(private readonly revokeToken: RevokeTokenUseCase) {}

  @Post('revoke')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Revocation endpoint',
    description:
      'Revokes an access token or a refresh token of the authenticated client (RFC 7009). A refresh token takes its whole family with it. Unknown, expired or foreign tokens get the same empty 200, so the answer never tells whether a token exists.',
  })
  @ApiParam({ name: 'realm', example: 'master' })
  @ApiConsumes('application/x-www-form-urlencoded')
  @ApiBody({ schema: openApiSchema(revocationRequestSchema, 'input') })
  @ApiBasicAuth('client_secret_basic')
  @ApiOkResponse({ description: 'The token is no longer valid' })
  @ApiBadRequestResponse({ schema: openApiSchema(oauthErrorResponseSchema) })
  @ApiUnauthorizedResponse({ schema: openApiSchema(oauthErrorResponseSchema) })
  @ApiNotFoundResponse({ schema: openApiSchema(errorResponseSchema) })
  async revoke(
    @Param('realm') realm: string,
    @Headers('content-type') contentType: string | undefined,
    @Headers('authorization') authorization: string | undefined,
    @Body() body: unknown,
  ): Promise<void> {
    assertFormEncoded(contentType);
    const request = parseFormRequest(revocationRequestSchema, body);
    await this.revokeToken.execute({
      realmName: realm,
      credentials: resolveClientCredentials(authorization, request),
      token: request.token,
      tokenTypeHint: request.token_type_hint,
    });
  }
}
