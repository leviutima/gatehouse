import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class OtpAlreadyConfiguredError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'otp_already_configured';

  constructor() {
    super('The account already has an authenticator app');
  }
}
