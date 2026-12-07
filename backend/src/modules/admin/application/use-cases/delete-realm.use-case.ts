import { Injectable } from '@nestjs/common';
import { MasterRealmCannotBeDeletedError } from '../../../realms/domain/errors/master-realm-cannot-be-deleted.error.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import { RealmResourceFinder } from '../services/realm-resource-finder.js';

@Injectable()
export class DeleteRealmUseCase {
  constructor(
    private readonly finder: RealmResourceFinder,
    private readonly realms: RealmRepository,
  ) {}

  async execute(realmName: string): Promise<void> {
    const realm = await this.finder.realm(realmName);
    if (realm.isMaster) {
      throw new MasterRealmCannotBeDeletedError();
    }
    await this.realms.delete(realm.id);
  }
}
