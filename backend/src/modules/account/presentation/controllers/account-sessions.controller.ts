import { Controller, Delete, Get, HttpCode, Param } from '@nestjs/common';
import {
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
import {
  SessionResponse,
  sessionIdSchema,
  sessionListResponseSchema,
  toSessionResponse,
} from '../../../sessions/presentation/schemas/session.schemas.js';
import type { AccountHolder } from '../../application/account-holder.js';
import { EndOtherSessionsUseCase } from '../../application/use-cases/end-other-sessions.use-case.js';
import { EndOwnSessionUseCase } from '../../application/use-cases/end-own-session.use-case.js';
import { ListOwnSessionsUseCase } from '../../application/use-cases/list-own-sessions.use-case.js';
import { AccountAccess } from '../decorators/account-access.decorator.js';
import { CurrentAccount } from '../decorators/current-account.decorator.js';

@ApiTags('Account')
@AccountAccess()
@ApiParam({ name: 'realm', example: 'shop' })
@Controller('realms/:realm/account/sessions')
export class AccountSessionsController {
  constructor(
    private readonly listOwnSessions: ListOwnSessionsUseCase,
    private readonly endOwnSession: EndOwnSessionUseCase,
    private readonly endOtherSessions: EndOtherSessionsUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List the own active sessions',
    description: 'Most recently used first.',
  })
  @ApiOkResponse({ schema: openApiSchema(sessionListResponseSchema) })
  async list(
    @CurrentAccount() holder: AccountHolder,
  ): Promise<SessionResponse[]> {
    const sessions = await this.listOwnSessions.execute(holder);
    return sessions.map((session) =>
      toSessionResponse(session, holder.sessionId),
    );
  }

  @Delete()
  @Audited('other_sessions_ended')
  @HttpCode(204)
  @ApiOperation({
    summary: 'End every other session',
    description: 'Keeps the session that made the request.',
  })
  @ApiNoContentResponse()
  async endOthers(@CurrentAccount() holder: AccountHolder): Promise<void> {
    await this.endOtherSessions.execute(holder);
  }

  @Delete(':sessionId')
  @Audited('session_ended')
  @HttpCode(204)
  @ApiOperation({ summary: 'End one of the own sessions' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ schema: openApiSchema(errorResponseSchema) })
  async end(
    @CurrentAccount() holder: AccountHolder,
    @Param('sessionId', new ZodValidationPipe(sessionIdSchema))
    sessionId: string,
  ): Promise<void> {
    await this.endOwnSession.execute(holder, sessionId);
  }
}
