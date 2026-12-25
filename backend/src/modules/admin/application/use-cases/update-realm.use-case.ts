import { Injectable } from '@nestjs/common';
import type { Principal } from '../../../../shared/application/auth/principal.js';
import { MailNotConfiguredError } from '../../../../shared/application/mail/mail-not-configured.error.js';
import { MailSender } from '../../../../shared/application/mail/mail-sender.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { MasterRealmCannotBeDisabledError } from '../../../realms/domain/errors/master-realm-cannot-be-disabled.error.js';
import { assertValidRealmSettings } from '../../../realms/domain/realm-settings.js';
import {
  RealmRepository,
  UpdateRealmData,
} from '../../../realms/domain/repositories/realm.repository.js';
import { AdminAuthorizer } from '../../../roles/application/services/admin-authorizer.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import { OwnEmailNotVerifiedError } from '../errors/own-email-not-verified.error.js';
import { RealmStatusRequiresGlobalAdminError } from '../errors/realm-status-requires-global-admin.error.js';
import { RealmResourceFinder } from '../services/realm-resource-finder.js';

export interface UpdateRealmInput {
  actor: Principal;
  realmName: string;
  changes: UpdateRealmData;
}

@Injectable()
export class UpdateRealmUseCase {
  constructor(
    private readonly finder: RealmResourceFinder,
    private readonly realms: RealmRepository,
    private readonly authorizer: AdminAuthorizer,
    private readonly users: UserRepository,
    private readonly mail: MailSender,
  ) {}

  async execute({
    actor,
    realmName,
    changes,
  }: UpdateRealmInput): Promise<Realm> {
    const realm = await this.finder.realm(realmName);

    if (changes.enabled !== undefined && changes.enabled !== realm.enabled) {
      if (!(await this.authorizer.isGlobalAdmin(actor))) {
        throw new RealmStatusRequiresGlobalAdminError();
      }
      if (realm.isMaster) {
        throw new MasterRealmCannotBeDisabledError();
      }
    }

    if (changes.emailVerificationRequired && !realm.emailVerificationRequired) {
      await this.assertCanRequireVerification(actor, realm);
    }

    const displayName = changes.displayName?.trim();
    assertValidRealmSettings({
      name: realm.name,
      displayName: displayName ?? realm.displayName,
      passwordMinLength: changes.passwordMinLength,
      accessTokenLifespan: changes.accessTokenLifespan,
      sessionIdleTimeout:
        changes.sessionIdleTimeout ?? realm.sessionIdleTimeout,
      sessionMaxLifespan:
        changes.sessionMaxLifespan ?? realm.sessionMaxLifespan,
      maxLoginFailures: changes.maxLoginFailures,
      lockoutDuration: changes.lockoutDuration,
      keyRotationDays: changes.keyRotationDays,
    });

    return this.realms.update(realm.id, { ...changes, displayName });
  }

  private async assertCanRequireVerification(
    actor: Principal,
    realm: Realm,
  ): Promise<void> {
    if (!this.mail.enabled) {
      throw new MailNotConfiguredError();
    }
    if (actor.realm !== realm.name) {
      return;
    }
    const user = await this.users.findById(realm.id, actor.subject);
    if (user && !user.emailVerified) {
      throw new OwnEmailNotVerifiedError();
    }
  }
}
