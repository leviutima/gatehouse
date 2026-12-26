import { Injectable } from '@nestjs/common';
import { Clock } from '../../../../shared/application/time/clock.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { SessionManager } from '../../../sessions/application/services/session-manager.js';
import type { Session } from '../../../sessions/domain/entities/session.entity.js';
import { AuthorizationCompleter } from '../services/authorization-completer.js';
import {
  AuthorizationParams,
  AuthorizationRequestValidator,
  ValidAuthorizationRequest,
} from '../services/authorization-request-validator.js';
import type { RejectionReason } from '../rejection-reason.js';

export interface AuthorizeInput {
  realmName: string;
  params: AuthorizationParams;
  sessionToken: string | undefined;
}

export type AuthorizeOutcome =
  | { kind: 'rejected'; reason: RejectionReason }
  | { kind: 'redirect'; location: string }
  | { kind: 'login_required'; realm: Realm };

@Injectable()
export class AuthorizeUseCase {
  constructor(
    private readonly validator: AuthorizationRequestValidator,
    private readonly sessions: SessionManager,
    private readonly completer: AuthorizationCompleter,
    private readonly clock: Clock,
  ) {}

  async execute({
    realmName,
    params,
    sessionToken,
  }: AuthorizeInput): Promise<AuthorizeOutcome> {
    const outcome = await this.validator.validate(realmName, params);
    if (outcome.kind === 'rejected') {
      return outcome;
    }
    if (outcome.kind === 'redirect_error') {
      return {
        kind: 'redirect',
        location: this.completer.errorRedirect(outcome, realmName),
      };
    }

    const { request } = outcome;
    const session = await this.usableSession(request, sessionToken);
    if (session) {
      const { location } = await this.completer.complete(request, session);
      return { kind: 'redirect', location };
    }
    if (request.prompts.includes('none')) {
      return {
        kind: 'redirect',
        location: this.completer.errorRedirect(
          {
            kind: 'redirect_error',
            redirectUri: request.redirectUri,
            state: request.state,
            error: 'login_required',
            description: 'The user must sign in',
          },
          realmName,
        ),
      };
    }
    return { kind: 'login_required', realm: request.realm };
  }

  private async usableSession(
    { realm, prompts, maxAge }: ValidAuthorizationRequest,
    sessionToken: string | undefined,
  ): Promise<Session | null> {
    if (prompts.includes('login') || prompts.includes('select_account')) {
      return null;
    }
    const resumed = await this.sessions.resume(realm, sessionToken);
    if (
      !resumed ||
      (maxAge !== null &&
        resumed.session.isAuthenticationOlderThan(maxAge, this.clock.now()))
    ) {
      return null;
    }
    return resumed.session;
  }
}
