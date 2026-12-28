import { Module } from '@nestjs/common';
import { AuditReceiver } from './application/ports/audit-receiver.js';
import { AuditSource } from './application/ports/audit-source.js';
import { ForwardAuditEventsUseCase } from './application/use-cases/forward-audit-events.use-case.js';
import { AuditForwardingLoop } from './infrastructure/audit-forwarding-loop.js';
import { HttpAuditReceiver } from './infrastructure/http-audit-receiver.js';
import { PrismaAuditSource } from './infrastructure/prisma-audit-source.js';

@Module({
  providers: [
    { provide: AuditSource, useClass: PrismaAuditSource },
    { provide: AuditReceiver, useClass: HttpAuditReceiver },
    ForwardAuditEventsUseCase,
    AuditForwardingLoop,
  ],
})
export class AuditForwardingModule {}
