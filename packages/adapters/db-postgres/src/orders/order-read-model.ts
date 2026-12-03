// Read side: one query per screen, shaped exactly like the DTO the UI renders.
import type { OrderDetailDto, OrderListItemDto, Page } from '@nulogic/contracts';
import type { OrderReadModel, OrderScope } from '@nulogic/core';
import { and, desc, eq, sql, type SQL } from 'drizzle-orm';
import { orderItems, orders, users } from '../schema';
import type { DbContext } from '../unit-of-work';
import { decodeCursor, encodeCursor } from '../pagination';

const scopeFilter = (scope: OrderScope): SQL | undefined =>
  scope.kind === 'customer' ? eq(orders.customerId, scope.customerId) : undefined;

export class DrizzleOrderReadModel implements OrderReadModel {
  constructor(private readonly ctx: DbContext) {}

  /** 1 query. Keyset pagination: page 500 is as fast as page 1 (no OFFSET). */
  async list(params: {
    scope: OrderScope;
    cursor?: string | undefined;
    limit: number;
  }): Promise<Page<OrderListItemDto>> {
    const cursor = params.cursor ? decodeCursor(params.cursor) : null;
    const rows = await this.ctx
      .exec()
      .select({
        id: orders.id,
        number: orders.number,
        status: orders.status,
        totalMinor: orders.totalMinor,
        currency: orders.currency,
        createdAt: orders.createdAt,
        customerName: users.name,
        itemCount: sql<number>`(select count(*)::int from ${orderItems} where ${orderItems.orderId} = ${orders.id})`,
      })
      .from(orders)
      .innerJoin(users, eq(users.id, orders.customerId))
      .where(
        and(
          scopeFilter(params.scope),
          cursor
            ? sql`(${orders.createdAt}, ${orders.id}) < (${cursor.createdAt}::timestamptz, ${cursor.id}::uuid)`
            : undefined,
        ),
      )
      .orderBy(desc(orders.createdAt), desc(orders.id))
      .limit(params.limit + 1); // one extra row tells us whether there is a next page

    const hasMore = rows.length > params.limit;
    const page = hasMore ? rows.slice(0, params.limit) : rows;
    const last = page.at(-1);
    return {
      items: page.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
      nextCursor:
        hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null,
    };
  }

  /** 1 query: order + customer + lines + product names (Drizzle builds a single SQL with JSON aggregation). */
  async getDetail(params: { id: string; scope: OrderScope }): Promise<OrderDetailDto | null> {
    const row = await this.ctx.exec().query.orders.findFirst({
      where: and(eq(orders.id, params.id), scopeFilter(params.scope)),
      columns: {
        id: true,
        number: true,
        status: true,
        totalMinor: true,
        currency: true,
        createdAt: true,
        cancelReason: true,
      },
      with: {
        customer: { columns: { id: true, name: true, email: true } },
        items: {
          columns: { quantity: true, unitPriceMinor: true },
          orderBy: (i, { asc }) => [asc(i.position)],
          with: { product: { columns: { name: true } } },
        },
      },
    });
    if (!row) return null;
    return {
      ...row,
      createdAt: row.createdAt.toISOString(),
      items: row.items.map((i) => ({
        productName: i.product.name,
        quantity: i.quantity,
        unitPriceMinor: i.unitPriceMinor,
      })),
    };
  }
}
