import { Injectable } from '@nestjs/common';
import { LoginChallenges } from '../../../mfa/application/services/login-challenges.js';
import type { SessionDevice } from '../../../sessions/domain/session-device.js';
import {
  OtpSetup,
  SecondFactor,
} from '../../../mfa/application/services/second-factor.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import {
  PasswordAuthenticator,
  PasswordCredentials,
} from '../../../users/application/services/password-authenticator.js';
import { AccessAudit } from '../services/access-audit.js';
import { AuthorizationCompleter } from '../services/authorization-completer.js';
import {
  AuthorizationParams,
  AuthorizationRequestValidator,
} from '../services/authorization-request-validator.js';
import { LoginFinisher, type LoginResult } from '../services/login-finisher.js';
import type { RejectionReason } from '../rejection-reason.js';

export interface SignInInput {
  realmName: string;
  params: AuthorizationParams;
  credentials: PasswordCredentials;
  device: SessionDevice;
  sessionToken?: string;
}

export type SignInOutcome =
  | { kind: 'rejected'; reason: RejectionReason }
  | { kind: 'redirect'; location: string }
  | { kind: 'failed'; realm: Realm }
  | {
      kind: 'second_factor';
      realm: Realm;
      challengeToken: string;
      setup: OtpSetup | null;
    }
  | LoginResult;

@Injectable()
export class SignInUseCase {
  constructor(
    private readonly validator: AuthorizationRequestValidator,
    private readonly passwordAuthenticator: PasswordAuthenticator,
    private readonly secondFactor: SecondFactor,
    private readonly challenges: LoginChallenges,
    private readonly finisher: LoginFinisher,
    private readonly completer: AuthorizationCompleter,
    private readonly audit: AccessAudit,
  ) {}

  async execute({
    realmName,
    params,
    credentials,
    device,
    sessionToken,
  }: SignInInput): Promise<SignInOutcome> {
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
    const { realm } = request;
    const user = await this.passwordAuthenticator.authenticate(
      realm,
      credentials,
    );
    if (!user) {
      await this.audit.passwordFailed(
        { realm, device, clientId: request.client.clientId },
        credentials.identifier,
      );
      return { kind: 'failed', realm };
    }

    if (this.secondFactor.isRequired(realm, user)) {
      const pendingOtpSecret = user.hasOtp
        ? null
        : this.secondFactor.newEncryptedSecret();
      const { token } = await this.challenges.start({
        realm,
        user,
        clientId: request.client.id,
        pendingOtpSecret,
      });
      return {
        kind: 'second_factor',
        realm,
        challengeToken: token,
        setup: pendingOtpSecret
          ? this.secondFactor.setup(realm, user, pendingOtpSecret)
          : null,
      };
    }

    return this.finisher.finish(request, user, ['pwd'], device, sessionToken);
  }
}
