import { DomainError } from '../../domain/errors/domain-error.js';

export class MailNotConfiguredError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'mail_not_configured';

  constructor() {
    super('Email verification needs an SMTP server: set GATEHOUSE_SMTP_URL');
  }
}
