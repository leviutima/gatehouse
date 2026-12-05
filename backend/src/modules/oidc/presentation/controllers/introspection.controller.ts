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
import {
  IntrospectTokenUseCase,
  TokenIntrospection,
} from '../../application/use-cases/introspect-token.use-case.js';
import { OAuthErrorFilter } from '../filters/oauth-error.filter.js';
import {
  assertFormEncoded,
  parseFormRequest,
  resolveClientCredentials,
} from '../http/token-request.parser.js';
import { introspectionRequestSchema } from '../schemas/introspection-request.schema.js';
import { introspectionResponseSchema } from '../schemas/introspection-response.schema.js';
import { oauthErrorResponseSchema } from '../schemas/oauth-error-response.schema.js';

@ApiTags('OpenID Connect')
@Public()
@UseFilters(OAuthErrorFilter)
@Controller('realms/:realm/protocol/openid-connect')
export class IntrospectionController {
  constructor(private readonly introspectToken: IntrospectTokenUseCase) {}

  @Post('token/introspect')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Introspection endpoint',
    description:
      'Tells a resource server whether an access token of the realm is still active, and with which claims (RFC 7662). Unlike checking the signature locally, it sees revocations, logouts, rotated secrets and disabled clients or users. Only confidential clients may call it.',
  })
  @ApiParam({ name: 'realm', example: 'master' })
  @ApiConsumes('application/x-www-form-urlencoded')
  @ApiBody({ schema: openApiSchema(introspectionRequestSchema, 'input') })
  @ApiBasicAuth('client_secret_basic')
  @ApiOkResponse({ schema: openApiSchema(introspectionResponseSchema) })
  @ApiBadRequestResponse({ schema: openApiSchema(oauthErrorResponseSchema) })
  @ApiUnauthorizedResponse({ schema: openApiSchema(oauthErrorResponseSchema) })
  @ApiNotFoundResponse({ schema: openApiSchema(errorResponseSchema) })
  async introspect(
    @Param('realm') realm: string,
    @Headers('content-type') contentType: string | undefined,
    @Headers('authorization') authorization: string | undefined,
    @Body() body: unknown,
  ): Promise<TokenIntrospection> {
    assertFormEncoded(contentType);
    const request = parseFormRequest(introspectionRequestSchema, body);
    return this.introspectToken.execute({
      realmName: realm,
      credentials: resolveClientCredentials(authorization, request),
      token: request.token,
    });
  }
}
