import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { errorResponseSchema } from '../../../../shared/presentation/openapi/error-response.schema.js';
import { openApiSchema } from '../../../../shared/presentation/openapi/openapi-schema.js';
import { ZodValidationPipe } from '../../../../shared/presentation/pipes/zod-validation.pipe.js';
import { ListAuditEventsUseCase } from '../../../audit/application/use-cases/list-audit-events.use-case.js';
import { AUDIT_CATEGORIES } from '../../../audit/domain/audit-event-type.js';
import { RealmAdmin } from '../decorators/admin-access.decorator.js';
import {
  type AuditEventResponse,
  type ListAuditEventsQuery,
  auditEventListResponseSchema,
  listAuditEventsQuerySchema,
  toAuditEventResponse,
} from '../schemas/audit-event.schemas.js';

const errorResponse = { schema: openApiSchema(errorResponseSchema) };

@ApiTags('Admin: Audit')
@RealmAdmin()
@ApiParam({ name: 'realm', example: 'shop' })
@ApiNotFoundResponse(errorResponse)
@Controller('admin/realms/:realm/audit')
export class AdminAuditController {
  constructor(private readonly listAuditEvents: ListAuditEventsUseCase) {}

  @Get()
  @ApiOperation({
    summary: 'List the audit log of a realm',
    description:
      'Sign-ins, failed attempts, account changes and admin actions, most recent first. Events are kept for 180 days. Creating and deleting a realm is recorded in master.',
  })
  @ApiQuery({ name: 'offset', required: false, example: 0 })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  @ApiQuery({ name: 'category', required: false, enum: AUDIT_CATEGORIES })
  @ApiQuery({
    name: 'userId',
    required: false,
    description: 'Events made by this user or about this user',
  })
  @ApiOkResponse({
    schema: openApiSchema(auditEventListResponseSchema),
    headers: {
      'X-Total-Count': {
        description: 'How many events match, across every page',
        schema: { type: 'integer' },
      },
    },
  })
  @ApiBadRequestResponse(errorResponse)
  async list(
    @Param('realm') realm: string,
    @Query(new ZodValidationPipe(listAuditEventsQuerySchema))
    query: ListAuditEventsQuery,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuditEventResponse[]> {
    const { events, total } = await this.listAuditEvents.execute({
      realmName: realm,
      ...query,
    });
    response.setHeader('X-Total-Count', String(total));
    return events.map(toAuditEventResponse);
  }
}
