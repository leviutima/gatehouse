import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class OtpSetupExpiredError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'otp_setup_expired';

  constructor() {
    super('The authenticator setup has expired: start it again');
  }
}
