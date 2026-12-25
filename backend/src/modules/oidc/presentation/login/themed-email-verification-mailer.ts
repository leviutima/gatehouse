import { Injectable } from '@nestjs/common';
import { MailSender } from '../../../../shared/application/mail/mail-sender.js';
import {
  EmailChangedMail,
  EmailVerificationMail,
  EmailVerificationMailer,
} from '../../application/email-verification-mailer.js';
import { LoginTheme } from './login-theme.js';

@Injectable()
export class ThemedEmailVerificationMailer extends EmailVerificationMailer {
  constructor(
    private readonly mail: MailSender,
    private readonly theme: LoginTheme,
  ) {
    super();
  }

  get enabled(): boolean {
    return this.mail.enabled;
  }

  async send({ to, ...model }: EmailVerificationMail): Promise<void> {
    await this.mail.send({ to, ...this.theme.emailVerificationEmail(model) });
  }

  async sendChanged({ to, ...model }: EmailChangedMail): Promise<void> {
    await this.mail.send({ to, ...this.theme.emailChangedEmail(model) });
  }
}
