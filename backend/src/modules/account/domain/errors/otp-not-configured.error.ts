import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class OtpNotConfiguredError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'otp_not_configured';

  constructor() {
    super('The account has no authenticator app');
  }
}
