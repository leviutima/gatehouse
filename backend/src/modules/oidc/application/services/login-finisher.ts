import { Injectable } from '@nestjs/common';
import { SessionManager } from '../../../sessions/application/services/session-manager.js';
import type { SessionDevice } from '../../../sessions/domain/session-device.js';
import { LoginAttempts } from '../../../users/application/services/login-attempts.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { EmailVerificationMailer } from '../email-verification-mailer.js';
import { AccessAudit } from './access-audit.js';
import { AuthorizationCompleter } from './authorization-completer.js';
import type { ValidAuthorizationRequest } from './authorization-request-validator.js';

export type LoginResult =
  | { kind: 'email_unverified'; realm: Realm; user: User }
  | {
      kind: 'signed_in';
      realm: Realm;
      code: string;
      location: string;
      sessionToken: string;
    };

@Injectable()
export class LoginFinisher {
  constructor(
    private readonly loginAttempts: LoginAttempts,
    private readonly sessions: SessionManager,
    private readonly completer: AuthorizationCompleter,
    private readonly verificationMailer: EmailVerificationMailer,
    private readonly audit: AccessAudit,
  ) {}

  async finish(
    request: ValidAuthorizationRequest,
    user: User,
    amr: readonly string[],
    device: SessionDevice,
    currentSessionToken?: string,
  ): Promise<LoginResult> {
    await this.loginAttempts.succeeded(user);
    const { realm } = request;
    const access = { realm, device, clientId: request.client.clientId };
    if (
      realm.emailVerificationRequired &&
      !user.emailVerified &&
      this.verificationMailer.enabled
    ) {
      await this.audit.record('sign_in_failed', access, user, [
        'email_unverified',
      ]);
      return { kind: 'email_unverified', realm, user };
    }
    const { session, token } = await this.sessions.start(
      realm,
      user,
      amr,
      device,
      currentSessionToken,
    );
    await this.audit.record('sign_in', access, user, amr);
    const { code, location } = await this.completer.complete(request, session);
    return {
      kind: 'signed_in',
      realm,
      code,
      location,
      sessionToken: token,
    };
  }
}
