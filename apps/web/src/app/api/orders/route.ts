// The same use case as the Orders page, exposed as JSON. Errors are RFC 9457 problem+json.
import { ListOrdersInput } from '@nulogic/contracts';
import { Unauthenticated } from '@nulogic/core';
import { unstable_rethrow } from 'next/navigation';
import { connection } from 'next/server';
import { getActor } from '@/server/auth/session';
import { container } from '@/server/container';
import { problemResponse, toAppError } from '@/server/errors';

export async function GET(request: Request) {
  await connection(); // per-request: never prerendered
  const requestId = crypto.randomUUID();
  try {
    const actor = await getActor();
    if (!actor) throw new Unauthenticated();
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const input = ListOrdersInput.parse(params);
    const app = await container();
    const result = await app.listOrders.execute(actor, input);
    if (!result.ok) return problemResponse(toAppError(result.error, requestId));
    return Response.json(result.value, { headers: { 'x-request-id': requestId } });
  } catch (error) {
    unstable_rethrow(error); // let Next handle its own control-flow errors
    return problemResponse(toAppError(error, requestId));
  }
}
