import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class SigningKeyNotFoundError extends DomainError {
  readonly kind = 'not_found';
  readonly code = 'signing_key_not_found';

  constructor(kid: string) {
    super(`Signing key "${kid}" not found in the realm`);
  }
}
