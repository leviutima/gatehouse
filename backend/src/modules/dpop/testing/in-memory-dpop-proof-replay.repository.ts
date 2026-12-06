import {
  DpopProofReplayRepository,
  SeenDpopProof,
} from '../domain/repositories/dpop-proof-replay.repository.js';

export class InMemoryDpopProofReplayRepository extends DpopProofReplayRepository {
  readonly seen: SeenDpopProof[] = [];

  remember(proof: SeenDpopProof, now: Date): Promise<boolean> {
    const alive = this.seen.filter(
      ({ expiresAt }) => expiresAt.getTime() > now.getTime(),
    );
    this.seen.splice(0, this.seen.length, ...alive);
    if (
      this.seen.some(({ jkt, jti }) => jkt === proof.jkt && jti === proof.jti)
    ) {
      return Promise.resolve(false);
    }
    this.seen.push({ ...proof });
    return Promise.resolve(true);
  }
}
