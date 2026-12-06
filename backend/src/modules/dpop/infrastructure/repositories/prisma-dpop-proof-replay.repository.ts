import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service.js';
import {
  DpopProofReplayRepository,
  SeenDpopProof,
} from '../../domain/repositories/dpop-proof-replay.repository.js';

@Injectable()
export class PrismaDpopProofReplayRepository extends DpopProofReplayRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async remember(proof: SeenDpopProof, now: Date): Promise<boolean> {
    await this.prisma.db.dpopProofJti.deleteMany({
      where: { expiresAt: { lte: now } },
    });
    const { count } = await this.prisma.db.dpopProofJti.createMany({
      data: [proof],
      skipDuplicates: true,
    });
    return count === 1;
  }
}
