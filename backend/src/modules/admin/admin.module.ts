import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module.js';
import { ClientsModule } from '../clients/clients.module.js';
import { MfaModule } from '../mfa/mfa.module.js';
import { RealmsModule } from '../realms/realms.module.js';
import { RolesModule } from '../roles/roles.module.js';
import { SigningKeysModule } from '../signing-keys/signing-keys.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { UsersModule } from '../users/users.module.js';
import { RealmResourceFinder } from './application/services/realm-resource-finder.js';
import { UserRemovalGuard } from './application/services/user-removal-guard.js';
import { AnonymizeUserUseCase } from './application/use-cases/anonymize-user.use-case.js';
import { DeleteClientUseCase } from './application/use-cases/delete-client.use-case.js';
import { DeleteRealmUseCase } from './application/use-cases/delete-realm.use-case.js';
import { DeleteUserUseCase } from './application/use-cases/delete-user.use-case.js';
import { AssignUserRoleUseCase } from './application/use-cases/assign-user-role.use-case.js';
import { CreateRealmUseCase } from './application/use-cases/create-realm.use-case.js';
import { CreateRoleUseCase } from './application/use-cases/create-role.use-case.js';
import { EndAllUserSessionsUseCase } from './application/use-cases/end-all-user-sessions.use-case.js';
import { EndUserSessionUseCase } from './application/use-cases/end-user-session.use-case.js';
import { ListUserSessionsUseCase } from './application/use-cases/list-user-sessions.use-case.js';
import { DeleteRoleUseCase } from './application/use-cases/delete-role.use-case.js';
import { ListRolesUseCase } from './application/use-cases/list-roles.use-case.js';
import { ListUserRolesUseCase } from './application/use-cases/list-user-roles.use-case.js';
import { UnassignUserRoleUseCase } from './application/use-cases/unassign-user-role.use-case.js';
import { UpdateRealmUseCase } from './application/use-cases/update-realm.use-case.js';
import { UpdateUserUseCase } from './application/use-cases/update-user.use-case.js';
import { AdminClientRolesController } from './presentation/controllers/admin-client-roles.controller.js';
import { AdminClientsController } from './presentation/controllers/admin-clients.controller.js';
import { AdminRealmsController } from './presentation/controllers/admin-realms.controller.js';
import { AdminRolesController } from './presentation/controllers/admin-roles.controller.js';
import { AdminSigningKeysController } from './presentation/controllers/admin-signing-keys.controller.js';
import { AdminUserClientRolesController } from './presentation/controllers/admin-user-client-roles.controller.js';
import { AdminUserRolesController } from './presentation/controllers/admin-user-roles.controller.js';
import { AdminUserSessionsController } from './presentation/controllers/admin-user-sessions.controller.js';
import { AdminUsersController } from './presentation/controllers/admin-users.controller.js';
import { AdminGuard } from './presentation/guards/admin.guard.js';
import { AuditModule } from '../audit/audit.module.js';
import { AdminAuditController } from './presentation/controllers/admin-audit.controller.js';

@Module({
  imports: [
    RealmsModule,
    UsersModule,
    MfaModule,
    RolesModule,
    SigningKeysModule,
    SessionsModule,
    ClientsModule,
    AccountModule,
    AuditModule,
  ],
  controllers: [
    AdminAuditController,
    AdminRealmsController,
    AdminUsersController,
    AdminUserSessionsController,
    AdminRolesController,
    AdminSigningKeysController,
    AdminUserRolesController,
    AdminClientsController,
    AdminClientRolesController,
    AdminUserClientRolesController,
  ],
  providers: [
    RealmResourceFinder,
    UserRemovalGuard,
    AnonymizeUserUseCase,
    DeleteUserUseCase,
    DeleteClientUseCase,
    DeleteRealmUseCase,
    CreateRealmUseCase,
    UpdateRealmUseCase,
    UpdateUserUseCase,
    ListRolesUseCase,
    CreateRoleUseCase,
    DeleteRoleUseCase,
    ListUserRolesUseCase,
    AssignUserRoleUseCase,
    UnassignUserRoleUseCase,
    ListUserSessionsUseCase,
    EndUserSessionUseCase,
    EndAllUserSessionsUseCase,
    AdminGuard,
  ],
})
export class AdminModule {}
