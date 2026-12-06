export interface SeenDpopProof {
  jkt: string;
  jti: string;
  expiresAt: Date;
}

export abstract class DpopProofReplayRepository {
  abstract remember(proof: SeenDpopProof, now: Date): Promise<boolean>;
}
