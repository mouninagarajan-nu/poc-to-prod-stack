import type { ProductOptionDto } from '@nulogic/contracts';
import type { Actor } from '../../shared/actor';
import { Forbidden } from '../../shared/errors';
import { err, ok, type Result } from '../../shared/result';
import type { Inventory } from '../ports/order-ports';
import { canCreateOrder } from './order-policies';

/** Query: products for the "new order" picker. One DB query. */
export class ListProductOptions {
  constructor(private readonly inventory: Inventory) {}

  async execute(actor: Actor): Promise<Result<ProductOptionDto[], Forbidden>> {
    if (!canCreateOrder(actor)) return err(new Forbidden());
    return ok(await this.inventory.listProducts());
  }
}
