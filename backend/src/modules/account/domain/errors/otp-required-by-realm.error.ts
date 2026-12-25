import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class OtpRequiredByRealmError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'otp_required_by_realm';

  constructor() {
    super(
      'The realm requires two-step verification, so it cannot be turned off',
    );
  }
}
