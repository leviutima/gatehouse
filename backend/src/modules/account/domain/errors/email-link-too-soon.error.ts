import { DomainError } from '../../../../shared/domain/errors/domain-error.js';

export class EmailLinkTooSoonError extends DomainError {
  readonly kind = 'conflict';
  readonly code = 'email_link_too_soon';

  constructor() {
    super(
      'A link was sent less than a minute ago: wait before asking for another',
    );
  }
}
