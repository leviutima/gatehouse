import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class InvalidOtpCodeError extends DomainError {
  readonly kind = 'invalid';
  readonly code = 'invalid_otp_code';

  constructor() {
    super('The authenticator code is wrong or has expired');
  }
}
