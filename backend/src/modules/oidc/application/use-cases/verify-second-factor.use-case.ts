import { Injectable } from '@nestjs/common';
import { LoginChallenges } from '../../../mfa/application/services/login-challenges.js';
import type { SessionDevice } from '../../../sessions/domain/session-device.js';
import {
  OtpSetup,
  SecondFactor,
} from '../../../mfa/application/services/second-factor.js';
import type { LoginChallenge } from '../../../mfa/domain/entities/login-challenge.entity.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import { AccessAudit, type AccessContext } from '../services/access-audit.js';
import { AuthorizationCompleter } from '../services/authorization-completer.js';
import {
  AuthorizationParams,
  AuthorizationRequestValidator,
  ValidAuthorizationRequest,
} from '../services/authorization-request-validator.js';
import { LoginFinisher, type LoginResult } from '../services/login-finisher.js';
import type { RejectionReason } from '../rejection-reason.js';

const SECOND_FACTOR_AMR = ['pwd', 'otp'] as const;

export interface VerifySecondFactorInput {
  realmName: string;
  params: AuthorizationParams;
  challengeToken: string | undefined;
  code: string;
  device: SessionDevice;
  sessionToken?: string;
}

export type VerifySecondFactorOutcome =
  | { kind: 'rejected'; reason: RejectionReason }
  | { kind: 'redirect'; location: string }
  | { kind: 'expired'; realm: Realm }
  | { kind: 'otp_failed'; realm: Realm }
  | { kind: 'setup_failed'; realm: Realm; setup: OtpSetup }
  | { kind: 'recovery_codes'; realm: Realm; codes: string[] }
  | LoginResult;

@Injectable()
export class VerifySecondFactorUseCase {
  constructor(
    private readonly validator: AuthorizationRequestValidator,
    private readonly challenges: LoginChallenges,
    private readonly secondFactor: SecondFactor,
    private readonly users: UserRepository,
    private readonly finisher: LoginFinisher,
    private readonly completer: AuthorizationCompleter,
    private readonly audit: AccessAudit,
  ) {}

  async execute({
    realmName,
    params,
    challengeToken,
    code,
    device,
    sessionToken,
  }: VerifySecondFactorInput): Promise<VerifySecondFactorOutcome> {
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
    const challenge = await this.challenges.resume(realm, challengeToken);
    if (!challenge || challenge.clientId !== request.client.id) {
      return { kind: 'expired', realm };
    }
    const user = await this.users.findById(realm.id, challenge.userId);
    if (!user?.enabled) {
      await this.challenges.end(challenge);
      return { kind: 'expired', realm };
    }

    if (challenge.verifiedAt) {
      return this.finish(request, challenge, user, device, sessionToken);
    }
    if (challenge.pendingOtpSecret !== null) {
      return this.enroll(
        realm,
        challenge,
        challenge.pendingOtpSecret,
        user,
        code,
        { realm, device, clientId: request.client.clientId },
      );
    }
    if (await this.secondFactor.verify(realm, user, code)) {
      return this.finish(request, challenge, user, device, sessionToken);
    }
    await this.audit.record(
      'sign_in_failed',
      { realm, device, clientId: request.client.clientId },
      user,
      ['wrong_code'],
    );
    return (await this.challenges.failedAttempt(challenge))
      ? { kind: 'otp_failed', realm }
      : { kind: 'expired', realm };
  }

  private async enroll(
    realm: Realm,
    challenge: LoginChallenge,
    pendingOtpSecret: string,
    user: User,
    code: string,
    access: AccessContext,
  ): Promise<VerifySecondFactorOutcome> {
    const codes = await this.secondFactor.enroll(
      realm,
      user,
      pendingOtpSecret,
      code,
    );
    if (codes) {
      await this.challenges.markVerified(challenge);
      await this.audit.record('mfa_enabled', access, user);
      return { kind: 'recovery_codes', realm, codes };
    }
    return (await this.challenges.failedAttempt(challenge))
      ? {
          kind: 'setup_failed',
          realm,
          setup: this.secondFactor.setup(realm, user, pendingOtpSecret),
        }
      : { kind: 'expired', realm };
  }

  private async finish(
    request: ValidAuthorizationRequest,
    challenge: LoginChallenge,
    user: User,
    device: SessionDevice,
    sessionToken: string | undefined,
  ): Promise<VerifySecondFactorOutcome> {
    await this.challenges.end(challenge);
    return this.finisher.finish(
      request,
      user,
      SECOND_FACTOR_AMR,
      device,
      sessionToken,
    );
  }
}
