// Write side for the Order aggregate.
import { Conflict, Order, type OrderRepository } from '@nulogic/core';
import { and, eq, sql } from 'drizzle-orm';
import { orderItems, orders } from '../schema';
import type { DbContext } from '../unit-of-work';

export class DrizzleOrderRepository implements OrderRepository {
  constructor(private readonly ctx: DbContext) {}

  /** 1 query: the order and its lines. */
  async findById(id: string): Promise<Order | null> {
    const row = await this.ctx.exec().query.orders.findFirst({
      where: (o, { eq: equals }) => equals(o.id, id),
      with: { items: { orderBy: (i, { asc }) => [asc(i.position)] } },
    });
    if (!row) return null;
    return Order.restore({
      id: row.id,
      number: row.number,
      customerId: row.customerId,
      status: row.status,
      currency: row.currency,
      cancelReason: row.cancelReason,
      cancelledAt: row.cancelledAt,
      version: row.version,
      createdAt: row.createdAt,
      lines: row.items.map(({ id: lineId, productId, quantity, unitPriceMinor }) => ({
        id: lineId,
        productId,
        quantity,
        unitPriceMinor,
      })),
    });
  }

  /** 2 statements (order, then all lines in one batch). Call inside a UnitOfWork. */
  async insert(order: Order, actorId: string): Promise<{ number: string }> {
    const s = order.snapshot();
    const [row] = await this.ctx
      .exec()
      .insert(orders)
      .values({
        id: s.id,
        customerId: s.customerId,
        status: s.status,
        totalMinor: order.totalMinor,
        currency: s.currency,
        createdAt: s.createdAt,
        updatedAt: s.createdAt,
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning({ number: orders.number });
    if (!row) throw new Error('Order insert returned no row');
    await this.ctx
      .exec()
      .insert(orderItems)
      .values(s.lines.map((l, position) => ({ ...l, orderId: s.id, position })));
    order.markPersisted(s.version, row.number);
    return { number: row.number };
  }

  /** 1 statement. Optimistic lock: only succeeds if nobody saved since we loaded. */
  async saveStatus(order: Order, actorId: string): Promise<void> {
    const s = order.snapshot();
    const updated = await this.ctx
      .exec()
      .update(orders)
      .set({
        status: s.status,
        cancelReason: s.cancelReason,
        cancelledAt: s.cancelledAt,
        version: sql`${orders.version} + 1`,
        updatedAt: sql`now()`,
        updatedBy: actorId,
      })
      .where(and(eq(orders.id, s.id), eq(orders.version, s.version)))
      .returning({ version: orders.version });
    const first = updated[0];
    if (!first) throw new Conflict('order');
    order.markPersisted(first.version);
  }
}
