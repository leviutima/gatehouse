import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { Audited } from '../../../audit/presentation/decorators/audited.decorator.js';
import type { Principal } from '../../../../shared/application/auth/principal.js';
import { CurrentUser } from '../../../../shared/presentation/decorators/current-user.decorator.js';
import { errorResponseSchema } from '../../../../shared/presentation/openapi/error-response.schema.js';
import { openApiSchema } from '../../../../shared/presentation/openapi/openapi-schema.js';
import { ZodValidationPipe } from '../../../../shared/presentation/pipes/zod-validation.pipe.js';
import { CreateUserUseCase } from '../../../users/application/use-cases/create-user.use-case.js';
import { GetUserUseCase } from '../../../users/application/use-cases/get-user.use-case.js';
import { ListUsersUseCase } from '../../../users/application/use-cases/list-users.use-case.js';
import { ResetUserPasswordUseCase } from '../../../users/application/use-cases/reset-user-password.use-case.js';
import { UnlockUserUseCase } from '../../../users/application/use-cases/unlock-user.use-case.js';
import { ResetUserOtpUseCase } from '../../../mfa/application/use-cases/reset-user-otp.use-case.js';
import { AnonymizeUserUseCase } from '../../application/use-cases/anonymize-user.use-case.js';
import { DeleteUserUseCase } from '../../application/use-cases/delete-user.use-case.js';
import { UpdateUserUseCase } from '../../application/use-cases/update-user.use-case.js';
import { RealmAdmin } from '../decorators/admin-access.decorator.js';
import type {
  CreateUserRequest,
  ListUsersQuery,
  ResetPasswordRequest,
  UpdateUserRequest,
  UserResponse,
} from '../schemas/user.schemas.js';
import {
  createUserSchema,
  listUsersQuerySchema,
  resetPasswordSchema,
  toUserResponse,
  updateUserSchema,
  userIdSchema,
  userResponseSchema,
} from '../schemas/user.schemas.js';

const errorResponse = { schema: openApiSchema(errorResponseSchema) };

