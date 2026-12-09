import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class MasterRealmCannotBeDeletedError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'master_realm_cannot_be_deleted';

  constructor() {
    super('The master realm cannot be deleted');
  }
}
