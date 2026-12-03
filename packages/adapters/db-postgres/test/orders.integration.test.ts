// Real SQL against embedded Postgres (PGlite): same migrations, same queries as production.
import path from 'node:path';
import { DEMO_PERSONAS } from '@nulogic/contracts';
import { CancelOrder, createActor, CreateOrder, GetOrder, ListOrders, type Actor } from '@nulogic/core';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { countQueries, createPostgresAdapters, migrate, seed } from '../src';
import { products } from '../src/schema';
import { DEMO_PRODUCTS } from '../src/seed';

const adapters = createPostgresAdapters({ driver: 'pglite' });
const { db } = adapters.database;
let n = 0;
const ids = { next: () => `0193b000-0000-7000-8000-${String(++n).padStart(12, '0')}` };
let minute = 0;
const clock = { now: () => new Date(Date.UTC(2026, 0, 1, 0, ++minute)) };
const sent: unknown[] = [];
const deps = { ...adapters, ids, clock, mailer: { send: async (m: unknown) => void sent.push(m) } };
const createOrder = new CreateOrder(deps);
const cancelOrder = new CancelOrder(deps);
const listOrders = new ListOrders(adapters.orderReadModel);
const getOrder = new GetOrder(adapters.orderReadModel);

const persona = (role: string): Actor => {
  const p = DEMO_PERSONAS.find((x) => x.roles.includes(role as never));
  if (!p) throw new Error(role);
  return createActor({ userId: p.id, sessionId: 's', name: p.name, email: p.email, roles: p.roles });
};
const member = persona('member');
const manager = persona('manager');
const [LAMP, NOTEBOOK, MOUSE] = DEMO_PRODUCTS;
const stockOf = async (id: string) =>
  (await db.select({ s: products.stock }).from(products).where(eq(products.id, id)))[0]?.s;

beforeAll(async () => {
  await migrate(adapters.database, path.resolve(import.meta.dirname, '../migrations'));
  await seed(adapters.database);
  await seed(adapters.database); // idempotent
});
afterAll(() => adapters.database.close());

describe('CreateOrder on Postgres', () => {
  it('places an order in 3 statements and emails after commit', async () => {
    const { result, queries } = await countQueries(() =>
      createOrder.execute(member, {
        items: [
          { productId: LAMP.id, quantity: 2 },
          { productId: NOTEBOOK.id, quantity: 1 },
        ],
      }),
    );
    expect(result).toMatchObject({ ok: true, value: { number: 'ORD-1001' } });
    expect(queries).toBe(3); // reserve stock (all lines) + insert order + insert lines
    expect(await stockOf(LAMP.id)).toBe(LAMP.stock - 2);
    expect(sent).toHaveLength(1);
  });

  it('rolls back everything when one line is short, and points at that row', async () => {
    const before = await stockOf(NOTEBOOK.id);
    const r = await createOrder.execute(member, {
      items: [
        { productId: NOTEBOOK.id, quantity: 1 },
        { productId: MOUSE.id, quantity: 99 },
      ],
    });
    if (r.ok) throw new Error('expected failure');
    expect(r.error.issues).toEqual([
      { field: 'items.1.quantity', code: 'order.insufficient_stock', params: { available: MOUSE.stock } },
    ]);
    expect(await stockOf(NOTEBOOK.id)).toBe(before); // first line was NOT reserved
    expect(sent).toHaveLength(1); // no email for the failed order
  });

  it('never oversells under concurrency (CHECK + conditional UPDATE)', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        createOrder.execute(member, { items: [{ productId: MOUSE.id, quantity: 3 }] }),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(Math.floor(MOUSE.stock / 3));
    expect(await stockOf(MOUSE.id)).toBe(MOUSE.stock % 3);
  });
});

describe('read models: one query per screen', () => {
  it('list is 1 query, scoped, and pages with a keyset cursor', async () => {
    const first = await countQueries(() => listOrders.execute(manager, { limit: 2 }));
    expect(first.queries).toBe(1);
    if (!first.result.ok) throw new Error('list failed');
    const page1 = first.result.value;
    expect(page1.items).toHaveLength(2);
    expect(page1.items[0]).toMatchObject({ customerName: member.name, itemCount: 1 });
    expect(page1.nextCursor).not.toBeNull();

    const second = await listOrders.execute(manager, { limit: 2, cursor: page1.nextCursor ?? undefined });
    if (!second.ok) throw new Error('page 2 failed');
    const seen = new Set([...page1.items, ...second.value.items].map((o) => o.id));
    expect(seen.size).toBe(page1.items.length + second.value.items.length); // no duplicates across pages

    const otherMember = createActor({
      userId: DEMO_PERSONAS[0]?.id ?? '',
      sessionId: 's',
      name: 'x',
      email: 'x@example.test',
      roles: ['member'],
    });
    const none = await listOrders.execute(otherMember, { limit: 10 });
    expect(none.ok && none.value.items).toEqual([]);
  });

  it('detail is 1 query including customer and product names', async () => {
    const page = await listOrders.execute(member, { limit: 50 });
    const id = page.ok ? page.value.items.at(-1)?.id : undefined;
    const { result, queries } = await countQueries(() => getOrder.execute(member, { id: id ?? '' }));
    expect(queries).toBe(1);
    expect(result).toMatchObject({
      ok: true,
      value: {
        number: 'ORD-1001',
        customer: { email: member.email },
        items: [{ productName: LAMP.name, quantity: 2 }, { productName: NOTEBOOK.name }],
      },
    });
  });

  it('a tampered cursor returns the first page instead of crashing', async () => {
    const r = await listOrders.execute(member, { limit: 1, cursor: 'not-a-cursor' });
    expect(r.ok).toBe(true);
  });
});

describe('CancelOrder on Postgres', () => {
  it('cancels in 3 statements, restores stock, bumps version', async () => {
    const created = await createOrder.execute(member, { items: [{ productId: LAMP.id, quantity: 1 }] });
    if (!created.ok) throw new Error('setup failed');
    const before = await stockOf(LAMP.id);
    const { result, queries } = await countQueries(() =>
      cancelOrder.execute(member, { orderId: created.value.id, reason: 'Ordered the wrong colour' }),
    );
    expect(result).toEqual({ ok: true, value: undefined });
    expect(queries).toBe(3); // load + versioned update + release stock
    expect(await stockOf(LAMP.id)).toBe((before ?? 0) + 1);
    const again = await cancelOrder.execute(manager, {
      orderId: created.value.id,
      reason: 'Ordered the wrong colour',
    });
    expect(again).toMatchObject({ ok: false, error: { code: 'order.already_cancelled' } });
  });

  it('optimistic lock: a stale save throws Conflict', async () => {
    const created = await createOrder.execute(member, { items: [{ productId: NOTEBOOK.id, quantity: 1 }] });
    if (!created.ok) throw new Error('setup failed');
    const a = await adapters.orders.findById(created.value.id);
    const b = await adapters.orders.findById(created.value.id);
    if (!a || !b) throw new Error('not found');
    a.cancel('first writer wins', new Date());
    await adapters.orders.saveStatus(a, member.userId);
    b.cancel('second writer loses', new Date());
    await expect(adapters.orders.saveStatus(b, member.userId)).rejects.toMatchObject({ kind: 'conflict' });
  });
});
