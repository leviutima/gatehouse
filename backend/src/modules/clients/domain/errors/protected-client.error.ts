import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class ProtectedClientError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'protected_client';

  constructor(clientId: string) {
    super(
      `The "${clientId}" client cannot be deleted: the Gatehouse console signs in through it`,
    );
  }
}
