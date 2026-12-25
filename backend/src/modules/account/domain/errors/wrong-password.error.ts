import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class WrongPasswordError extends DomainError {
  readonly kind = 'invalid';
  readonly code = 'wrong_password';

  constructor() {
    super('The current password is wrong');
  }
}
