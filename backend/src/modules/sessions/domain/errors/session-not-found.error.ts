import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class SessionNotFoundError extends DomainError {
  readonly kind = 'not_found';
  readonly code = 'session_not_found';

  constructor(id: string) {
    super(`Session "${id}" not found for the user`);
  }
}
