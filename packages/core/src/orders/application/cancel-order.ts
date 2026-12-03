import type { CancelOrderInput } from '@nulogic/contracts';
import type { Actor } from '../../shared/actor';
import { Forbidden, NotFound, type BusinessRuleViolation, type Conflict } from '../../shared/errors';
import type { Clock, UnitOfWork } from '../../shared/ports';
import { err, ok, type Result } from '../../shared/result';
import type { Inventory, OrderRepository } from '../ports/order-ports';
import { canCancelOrder, canReadOrder } from './order-policies';

export type CancelOrderDeps = {
  orders: OrderRepository;
  inventory: Inventory;
  uow: UnitOfWork;
  clock: Clock;
};

/**
 * Command: cancel an order and put its stock back.
 * DB cost: 3 statements in one transaction (load, versioned update, release stock).
 * Orders the actor can't see return NotFound (never reveal that they exist); visible-but-not-allowed returns Forbidden.
 */
export class CancelOrder {
  constructor(private readonly deps: CancelOrderDeps) {}

  async execute(
    actor: Actor,
    input: CancelOrderInput,
  ): Promise<Result<void, NotFound | Forbidden | BusinessRuleViolation | Conflict>> {
    const { orders, inventory, uow, clock } = this.deps;
    return uow.run(async () => {
      const order = await orders.findById(input.orderId);
      if (!order || !canReadOrder(actor, order)) return err(new NotFound('order'));
      if (!canCancelOrder(actor, order)) return err(new Forbidden()); // visible, but not theirs to cancel

      const cancelled = order.cancel(input.reason, clock.now());
      if (!cancelled.ok) return cancelled;

      await orders.saveStatus(order, actor.userId); // throws Conflict if someone changed it first
      await inventory.release(order.lines.map((l) => ({ productId: l.productId, quantity: l.quantity })));
      return ok(undefined);
    });
  }
}
