import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class SelfRemovalError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'cannot_remove_yourself';

  constructor() {
    super(
      'You cannot delete or anonymize your own account. Ask another admin.',
    );
  }
}
