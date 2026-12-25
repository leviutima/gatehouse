export abstract class DatabaseProbe {
  abstract ping(): Promise<void>;
}
