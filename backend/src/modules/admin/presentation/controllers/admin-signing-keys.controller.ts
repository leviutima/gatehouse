import { Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Audited } from '../../../audit/presentation/decorators/audited.decorator.js';
import { errorResponseSchema } from '../../../../shared/presentation/openapi/error-response.schema.js';
import { openApiSchema } from '../../../../shared/presentation/openapi/openapi-schema.js';
import { ZodValidationPipe } from '../../../../shared/presentation/pipes/zod-validation.pipe.js';
import { ListSigningKeysUseCase } from '../../../signing-keys/application/use-cases/list-signing-keys.use-case.js';
import { RevokeSigningKeyUseCase } from '../../../signing-keys/application/use-cases/revoke-signing-key.use-case.js';
import { RotateSigningKeyUseCase } from '../../../signing-keys/application/use-cases/rotate-signing-key.use-case.js';
import { RealmAdmin } from '../decorators/admin-access.decorator.js';
import {
  kidSchema,
  SigningKeyResponse,
  signingKeyListResponseSchema,
  signingKeyResponseSchema,
  toSigningKeyResponse,
} from '../schemas/signing-key.schemas.js';

const errorResponse = { schema: openApiSchema(errorResponseSchema) };

@ApiTags('Admin: Signing keys')
@RealmAdmin()
@ApiParam({ name: 'realm', example: 'shop' })
@ApiNotFoundResponse(errorResponse)
@Controller('admin/realms/:realm/keys')
export class AdminSigningKeysController {
  constructor(
    private readonly listSigningKeys: ListSigningKeysUseCase,
    private readonly rotateSigningKey: RotateSigningKeyUseCase,
    private readonly revokeSigningKey: RevokeSigningKeyUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List the signing keys of a realm',
    description: 'The active key and the passive keys still in the JWKS.',
  })
  @ApiOkResponse({ schema: openApiSchema(signingKeyListResponseSchema) })
  async list(@Param('realm') realm: string): Promise<SigningKeyResponse[]> {
    const keys = await this.listSigningKeys.execute(realm);
    return keys.map(toSigningKeyResponse);
  }

  @Post('rotate')
  @Audited('signing_key_rotated')
  @ApiOperation({
    summary: 'Rotate the signing key of a realm',
    description:
      'A new key signs from now on. The old key keeps verifying the tokens it signed until they expire, then leaves the JWKS.',
  })
  @ApiCreatedResponse({ schema: openApiSchema(signingKeyResponseSchema) })
  async rotate(@Param('realm') realm: string): Promise<SigningKeyResponse> {
    return toSigningKeyResponse(await this.rotateSigningKey.execute(realm));
  }

  @Delete(':kid')
  @Audited('signing_key_revoked')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Revoke a passive signing key',
    description:
      'Removes the key from the JWKS at once, so the tokens it signed stop working. The active key cannot be revoked: rotate it first.',
  })
  @ApiNoContentResponse()
  @ApiConflictResponse(errorResponse)
  async revoke(
    @Param('realm') realm: string,
    @Param('kid', new ZodValidationPipe(kidSchema)) kid: string,
  ): Promise<void> {
    await this.revokeSigningKey.execute({ realmName: realm, kid });
  }
}
