export interface ReadDpopProof {
  jkt: string;
  jti: string;
  htm: string;
  htu: string;
  issuedAt: Date;
  ath?: string;
  nonce?: string;
}

export abstract class DpopProofReader {
  abstract read(proof: string): Promise<ReadDpopProof | null>;
}
