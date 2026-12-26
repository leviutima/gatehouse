import { Module } from '@nestjs/common';
import { RealmsModule } from '../realms/realms.module.js';
import { AuditRecorder } from './application/services/audit-recorder.js';
import { ListAuditEventsUseCase } from './application/use-cases/list-audit-events.use-case.js';
import { AuditEventRepository } from './domain/repositories/audit-event.repository.js';
import { PrismaAuditEventRepository } from './infrastructure/repositories/prisma-audit-event.repository.js';

@Module({
  imports: [RealmsModule],
  providers: [
    { provide: AuditEventRepository, useClass: PrismaAuditEventRepository },
    AuditRecorder,
    ListAuditEventsUseCase,
  ],
  exports: [AuditEventRepository, AuditRecorder, ListAuditEventsUseCase],
})
export class AuditModule {}
