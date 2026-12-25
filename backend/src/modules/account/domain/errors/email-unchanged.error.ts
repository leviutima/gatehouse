import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class EmailUnchangedError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'email_unchanged';

  constructor() {
    super('This is already the verified email of the account');
  }
}
