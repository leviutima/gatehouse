import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class ProtectedClientError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'protected_client';

  constructor(clientId: string) {
    super(
      `The "${clientId}" client of the master realm cannot be deleted: the admin console signs in through it`,
    );
  }
}
