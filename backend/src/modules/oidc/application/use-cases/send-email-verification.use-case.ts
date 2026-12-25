import { Injectable, Logger } from '@nestjs/common';
import { SecretGenerator } from '../../../../shared/application/crypto/secret-generator.js';
import { SecretHasher } from '../../../../shared/application/crypto/secret-hasher.js';
import { Clock } from '../../../../shared/application/time/clock.js';
import { EmailVerificationTokenRepository } from '../../../email-verification/domain/repositories/email-verification-token.repository.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { EmailVerificationMailer } from '../email-verification-mailer.js';
import { RealmIssuer } from '../realm-issuer.js';
import type { UiLocale } from '../ui-locales.js';

export const EMAIL_VERIFICATION_LIFETIME_HOURS = 24;

export const EMAIL_VERIFICATION_COOLDOWN_SECONDS = 60;

export const EMAIL_VERIFICATION_PATH = '/protocol/openid-connect/verify-email';

export interface SendEmailVerificationInput {
  realm: Realm;
  user: User;
  returnTo: string;
  locale: UiLocale;
  requestedEmail?: string;
}

@Injectable()
export class SendEmailVerificationUseCase {
  private readonly logger = new Logger(SendEmailVerificationUseCase.name);

  constructor(
    private readonly tokens: EmailVerificationTokenRepository,
    private readonly mailer: EmailVerificationMailer,
    private readonly issuer: RealmIssuer,
    private readonly secretGenerator: SecretGenerator,
    private readonly secretHasher: SecretHasher,
    private readonly clock: Clock,
  ) {}

  async execute({
    realm,
    user,
    returnTo,
    locale,
    requestedEmail,
  }: SendEmailVerificationInput): Promise<boolean> {
    const email = requestedEmail ?? user.email;
    const now = this.clock.now();
    await this.tokens.deleteExpired(now);

    const token = this.secretGenerator.generate();
    const issued = await this.tokens.issue(
      {
        realmId: realm.id,
        userId: user.id,
        email,
        replacesEmail: email === user.email ? null : user.email,
        tokenHash: this.secretHasher.hash(token),
        returnTo,
        createdAt: now,
        expiresAt: new Date(
          now.getTime() + EMAIL_VERIFICATION_LIFETIME_HOURS * 3600 * 1000,
        ),
      },
      new Date(now.getTime() - EMAIL_VERIFICATION_COOLDOWN_SECONDS * 1000),
    );
    if (!issued) {
      return false;
    }

    const query = new URLSearchParams({ token, ui_locales: locale });
    this.mailer
      .send({
        to: email,
        locale,
        realmDisplayName: realm.displayName,
        username: user.username,
        link: `${this.issuer.forRealm(realm.name)}${EMAIL_VERIFICATION_PATH}?${query.toString()}`,
        lifetimeHours: EMAIL_VERIFICATION_LIFETIME_HOURS,
        requestedByUser: requestedEmail !== undefined,
      })
      .catch((error: unknown) => {
        this.logger.error(
          `Could not send the verification email of user ${user.id}`,
          error instanceof Error ? error.stack : String(error),
        );
      });
    return true;
  }
}
