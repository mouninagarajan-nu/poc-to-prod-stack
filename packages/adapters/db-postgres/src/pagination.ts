// Opaque keyset cursors. Clients pass them back untouched; a tampered cursor is just "no results".
const CURSOR = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Cursor = { createdAt: string; id: string };

export const encodeCursor = (c: Cursor) => Buffer.from(`${c.createdAt}|${c.id}`).toString('base64url');

export function decodeCursor(value: string): Cursor | null {
  const [createdAt = '', id = ''] = Buffer.from(value, 'base64url').toString().split('|');
  return CURSOR.test(createdAt) && UUID.test(id) ? { createdAt, id } : null;
}
