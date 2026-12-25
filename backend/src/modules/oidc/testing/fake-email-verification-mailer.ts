import {
  EmailVerificationMail,
  EmailVerificationMailer,
} from '../application/email-verification-mailer.js';

export class FakeEmailVerificationMailer extends EmailVerificationMailer {
  readonly sent: EmailVerificationMail[] = [];
  enabled = true;

  send(mail: EmailVerificationMail): Promise<void> {
    this.sent.push(mail);
    return Promise.resolve();
  }
}
