import { Injectable } from '@nestjs/common';
import { MailNotConfiguredError } from '../../../../shared/application/mail/mail-not-configured.error.js';
import { MailSender } from '../../../../shared/application/mail/mail-sender.js';
import type { UiLocale } from '../../../oidc/application/ui-locales.js';
import { SendEmailVerificationUseCase } from '../../../oidc/application/use-cases/send-email-verification.use-case.js';
import { EmailLinkTooSoonError } from '../../domain/errors/email-link-too-soon.error.js';
import { EmailUnchangedError } from '../../domain/errors/email-unchanged.error.js';
import { AccountConsoleUrls } from '../account-console-urls.js';
import type { AccountHolder } from '../account-holder.js';
import { AccountFinder } from '../services/account-finder.js';
import { CurrentPassword } from '../services/current-password.js';

export interface RequestEmailChangeInput {
  currentPassword: string;
  newEmail: string;
  locale: UiLocale;
}

@Injectable()
export class RequestEmailChangeUseCase {
  constructor(
    private readonly finder: AccountFinder,
    private readonly currentPassword: CurrentPassword,
    private readonly sendVerification: SendEmailVerificationUseCase,
    private readonly urls: AccountConsoleUrls,
    private readonly mail: MailSender,
  ) {}

  async execute(
    holder: AccountHolder,
    { currentPassword, newEmail, locale }: RequestEmailChangeInput,
  ): Promise<void> {
    const account = await this.finder.find(holder);
    const { realm, user } = account;
    if (!this.mail.enabled) {
      throw new MailNotConfiguredError();
    }
    const unchanged = newEmail.toLowerCase() === user.email.toLowerCase();
    if (unchanged && user.emailVerified) {
      throw new EmailUnchangedError();
    }
    await this.currentPassword.assertCorrect(account, currentPassword);
    const sent = await this.sendVerification.execute({
      realm,
      user,
      returnTo: this.urls.forRealm(realm.name) ?? '/',
      locale,
      requestedEmail: unchanged ? user.email : newEmail,
    });
    if (!sent) {
      throw new EmailLinkTooSoonError();
    }
  }
}
