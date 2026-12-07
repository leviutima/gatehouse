import { Injectable } from '@nestjs/common';
import { RoleRepository } from '../../../roles/domain/repositories/role.repository.js';
import { RealmResourceFinder } from '../services/realm-resource-finder.js';

export interface UserRoleInput {
  realmName: string;
  clientId?: string;
  userId: string;
  roleName: string;
}

@Injectable()
export class AssignUserRoleUseCase {
  constructor(
    private readonly finder: RealmResourceFinder,
    private readonly roles: RoleRepository,
  ) {}

  async execute({
    realmName,
    clientId,
    userId,
    roleName,
  }: UserRoleInput): Promise<void> {
    const realm = await this.finder.realm(realmName);
    const user = await this.finder.activeUser(realm, userId);
    const role = await this.finder.role(
      realm,
      roleName,
      await this.finder.roleScope(realm, clientId),
    );
    await this.roles.assign({
      realmId: realm.id,
      userId: user.id,
      roleId: role.id,
    });
  }
}
