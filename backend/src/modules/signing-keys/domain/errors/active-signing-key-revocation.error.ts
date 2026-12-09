import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class ActiveSigningKeyRevocationError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'active_signing_key_cannot_be_revoked';

  constructor() {
    super('The active signing key cannot be revoked. Rotate it first.');
  }
}
