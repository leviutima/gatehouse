import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../../../../shared/presentation/http/authenticated-request.js';
import { ACCOUNT_CONSOLE_CLIENT_ID } from '../../domain/account-console-client.js';

@Injectable()
export class AccountGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { principal, params } = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    if (!principal) {
      throw new UnauthorizedException();
    }
    if (
      principal.realm !== params.realm ||
      principal.clientId !== ACCOUNT_CONSOLE_CLIENT_ID ||
      principal.sessionId === undefined
    ) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'forbidden',
        message:
          'Requires a user token of this realm issued to the account console',
      });
    }
    return true;
  }
}
