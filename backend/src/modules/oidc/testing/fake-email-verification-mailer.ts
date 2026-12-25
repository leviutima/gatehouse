import {
  EmailChangedMail,
  EmailVerificationMail,
  EmailVerificationMailer,
} from '../application/email-verification-mailer.js';

export class FakeEmailVerificationMailer extends EmailVerificationMailer {
  readonly sent: EmailVerificationMail[] = [];
  readonly changed: EmailChangedMail[] = [];
  enabled = true;

  send(mail: EmailVerificationMail): Promise<void> {
    this.sent.push(mail);
    return Promise.resolve();
  }

  sendChanged(mail: EmailChangedMail): Promise<void> {
    this.changed.push(mail);
    return Promise.resolve();
  }
}
