import { describe, expect, it } from 'vitest';
import {
  CancelOrder,
  canCancelOrder,
  CreateOrder,
  GetOrder,
  ListOrders,
  orderScopeFor,
  type DomainError,
} from '../src';
import {
  actorAs,
  FakeClock,
  FakeUnitOfWork,
  InMemoryDb,
  MISSING,
  PRODUCT_A,
  PRODUCT_B,
  RecordingMailer,
  SequentialIds,
} from './fakes';

function setup() {
  const db = new InMemoryDb();
  const mailer = new RecordingMailer();
  const deps = {
    orders: db,
    inventory: db,
    uow: new FakeUnitOfWork(db),
    ids: new SequentialIds(),
    clock: new FakeClock(),
    mailer,
  };
  return {
    db,
    mailer,
    create: new CreateOrder(deps),
    cancel: new CancelOrder(deps),
    list: new ListOrders(db),
    get: new GetOrder(db),
  };
}

const fieldsOf = (e: DomainError) => Object.fromEntries(e.issues.map((i) => [i.field, i.code]));

describe('CreateOrder', () => {
  it('reserves stock, assigns a number and emails only after commit', async () => {
    const { db, mailer, create } = setup();
    const r = await create.execute(actorAs('member'), { items: [{ productId: PRODUCT_A, quantity: 2 }] });
    expect(r).toMatchObject({ ok: true, value: { number: 'ORD-1001' } });
    expect(db.products.get(PRODUCT_A)?.stock).toBe(3);
    expect(mailer.sent).toEqual([
      {
        to: 'member@example.test',
        template: 'order-confirmation',
        data: { number: 'ORD-1001', totalMinor: 3000 },
      },
    ]);
    expect(db.queries).toBe(2); // reserve + insert
  });

  it('puts stock errors under the exact row and changes nothing', async () => {
    const { db, mailer, create } = setup();
    const r = await create.execute(actorAs('member'), {
      items: [
        { productId: PRODUCT_A, quantity: 1 },
        { productId: PRODUCT_B, quantity: 3 },
        { productId: MISSING, quantity: 1 },
      ],
    });
    if (r.ok) throw new Error('expected failure');
    expect(fieldsOf(r.error)).toEqual({
      'items.1.quantity': 'order.insufficient_stock',
      'items.2.productId': 'order.product_not_found',
    });
    expect(r.error.issues[0]?.params).toEqual({ available: 1 });
    expect(db.products.get(PRODUCT_A)?.stock).toBe(5);
    expect(db.orders.size).toBe(0);
    expect(mailer.sent).toHaveLength(0);
  });

  it('flags duplicate products on the repeated row without touching the DB', async () => {
    const { db, create } = setup();
    const r = await create.execute(actorAs('member'), {
      items: [
        { productId: PRODUCT_A, quantity: 1 },
        { productId: PRODUCT_A, quantity: 1 },
      ],
    });
    if (r.ok) throw new Error('expected failure');
    expect(fieldsOf(r.error)).toEqual({ 'items.1.productId': 'order.duplicate_product' });
    expect(db.queries).toBe(0);
  });

  it('forbids viewers', async () => {
    const { create } = setup();
    const r = await create.execute(actorAs('viewer'), { items: [{ productId: PRODUCT_A, quantity: 1 }] });
    expect(r).toMatchObject({ ok: false, error: { kind: 'forbidden' } });
  });
});

describe('CancelOrder', () => {
  async function placed() {
    const s = setup();
    const r = await s.create.execute(actorAs('member', 'alice'), {
      items: [{ productId: PRODUCT_A, quantity: 2 }],
    });
    if (!r.ok) throw new Error('setup failed');
    return { ...s, orderId: r.value.id };
  }
  const reason = 'Customer changed their mind';

  it('owner cancels and stock returns (3 statements)', async () => {
    const { db, cancel, orderId } = await placed();
    db.queries = 0;
    expect(await cancel.execute(actorAs('member', 'alice'), { orderId, reason })).toEqual({
      ok: true,
      value: undefined,
    });
    expect(db.products.get(PRODUCT_A)?.stock).toBe(5);
    expect(db.orders.get(orderId)).toMatchObject({ status: 'cancelled', cancelReason: reason, version: 2 });
    expect(db.queries).toBe(3);
  });

  it("another member gets NotFound (can't learn the order exists)", async () => {
    const { cancel, orderId } = await placed();
    expect(await cancel.execute(actorAs('member', 'bob'), { orderId, reason })).toMatchObject({
      ok: false,
      error: { kind: 'not_found' },
    });
  });

  it('a viewer who can see it gets Forbidden', async () => {
    const { cancel, orderId } = await placed();
    expect(await cancel.execute(actorAs('viewer'), { orderId, reason })).toMatchObject({
      ok: false,
      error: { kind: 'forbidden' },
    });
  });

  it('cannot cancel twice', async () => {
    const { cancel, orderId } = await placed();
    await cancel.execute(actorAs('manager'), { orderId, reason });
    expect(await cancel.execute(actorAs('manager'), { orderId, reason })).toMatchObject({
      ok: false,
      error: { code: 'order.already_cancelled' },
    });
  });
});

describe('queries are scoped', () => {
  it('members see only their orders; managers see all', async () => {
    const { create, list, get } = setup();
    const a = await create.execute(actorAs('member', 'alice'), {
      items: [{ productId: PRODUCT_A, quantity: 1 }],
    });
    await create.execute(actorAs('member', 'bob'), { items: [{ productId: PRODUCT_A, quantity: 1 }] });
    if (!a.ok) throw new Error('setup failed');

    const mine = await list.execute(actorAs('member', 'alice'), { limit: 20 });
    expect(mine.ok && mine.value.items.length).toBe(1);
    const all = await list.execute(actorAs('manager'), { limit: 20 });
    expect(all.ok && all.value.items.length).toBe(2);
    expect(await get.execute(actorAs('member', 'bob'), { id: a.value.id })).toMatchObject({
      ok: false,
      error: { kind: 'not_found' },
    });
  });
});

describe('policies (role × owner matrix)', () => {
  const own = { customerId: 'user-member' };
  const other = { customerId: 'someone-else' };
  it.each([
    ['admin', own, true],
    ['admin', other, true],
    ['manager', own, true],
    ['manager', other, true],
    ['member', own, true],
    ['member', other, false],
    ['viewer', own, false],
    ['viewer', other, false],
  ] as const)('%s cancel %o → %s', (role, order, expected) => {
    expect(canCancelOrder(actorAs(role), order)).toBe(expected);
  });
  it('scope', () => {
    expect(orderScopeFor(actorAs('viewer'))).toEqual({ kind: 'all' });
    expect(orderScopeFor(actorAs('member'))).toEqual({ kind: 'customer', customerId: 'user-member' });
  });
});
