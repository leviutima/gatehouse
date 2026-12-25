import { Injectable } from '@nestjs/common';
import { MailSender } from '../../../../shared/application/mail/mail-sender.js';
import {
  PasswordResetMail,
  PasswordResetMailer,
} from '../../application/password-reset-mailer.js';
import { LoginTheme } from './login-theme.js';

@Injectable()
export class ThemedPasswordResetMailer extends PasswordResetMailer {
  constructor(
    private readonly mail: MailSender,
    private readonly theme: LoginTheme,
  ) {
    super();
  }

  get enabled(): boolean {
    return this.mail.enabled;
  }

  async send({ to, ...model }: PasswordResetMail): Promise<void> {
    await this.mail.send({ to, ...this.theme.passwordResetEmail(model) });
  }
}
