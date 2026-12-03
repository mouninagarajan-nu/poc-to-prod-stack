// Cross-cutting ports. Implementations live in adapters or the composition root.

export interface Clock {
  now(): Date;
}

export interface IdGenerator {
  /** Time-ordered UUID v7. */
  next(): string;
}

export interface UnitOfWork {
  /** Runs fn in one transaction. A returned `err(...)` Result rolls back. */
  run<T>(fn: () => Promise<T>): Promise<T>;
  /** Side effects (emails, webhooks) that must only happen after COMMIT. */
  afterCommit(callback: () => Promise<void>): void;
}

export interface Mailer {
  send(message: { to: string; template: string; data: Record<string, string | number> }): Promise<void>;
}
