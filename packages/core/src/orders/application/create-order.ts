import type { CreateOrderInput } from '@nulogic/contracts';
import type { Actor } from '../../shared/actor';
import { BusinessRuleViolation, Forbidden, type FieldIssue } from '../../shared/errors';
import type { Clock, IdGenerator, Mailer, UnitOfWork } from '../../shared/ports';
import { err, ok, type Result } from '../../shared/result';
import { Order } from '../domain/order';
import type { Inventory, OrderRepository, Shortage } from '../ports/order-ports';
import { canCreateOrder } from './order-policies';

export type CreateOrderDeps = {
  orders: OrderRepository;
  inventory: Inventory;
  uow: UnitOfWork;
  ids: IdGenerator;
  clock: Clock;
  mailer: Mailer;
};

/**
 * Command: place an order.
 * DB cost: 2 statements in one transaction (reserve stock for all lines, insert order + lines).
 * Stock problems come back as field errors under the exact row: items.{i}.quantity / items.{i}.productId.
 */
export class CreateOrder {
  constructor(private readonly deps: CreateOrderDeps) {}

  async execute(
    actor: Actor,
    input: CreateOrderInput,
  ): Promise<Result<{ id: string; number: string }, Forbidden | BusinessRuleViolation>> {
    if (!canCreateOrder(actor)) return err(new Forbidden());

    const duplicates = duplicateIssues(input.items);
    if (duplicates.length)
      return err(new BusinessRuleViolation('order.duplicate_product', {}, undefined, duplicates));

    const { orders, inventory, uow, ids, clock, mailer } = this.deps;
    return uow.run(async () => {
      const reserved = await inventory.reserve(input.items);
      if (!reserved.ok) return err(shortageError(input.items, reserved.error));

      const priceOf = new Map(reserved.value.map((r) => [r.productId, r]));
      const order = Order.create({
        id: ids.next(),
        customerId: actor.userId,
        currency: reserved.value[0]?.currency ?? 'USD',
        now: clock.now(),
        lines: input.items.map((item) => ({
          id: ids.next(),
          productId: item.productId,
          quantity: item.quantity,
          unitPriceMinor: priceOf.get(item.productId)?.unitPriceMinor ?? 0,
        })),
      });
      const { number } = await orders.insert(order, actor.userId);

      uow.afterCommit(() =>
        mailer.send({
          to: actor.email,
          template: 'order-confirmation',
          data: { number, totalMinor: order.totalMinor },
        }),
      );
      return ok({ id: order.id, number });
    });
  }
}

function duplicateIssues(items: CreateOrderInput['items']): FieldIssue[] {
  const seen = new Set<string>();
  return items.flatMap((item, i) => {
    if (seen.has(item.productId))
      return [{ field: `items.${i}.productId`, code: 'order.duplicate_product' as const }];
    seen.add(item.productId);
    return [];
  });
}

function shortageError(items: CreateOrderInput['items'], shortages: Shortage[]): BusinessRuleViolation {
  const issues: FieldIssue[] = shortages.map((s) => {
    const i = items.findIndex((item) => item.productId === s.productId);
    return s.available === null
      ? { field: `items.${i}.productId`, code: 'order.product_not_found' }
      : {
          field: `items.${i}.quantity`,
          code: 'order.insufficient_stock',
          params: { available: s.available },
        };
  });
  const first = issues[0];
  return new BusinessRuleViolation(
    first?.code ?? 'order.insufficient_stock',
    first?.params ?? {},
    undefined,
    issues,
  );
}
