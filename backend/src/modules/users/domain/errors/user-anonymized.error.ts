import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class UserAnonymizedError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'user_anonymized';

  constructor(id: string) {
    super(`User "${id}" was anonymized and can no longer be changed`);
  }
}
