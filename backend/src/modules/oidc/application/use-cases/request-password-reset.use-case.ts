import { Injectable, Logger } from '@nestjs/common';
import { SecretGenerator } from '../../../../shared/application/crypto/secret-generator.js';
import { SecretHasher } from '../../../../shared/application/crypto/secret-hasher.js';
import { Clock } from '../../../../shared/application/time/clock.js';
import { PasswordResetTokenRepository } from '../../../password-reset/domain/repositories/password-reset-token.repository.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { findLoginUser } from '../../../users/application/services/find-login-user.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import { PasswordResetMailer } from '../password-reset-mailer.js';
import { RealmIssuer } from '../realm-issuer.js';
import type { RejectionReason } from '../rejection-reason.js';
import {
  AuthorizationParams,
  AuthorizationRequestValidator,
} from '../services/authorization-request-validator.js';
import { AuthorizationCompleter } from '../services/authorization-completer.js';
import type { UiLocale } from '../ui-locales.js';

export const PASSWORD_RESET_LIFETIME_SECONDS = 900;

export const PASSWORD_RESET_COOLDOWN_SECONDS = 60;

export const PASSWORD_RESET_PATH = '/protocol/openid-connect/reset-password';

export interface RequestPasswordResetInput {
  realmName: string;
  params: AuthorizationParams;
  identifier: string;
  returnTo: string;
  locale: UiLocale;
}

export type PasswordResetRequestOutcome =
  | { kind: 'rejected'; reason: RejectionReason }
  | { kind: 'redirect'; location: string }
  | { kind: 'unavailable' }
  | { kind: 'ready'; realm: Realm };

@Injectable()
export class RequestPasswordResetUseCase {
  private readonly logger = new Logger(RequestPasswordResetUseCase.name);

  constructor(
    private readonly validator: AuthorizationRequestValidator,
    private readonly completer: AuthorizationCompleter,
    private readonly users: UserRepository,
    private readonly tokens: PasswordResetTokenRepository,
    private readonly mailer: PasswordResetMailer,
    private readonly issuer: RealmIssuer,
    private readonly secretGenerator: SecretGenerator,
    private readonly secretHasher: SecretHasher,
    private readonly clock: Clock,
  ) {}

  async prepare(
    realmName: string,
    params: AuthorizationParams,
  ): Promise<PasswordResetRequestOutcome> {
    if (!this.mailer.enabled) {
      return { kind: 'unavailable' };
    }
    const outcome = await this.validator.validate(realmName, params);
    switch (outcome.kind) {
      case 'rejected':
        return outcome;
      case 'redirect_error':
        return {
          kind: 'redirect',
          location: this.completer.errorRedirect(outcome, realmName),
        };
      case 'valid':
        return { kind: 'ready', realm: outcome.request.realm };
    }
  }

  async execute({
    realmName,
    params,
    identifier,
    returnTo,
    locale,
  }: RequestPasswordResetInput): Promise<PasswordResetRequestOutcome> {
    const outcome = await this.prepare(realmName, params);
    if (outcome.kind !== 'ready') {
      return outcome;
    }

    const { realm } = outcome;
    const now = this.clock.now();
    await this.tokens.deleteExpired(now);

    const trimmed = identifier.trim();
    const user = trimmed
      ? await findLoginUser(this.users, realm, trimmed)
      : null;
    if (!user?.enabled || user.isAnonymized) {
      return outcome;
    }

    const token = this.secretGenerator.generate();
    const issued = await this.tokens.issue(
      {
        realmId: realm.id,
        userId: user.id,
        tokenHash: this.secretHasher.hash(token),
        returnTo,
        createdAt: now,
        expiresAt: new Date(
          now.getTime() + PASSWORD_RESET_LIFETIME_SECONDS * 1000,
        ),
      },
      new Date(now.getTime() - PASSWORD_RESET_COOLDOWN_SECONDS * 1000),
    );
    if (!issued) {
      return outcome;
    }

    const link = `${this.issuer.forRealm(realm.name)}${PASSWORD_RESET_PATH}?${new URLSearchParams({ token, ui_locales: locale }).toString()}`;
    this.mailer
      .send({
        to: user.email,
        locale,
        realmDisplayName: realm.displayName,
        username: user.username,
        link,
        lifetimeMinutes: PASSWORD_RESET_LIFETIME_SECONDS / 60,
      })
      .catch((error: unknown) => {
        this.logger.error(
          `Could not send the password reset email of user ${user.id}`,
          error instanceof Error ? error.stack : String(error),
        );
      });
    return outcome;
  }
}