@ApiTags('Admin: Users')
@RealmAdmin()
@ApiParam({ name: 'realm', example: 'shop' })
@ApiNotFoundResponse(errorResponse)
@Controller('admin/realms/:realm/users')
export class AdminUsersController {
  constructor(
    private readonly listUsers: ListUsersUseCase,
    private readonly createUser: CreateUserUseCase,
    private readonly getUser: GetUserUseCase,
    private readonly updateUser: UpdateUserUseCase,
    private readonly resetUserPassword: ResetUserPasswordUseCase,
    private readonly unlockUser: UnlockUserUseCase,
    private readonly resetUserOtp: ResetUserOtpUseCase,
    private readonly anonymizeUser: AnonymizeUserUseCase,
    private readonly deleteUser: DeleteUserUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List the users of a realm' })
  @ApiQuery({ name: 'offset', required: false, example: 0 })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  @ApiQuery({
    name: 'search',
    required: false,
    example: 'ana',
    description: 'Part of the username or email, ignoring case',
  })
  @ApiOkResponse({
    schema: openApiSchema(z.array(userResponseSchema)),
    headers: {
      'X-Total-Count': {
        description: 'How many users match, across every page',
        schema: { type: 'integer' },
      },
    },
  })
  @ApiBadRequestResponse(errorResponse)
  async list(
    @Param('realm') realm: string,
    @Query(new ZodValidationPipe(listUsersQuerySchema)) query: ListUsersQuery,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserResponse[]> {
    const { users, total } = await this.listUsers.execute({
      realmName: realm,
      ...query,
    });
    response.setHeader('X-Total-Count', String(total));
    return users.map(toUserResponse);
  }

  @Post()
  @Audited('user_created')
  @ApiOperation({ summary: 'Create a user' })
  @ApiBody({ schema: openApiSchema(createUserSchema, 'input') })
  @ApiCreatedResponse({ schema: openApiSchema(userResponseSchema) })
  @ApiConflictResponse(errorResponse)
  @ApiUnprocessableEntityResponse(errorResponse)
  async create(
    @Param('realm') realm: string,
    @Body(new ZodValidationPipe(createUserSchema)) body: CreateUserRequest,
  ): Promise<UserResponse> {
    return toUserResponse(
      await this.createUser.execute({ realmName: realm, ...body }),
    );
  }

  @Get(':userId')
  @ApiOperation({ summary: 'Get a user' })
  @ApiOkResponse({ schema: openApiSchema(userResponseSchema) })
  async get(
    @Param('realm') realm: string,
    @Param('userId', new ZodValidationPipe(userIdSchema)) userId: string,
  ): Promise<UserResponse> {
    return toUserResponse(
      await this.getUser.execute({ realmName: realm, userId }),
    );
  }

  @Patch(':userId')
  @Audited('user_updated')
  @ApiOperation({
    summary: 'Enable, disable or mark the email of a user as verified',
    description:
      'The last enabled admin of a realm cannot be disabled, so the realm always keeps an admin.',
  })
  @ApiBody({ schema: openApiSchema(updateUserSchema, 'input') })
  @ApiOkResponse({ schema: openApiSchema(userResponseSchema) })
  @ApiConflictResponse(errorResponse)
  async update(
    @Param('realm') realm: string,
    @Param('userId', new ZodValidationPipe(userIdSchema)) userId: string,
    @Body(new ZodValidationPipe(updateUserSchema)) body: UpdateUserRequest,
  ): Promise<UserResponse> {
    return toUserResponse(
      await this.updateUser.execute({
        realmName: realm,
        userId,
        changes: body,
      }),
    );
  }

  @Put(':userId/password')
  @Audited('user_password_set')
  @HttpCode(204)
  @ApiOperation({ summary: 'Set a new password for a user' })
  @ApiBody({ schema: openApiSchema(resetPasswordSchema, 'input') })
  @ApiNoContentResponse()
  @ApiUnprocessableEntityResponse(errorResponse)
  async resetPassword(
    @Param('realm') realm: string,
    @Param('userId', new ZodValidationPipe(userIdSchema)) userId: string,
    @Body(new ZodValidationPipe(resetPasswordSchema))
    body: ResetPasswordRequest,
  ): Promise<void> {
    await this.resetUserPassword.execute({
      realmName: realm,
      userId,
      password: body.password,
    });
  }

  @Delete(':userId/lockout')
  @Audited('user_unlocked')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Unlock a user locked out by the brute force protection',
    description: 'Also forgets the wrong passwords counted so far.',
  })
  @ApiNoContentResponse()
  async unlock(
    @Param('realm') realm: string,
    @Param('userId', new ZodValidationPipe(userIdSchema)) userId: string,
  ): Promise<void> {
    await this.unlockUser.execute({ realmName: realm, userId });
  }

  @Delete(':userId/otp')
  @Audited('user_mfa_removed')
  @HttpCode(204)
  @ApiOperation({
    summary: "Remove a user's authenticator app",
    description:
      'Also deletes the recovery codes. If the realm requires MFA, the user sets up a new authenticator at the next sign-in.',
  })
  @ApiNoContentResponse()
  async resetOtp(
    @Param('realm') realm: string,
    @Param('userId', new ZodValidationPipe(userIdSchema)) userId: string,
  ): Promise<void> {
    await this.resetUserOtp.execute({ realmName: realm, userId });
  }

  @Post(':userId/anonymize')
  @Audited('user_anonymized')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Anonymize a user',
    description:
      'Wipes the personal data of the user and keeps only the id, for apps that still reference it. Ends their sessions, removes their roles and authenticator, and the account can never sign in or change again. You cannot anonymize yourself or the last enabled admin.',
  })
  @ApiOkResponse({ schema: openApiSchema(userResponseSchema) })
  @ApiConflictResponse(errorResponse)
  async anonymize(
    @Param('realm') realm: string,
    @Param('userId', new ZodValidationPipe(userIdSchema)) userId: string,
    @CurrentUser() actor: Principal,
  ): Promise<UserResponse> {
    return toUserResponse(
      await this.anonymizeUser.execute({ realmName: realm, userId, actor }),
    );
  }

  @Delete(':userId')
  @Audited('user_deleted')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Delete a user',
    description:
      'Removes the user and everything tied to them: sessions, tokens, roles and authenticator. You cannot delete yourself or the last enabled admin.',
  })
  @ApiNoContentResponse()
  @ApiConflictResponse(errorResponse)
  async remove(
    @Param('realm') realm: string,
    @Param('userId', new ZodValidationPipe(userIdSchema)) userId: string,
    @CurrentUser() actor: Principal,
  ): Promise<void> {
    await this.deleteUser.execute({ realmName: realm, userId, actor });
  }
}
