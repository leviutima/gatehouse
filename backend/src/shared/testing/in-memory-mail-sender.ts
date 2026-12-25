import {
  MailSender,
  type MailMessage,
} from '../application/mail/mail-sender.js';

export class InMemoryMailSender extends MailSender {
  readonly sent: MailMessage[] = [];

  constructor(public enabled = true) {
    super();
  }

  send(message: MailMessage): Promise<void> {
    if (!this.enabled) {
      return Promise.reject(new Error('Mail is not configured'));
    }
    this.sent.push(message);
    return Promise.resolve();
  }
}
