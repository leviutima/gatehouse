import { Module } from '@nestjs/common';
import { DatabaseProbe } from './application/database-probe.js';
import { CheckReadinessUseCase } from './application/use-cases/check-readiness.use-case.js';
import { ShutdownDrain } from './application/shutdown-drain.js';
import { PrismaDatabaseProbe } from './infrastructure/prisma-database-probe.js';
import { HealthController } from './presentation/controllers/health.controller.js';

@Module({
  controllers: [HealthController],
  providers: [
    CheckReadinessUseCase,
    ShutdownDrain,
    { provide: DatabaseProbe, useClass: PrismaDatabaseProbe },
  ],
})
export class HealthModule {}
