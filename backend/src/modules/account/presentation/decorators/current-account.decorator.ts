import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../../../../shared/presentation/http/authenticated-request.js';
import type { AccountHolder } from '../../application/account-holder.js';

export const CurrentAccount = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AccountHolder => {
    const { principal } = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    if (principal?.sessionId === undefined) {
      throw new UnauthorizedException();
    }
    return {
      realmName: principal.realm,
      userId: principal.subject,
      sessionId: principal.sessionId,
    };
  },
);
