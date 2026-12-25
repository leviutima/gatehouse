import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class AccountLockedError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'account_locked';

  constructor() {
    super('Too many failed attempts: the account is locked for a while');
  }
}
