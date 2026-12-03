import type { ListOrdersInput, OrderDetailDto, OrderListItemDto, Page } from '@nulogic/contracts';
import type { Actor } from '../../shared/actor';
import { Forbidden, NotFound } from '../../shared/errors';
import { err, ok, type Result } from '../../shared/result';
import type { OrderReadModel } from '../ports/order-ports';
import { orderScopeFor } from './order-policies';

/** Query: one page of orders the actor may see. One DB query. */
export class ListOrders {
  constructor(private readonly readModel: OrderReadModel) {}

  async execute(actor: Actor, input: ListOrdersInput): Promise<Result<Page<OrderListItemDto>, Forbidden>> {
    const scope = orderScopeFor(actor);
    if (!scope) return err(new Forbidden());
    return ok(await this.readModel.list({ scope, cursor: input.cursor, limit: input.limit }));
  }
}

/** Query: one order with customer + lines. One DB query. Hidden orders look "not found". */
export class GetOrder {
  constructor(private readonly readModel: OrderReadModel) {}

  async execute(actor: Actor, input: { id: string }): Promise<Result<OrderDetailDto, Forbidden | NotFound>> {
    const scope = orderScopeFor(actor);
    if (!scope) return err(new Forbidden());
    const order = await this.readModel.getDetail({ id: input.id, scope });
    return order ? ok(order) : err(new NotFound('order'));
  }
}
