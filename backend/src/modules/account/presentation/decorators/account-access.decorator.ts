import { applyDecorators, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { errorResponseSchema } from '../../../../shared/presentation/openapi/error-response.schema.js';
import { openApiSchema } from '../../../../shared/presentation/openapi/openapi-schema.js';
import { ACCESS_TOKEN_SECURITY } from '../../../../shared/presentation/openapi/setup-swagger.js';
import { AccountGuard } from '../guards/account.guard.js';

export const AccountAccess = () =>
  applyDecorators(
    UseGuards(AccountGuard),
    ApiBearerAuth(ACCESS_TOKEN_SECURITY),
    ApiUnauthorizedResponse({ schema: openApiSchema(errorResponseSchema) }),
    ApiForbiddenResponse({ schema: openApiSchema(errorResponseSchema) }),
  );
