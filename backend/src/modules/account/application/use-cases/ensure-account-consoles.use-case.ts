import { Injectable } from '@nestjs/common';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import { AccountConsoleProvisioner } from '../services/account-console-provisioner.js';

@Injectable()
export class EnsureAccountConsolesUseCase {
  constructor(
    private readonly realms: RealmRepository,
    private readonly provisioner: AccountConsoleProvisioner,
  ) {}

  async execute(): Promise<string[]> {
    const created: string[] = [];
    for (const realm of await this.realms.list()) {
      if (await this.provisioner.ensureClient(realm)) {
        created.push(realm.name);
      }
    }
    return created;
  }
}
