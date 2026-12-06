import { Module } from '@nestjs/common';
import { DpopNonces } from './application/dpop-nonces.js';
import { DpopProofReader } from './application/dpop-proof-reader.js';
import { DpopProofVerifier } from './application/services/dpop-proof-verifier.js';
import { DpopProofReplayRepository } from './domain/repositories/dpop-proof-replay.repository.js';
import { HmacDpopNonces } from './infrastructure/crypto/hmac-dpop-nonces.js';
import { JoseDpopProofReader } from './infrastructure/crypto/jose-dpop-proof-reader.js';
import { PrismaDpopProofReplayRepository } from './infrastructure/repositories/prisma-dpop-proof-replay.repository.js';

@Module({
  providers: [
    { provide: DpopProofReader, useClass: JoseDpopProofReader },
    { provide: DpopNonces, useClass: HmacDpopNonces },
    {
      provide: DpopProofReplayRepository,
      useClass: PrismaDpopProofReplayRepository,
    },
    DpopProofVerifier,
  ],
  exports: [DpopProofVerifier, DpopNonces],
})
export class DpopModule {}
