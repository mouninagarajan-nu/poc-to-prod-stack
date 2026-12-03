// defineAction: every Server Action gets the same pipeline.
//   requestId → auth → input validation → use case → error mapping → structured log (duration + query count)
import 'server-only';
import type { ActionResult } from '@nulogic/contracts';
import { Unauthenticated, type Actor, type DomainError, type Result } from '@nulogic/core';
import { unstable_rethrow } from 'next/navigation';
import type { z } from 'zod';
import { getActor } from './auth/session';
import { container, type Container } from './container';
import { toAppError } from './errors';
import { logger } from './logger';

type Handler<S extends z.ZodType, T> = (ctx: {
  actor: Actor;
  input: z.output<S>;
  app: Container;
  requestId: string;
}) => Promise<Result<T, DomainError>>;

export function defineAction<S extends z.ZodType, T>(name: string, schema: S, handler: Handler<S, T>) {
  return async (rawInput: z.input<S>): Promise<ActionResult<T>> => {
    const requestId = crypto.randomUUID();
    const started = performance.now();
    let outcome = 'ok';
    let queries = 0;
    try {
      const actor = await getActor();
      if (!actor) throw new Unauthenticated();
      const input = schema.parse(rawInput); // never trust the client, even though it validated too
      const app = await container();
      const run = await app.withQueryCount(() => handler({ actor, input, app, requestId }));
      queries = run.queries;
      if (run.result.ok) return { ok: true, data: run.result.value };
      outcome = run.result.error.kind;
      return { ok: false, error: toAppError(run.result.error, requestId) };
    } catch (error) {
      unstable_rethrow(error); // redirect()/notFound() inside a handler must still work
      const appError = toAppError(error, requestId);
      outcome = appError.kind;
      return { ok: false, error: appError };
    } finally {
      logger.info(
        { action: name, requestId, outcome, queries, durationMs: Math.round(performance.now() - started) },
        'action',
      );
    }
  };
}
