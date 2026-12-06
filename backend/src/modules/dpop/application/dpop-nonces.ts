export abstract class DpopNonces {
  abstract issue(): string;
  abstract isFresh(nonce: string): boolean;
}
