import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class OwnEmailNotVerifiedError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'own_email_not_verified';

  constructor() {
    super(
      'Verify your own email first, or you could be locked out of this realm',
    );
  }
}
