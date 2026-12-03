// Transactions without passing `tx` around: the active transaction travels in AsyncLocalStorage.
// Repositories call ctx.exec(), which is the transaction inside uow.run() and the plain db outside it.
import { AsyncLocalStorage } from 'node:async_hooks';
import type { UnitOfWork } from '@nulogic/core';
import { isErrResult } from '@nulogic/core';
import { TransactionRollbackError } from 'drizzle-orm';
import type { Db, Executor, Tx } from './client';

type TxState = { tx: Tx; afterCommit: (() => Promise<void>)[] };

export class DbContext {
  private readonly store = new AsyncLocalStorage<TxState>();
  constructor(readonly db: Db) {}

  exec(): Executor {
    return this.store.getStore()?.tx ?? this.db;
  }

  /** @internal used by DrizzleUnitOfWork */
  transactionState() {
    return this.store;
  }
}

export class DrizzleUnitOfWork implements UnitOfWork {
  constructor(private readonly ctx: DbContext) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    const store = this.ctx.transactionState();
    if (store.getStore()) return fn(); // nested: join the outer transaction

    const afterCommit: (() => Promise<void>)[] = [];
    let out: T | undefined;
    let committed = false;
    try {
      await this.ctx.db.transaction(async (tx) => {
        out = await store.run({ tx, afterCommit }, fn);
        if (isErrResult(out)) tx.rollback(); // a business failure undoes every write in the use case
      });
      committed = true;
    } catch (e) {
      if (!(e instanceof TransactionRollbackError)) throw e;
    }
    // Side effects only after COMMIT. They run in parallel and a failing email must not fail the order.
    // Need guaranteed delivery? Write an outbox row inside the transaction instead (see ENGINEERING_STANDARDS §8).
    if (committed) await Promise.allSettled(afterCommit.map((cb) => cb()));
    return out as T;
  }

  afterCommit(callback: () => Promise<void>): void {
    const state = this.ctx.transactionState().getStore();
    if (state) state.afterCommit.push(callback);
    else void callback();
  }
}
