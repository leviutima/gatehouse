import { Injectable } from '@nestjs/common';
import type { SessionDevice } from '../../../sessions/domain/session-device.js';
import type { PasswordCredentials } from '../../../users/application/services/password-authenticator.js';
import { OAuthError } from '../errors/oauth.error.js';
import {
  AuthorizationParams,
  AuthorizationRequestValidator,
} from '../services/authorization-request-validator.js';
import { SignInUseCase, type SignInOutcome } from './sign-in.use-case.js';
import {
  VerifySecondFactorUseCase,
  type VerifySecondFactorOutcome,
} from './verify-second-factor.use-case.js';

export type NativeLoginStep =
  | { kind: 'password'; credentials: PasswordCredentials }
  | { kind: 'code'; authSession: string; code: string };

export interface AuthorizeNativelyInput {
  realmName: string;
  params: AuthorizationParams;
  step: NativeLoginStep;
  device: SessionDevice;
}

export type AuthorizeNativelyOutcome =
  | { kind: 'authorized'; code: string }
  | { kind: 'denied' }
  | { kind: 'code_required'; authSession: string }
  | { kind: 'wrong_code'; authSession: string }
  | { kind: 'expired' }
  | { kind: 'browser_required' };

@Injectable()
export class AuthorizeNativelyUseCase {
  constructor(
    private readonly validator: AuthorizationRequestValidator,
    private readonly signIn: SignInUseCase,
    private readonly verifySecondFactor: VerifySecondFactorUseCase,
  ) {}

  async execute({
    realmName,
    params,
    step,
    device,
  }: AuthorizeNativelyInput): Promise<AuthorizeNativelyOutcome> {
    const authorization = { ...params, response_type: 'code' };
    await this.assertAllowed(realmName, authorization);

    if (step.kind === 'password') {
      return fromPassword(
        await this.signIn.execute({
          realmName,
          params: authorization,
          credentials: step.credentials,
          device,
        }),
      );
    }
    return fromCode(
      await this.verifySecondFactor.execute({
        realmName,
        params: authorization,
        challengeToken: step.authSession,
        code: step.code,
        device,
      }),
      step.authSession,
    );
  }

  private async assertAllowed(
    realmName: string,
    params: AuthorizationParams,
  ): Promise<void> {
    const outcome = await this.validator.validate(realmName, params);
    if (outcome.kind === 'rejected') {
      throw invalidRequest();
    }
    if (outcome.kind === 'redirect_error') {
      throw OAuthError.invalidRequest(outcome.description);
    }
    if (!outcome.request.client.nativeLogin) {
      throw new OAuthError(
        'unauthorized_client',
        'The client is not allowed to sign users in natively',
      );
    }
  }
}

function fromPassword(outcome: SignInOutcome): AuthorizeNativelyOutcome {
  switch (outcome.kind) {
    case 'signed_in':
      return { kind: 'authorized', code: outcome.code };
    case 'failed':
      return { kind: 'denied' };
    case 'second_factor':
      return outcome.setup
        ? { kind: 'browser_required' }
        : { kind: 'code_required', authSession: outcome.challengeToken };
    case 'email_unverified':
      return { kind: 'browser_required' };
    case 'rejected':
    case 'redirect':
      throw invalidRequest();
  }
}

function fromCode(
  outcome: VerifySecondFactorOutcome,
  authSession: string,
): AuthorizeNativelyOutcome {
  switch (outcome.kind) {
    case 'signed_in':
      return { kind: 'authorized', code: outcome.code };
    case 'otp_failed':
      return { kind: 'wrong_code', authSession };
    case 'expired':
      return { kind: 'expired' };
    case 'setup_failed':
    case 'recovery_codes':
    case 'email_unverified':
      return { kind: 'browser_required' };
    case 'rejected':
    case 'redirect':
      throw invalidRequest();
  }
}

function invalidRequest(): OAuthError {
  return OAuthError.invalidRequest(
    'The realm, the client or the redirect_uri is not valid',
  );
}
