import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { z } from 'zod';
import { Audited } from '../../../audit/presentation/decorators/audited.decorator.js';
import type { Principal } from '../../../../shared/application/auth/principal.js';
import { CurrentUser } from '../../../../shared/presentation/decorators/current-user.decorator.js';
import { errorResponseSchema } from '../../../../shared/presentation/openapi/error-response.schema.js';
import { openApiSchema } from '../../../../shared/presentation/openapi/openapi-schema.js';
import { ZodValidationPipe } from '../../../../shared/presentation/pipes/zod-validation.pipe.js';
import { GetRealmUseCase } from '../../../realms/application/use-cases/get-realm.use-case.js';
import { ListRealmsUseCase } from '../../../realms/application/use-cases/list-realms.use-case.js';
import { CreateRealmUseCase } from '../../application/use-cases/create-realm.use-case.js';
import { DeleteRealmUseCase } from '../../application/use-cases/delete-realm.use-case.js';
import { UpdateRealmUseCase } from '../../application/use-cases/update-realm.use-case.js';
import {
  MasterAdmin,
  RealmAdmin,
} from '../decorators/admin-access.decorator.js';
import type { CreateRealmRequest } from '../schemas/create-realm.schema.js';
import { createRealmSchema } from '../schemas/create-realm.schema.js';
import {
  RealmResponse,
  realmResponseSchema,
  toRealmResponse,
} from '../schemas/realm.response.js';
import type { UpdateRealmRequest } from '../schemas/update-realm.schema.js';
import { updateRealmSchema } from '../schemas/update-realm.schema.js';

@ApiTags('Admin: Realms')
@Controller('admin/realms')
export class AdminRealmsController {
  constructor(
    private readonly createRealm: CreateRealmUseCase,
    private readonly listRealms: ListRealmsUseCase,
    private readonly getRealm: GetRealmUseCase,
    private readonly updateRealm: UpdateRealmUseCase,
    private readonly deleteRealm: DeleteRealmUseCase,
  ) {}

  @Post()
  @Audited('realm_created')
  @MasterAdmin()
  @ApiOperation({
    summary: 'Create a realm',
    description:
      'Creates the realm with its admin role and signing key, and optionally its first admin.',
  })
  @ApiBody({ schema: openApiSchema(createRealmSchema, 'input') })
  @ApiCreatedResponse({ schema: openApiSchema(realmResponseSchema) })
  @ApiConflictResponse({ schema: openApiSchema(errorResponseSchema) })
  @ApiUnprocessableEntityResponse({
    schema: openApiSchema(errorResponseSchema),
  })
  async create(
    @Body(new ZodValidationPipe(createRealmSchema)) body: CreateRealmRequest,
  ): Promise<RealmResponse> {
    const { realm } = await this.createRealm.execute(body);
    return toRealmResponse(realm);
  }

  @Get()
  @MasterAdmin()
  @ApiOperation({ summary: 'List realms' })
  @ApiOkResponse({ schema: openApiSchema(z.array(realmResponseSchema)) })
  async list(): Promise<RealmResponse[]> {
    const realms = await this.listRealms.execute();
    return realms.map(toRealmResponse);
  }

  @Get(':realm')
  @RealmAdmin()
  @ApiOperation({ summary: 'Get a realm' })
  @ApiParam({ name: 'realm', example: 'shop' })
  @ApiOkResponse({ schema: openApiSchema(realmResponseSchema) })
  @ApiNotFoundResponse({ schema: openApiSchema(errorResponseSchema) })
  async get(@Param('realm') realm: string): Promise<RealmResponse> {
    return toRealmResponse(await this.getRealm.execute(realm));
  }

  @Patch(':realm')
  @Audited('realm_updated')
  @RealmAdmin()
  @ApiOperation({
    summary: 'Update a realm',
    description:
      'Only an admin of the master realm can enable or disable a realm, and master can never be disabled.',
  })
  @ApiParam({ name: 'realm', example: 'shop' })
  @ApiBody({ schema: openApiSchema(updateRealmSchema, 'input') })
  @ApiOkResponse({ schema: openApiSchema(realmResponseSchema) })
  @ApiNotFoundResponse({ schema: openApiSchema(errorResponseSchema) })
  @ApiUnprocessableEntityResponse({
    schema: openApiSchema(errorResponseSchema),
  })
  async update(
    @Param('realm') realm: string,
    @CurrentUser() actor: Principal,
    @Body(new ZodValidationPipe(updateRealmSchema)) body: UpdateRealmRequest,
  ): Promise<RealmResponse> {
    return toRealmResponse(
      await this.updateRealm.execute({
        actor,
        realmName: realm,
        changes: body,
      }),
    );
  }

  @Delete(':realm')
  @Audited('realm_deleted')
  @MasterAdmin()
  @HttpCode(204)
  @ApiOperation({
    summary: 'Delete a realm',
    description:
      'Removes the realm and everything in it: users, clients, roles, keys and sessions. Only an admin of the master realm can do it, and master can never be deleted.',
  })
  @ApiParam({ name: 'realm', example: 'shop' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ schema: openApiSchema(errorResponseSchema) })
  @ApiConflictResponse({ schema: openApiSchema(errorResponseSchema) })
  async remove(@Param('realm') realm: string): Promise<void> {
    await this.deleteRealm.execute(realm);
  }
}
