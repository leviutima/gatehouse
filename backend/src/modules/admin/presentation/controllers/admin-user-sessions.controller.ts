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
import type { Principal } from '../../../../shared/application/auth/principal.js';
import { CurrentUser } from '../../../../shared/presentation/decorators/current-user.decorator.js';
import { errorResponseSchema } from '../../../../shared/presentation/openapi/error-response.schema.js';
import { openApiSchema } from '../../../../shared/presentation/openapi/openapi-schema.js';
import { ZodValidationPipe } from '../../../../shared/presentation/pipes/zod-validation.pipe.js';
import { EndAllUserSessionsUseCase } from '../../application/use-cases/end-all-user-sessions.use-case.js';
import { EndUserSessionUseCase } from '../../application/use-cases/end-user-session.use-case.js';
import { ListUserSessionsUseCase } from '../../application/use-cases/list-user-sessions.use-case.js';
import { RealmAdmin } from '../decorators/admin-access.decorator.js';
import {
  SessionResponse,
  sessionIdSchema,
  sessionListResponseSchema,
  toSessionResponse,
} from '../../../sessions/presentation/schemas/session.schemas.js';
import { userIdSchema } from '../schemas/user.schemas.js';

const errorResponse = { schema: openApiSchema(errorResponseSchema) };

@ApiTags('Admin: Users')
@RealmAdmin()
@ApiParam({ name: 'realm', example: 'shop' })
@ApiNotFoundResponse(errorResponse)
@Controller('admin/realms/:realm/users/:userId/sessions')
export class AdminUserSessionsController {
  constructor(
    private readonly listUserSessions: ListUserSessionsUseCase,
    private readonly endUserSession: EndUserSessionUseCase,
    private readonly endAllUserSessions: EndAllUserSessionsUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List the active sessions of a user',
    description: 'Most recently used first.',
  })
  @ApiOkResponse({ schema: openApiSchema(sessionListResponseSchema) })
  async list(
    @Param('realm') realm: string,
    @Param('userId', new ZodValidationPipe(userIdSchema)) userId: string,
    @CurrentUser() actor: Principal,
  ): Promise<SessionResponse[]> {
    const sessions = await this.listUserSessions.execute({
      realmName: realm,
      userId,
    });
    return sessions.map((session) =>
      toSessionResponse(session, actor.sessionId),
    );
  }

  @Delete()
  @Audited('user_sessions_ended')
  @HttpCode(204)
  @ApiOperation({
    summary: 'End every session of a user',
    description:
      'Signs the user out everywhere: their access and refresh tokens stop working at once.',
  })
  @ApiNoContentResponse()
  async endAll(
    @Param('realm') realm: string,
    @Param('userId', new ZodValidationPipe(userIdSchema)) userId: string,
  ): Promise<void> {
    await this.endAllUserSessions.execute({ realmName: realm, userId });
  }

  @Delete(':sessionId')
  @Audited('user_session_ended')
  @HttpCode(204)
  @ApiOperation({
    summary: 'End one session of a user',
    description:
      'Signs the user out of that session: its access and refresh tokens stop working at once.',
  })
  @ApiNoContentResponse()
  async end(
    @Param('realm') realm: string,
    @Param('userId', new ZodValidationPipe(userIdSchema)) userId: string,
    @Param('sessionId', new ZodValidationPipe(sessionIdSchema))
    sessionId: string,
  ): Promise<void> {
    await this.endUserSession.execute({ realmName: realm, userId, sessionId });
  }
}
