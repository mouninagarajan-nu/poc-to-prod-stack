import { connection } from 'next/server';
import { container } from '@/server/container';

/** Liveness + database reachability. Used by uptime checks. */
export async function GET() {
  await connection();
  try {
    const app = await container();
    await app.ping();
    return Response.json({ status: 'ok' });
  } catch {
    return Response.json({ status: 'error' }, { status: 503 });
  }
}
