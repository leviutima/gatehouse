import { Injectable } from '@nestjs/common';
import { SessionManager } from '../../../sessions/application/services/session-manager.js';
import type { SessionDevice } from '../../../sessions/domain/session-device.js';
import { LoginAttempts } from '../../../users/application/services/login-attempts.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { AuthorizationCompleter } from './authorization-completer.js';
import type { ValidAuthorizationRequest } from './authorization-request-validator.js';

export interface FinishedLogin {
  location: string;
  sessionToken: string;
}

@Injectable()
export class LoginFinisher {
  constructor(
    private readonly loginAttempts: LoginAttempts,
    private readonly sessions: SessionManager,
    private readonly completer: AuthorizationCompleter,
  ) {}

  async finish(
    request: ValidAuthorizationRequest,
    user: User,
    amr: readonly string[],
    device: SessionDevice,
    currentSessionToken?: string,
  ): Promise<FinishedLogin> {
    await this.loginAttempts.succeeded(user);
    const { session, token } = await this.sessions.start(
      request.realm,
      user,
      amr,
      device,
      currentSessionToken,
    );
    return {
      location: await this.completer.complete(request, session),
      sessionToken: token,
    };
  }
}
