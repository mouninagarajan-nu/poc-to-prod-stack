// Stock reservation as set-based SQL: one statement for any number of lines.
import type { ProductOptionDto } from '@nulogic/contracts';
import {
  err,
  ok,
  type Inventory,
  type ReservedLine,
  type Result,
  type Shortage,
  type StockLine,
} from '@nulogic/core';
import { asc, inArray, sql } from 'drizzle-orm';
import { products } from '../schema';

import type { DbContext } from '../unit-of-work';

const valuesList = (lines: readonly StockLine[]) =>
  sql.join(
    lines.map((l) => sql`(${l.productId}::uuid, ${l.quantity}::int)`),
    sql`, `,
  );

export class DrizzleInventory implements Inventory {
  constructor(private readonly ctx: DbContext) {}

  /**
   * Happy path: 1 statement. All-or-nothing: the CTE checks every line first, and the UPDATE re-checks
   * stock per row, so two buyers racing for the last unit can't both win (CHECK stock >= 0 backs it up).
   * Failure path: +1 query to report how many are left per product.
   */
  async reserve(lines: readonly StockLine[]): Promise<Result<ReservedLine[], Shortage[]>> {
    const result = await this.ctx.exec().execute(sql`
      with req(id, qty) as (values ${valuesList(lines)}),
           enough as (
             select count(*) = ${lines.length} as ok
             from req join ${products} p on p.id = req.id and p.stock >= req.qty
           )
      update ${products} p
         set stock = p.stock - req.qty, updated_at = now()
        from req, enough
       where p.id = req.id and enough.ok and p.stock >= req.qty
      returning p.id, p.price_minor, p.currency`);
    // pg and PGlite both return { rows }; the generic driver type doesn't know the row shape.
    const reserved = (result as { rows: { id: string; price_minor: number; currency: string }[] }).rows;
    if (reserved.length === lines.length) {
      return ok(
        reserved.map((r) => ({ productId: r.id, unitPriceMinor: r.price_minor, currency: r.currency })),
      );
    }
    // A concurrent buyer may have taken stock between the check and the update. The caller's
    // UnitOfWork rolls back any partial update when it returns this error.
    return err(await this.shortages(lines));
  }

  /** 1 statement. */
  async release(lines: readonly StockLine[]): Promise<void> {
    await this.ctx.exec().execute(sql`
      with req(id, qty) as (values ${valuesList(lines)})
      update ${products} p set stock = p.stock + req.qty, updated_at = now()
        from req where p.id = req.id`);
  }

  /** 1 query. */
  async listProducts(): Promise<ProductOptionDto[]> {
    return this.ctx
      .exec()
      .select({
        id: products.id,
        name: products.name,
        priceMinor: products.priceMinor,
        currency: products.currency,
        stock: products.stock,
      })
      .from(products)
      .orderBy(asc(products.name));
  }

  private async shortages(lines: readonly StockLine[]): Promise<Shortage[]> {
    const ids = lines.map((l) => l.productId);
    const found = await this.ctx
      .exec()
      .select({ id: products.id, stock: products.stock })
      .from(products)
      .where(inArray(products.id, ids));
    const stockOf = new Map(found.map((p) => [p.id, p.stock]));
    return lines.flatMap((l): Shortage[] => {
      const available = stockOf.get(l.productId);
      if (available === undefined) return [{ productId: l.productId, available: null }];
      return available < l.quantity ? [{ productId: l.productId, available }] : [];
    });
  }
}
