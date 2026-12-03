// Who may do what. Pure functions: unit-tested as a role × action × owner matrix.
import type { Actor } from '../../shared/actor';
import type { OrderScope } from '../ports/order-ports';

export function orderScopeFor(actor: Actor): OrderScope | null {
  if (actor.can('order:read:any')) return { kind: 'all' };
  if (actor.can('order:read:own')) return { kind: 'customer', customerId: actor.userId };
  return null;
}

export function canReadOrder(actor: Actor, order: { customerId: string }): boolean {
  return actor.can('order:read:any') || (actor.can('order:read:own') && order.customerId === actor.userId);
}

export function canCancelOrder(actor: Actor, order: { customerId: string }): boolean {
  return (
    actor.can('order:cancel:any') || (actor.can('order:cancel:own') && order.customerId === actor.userId)
  );
}

export const canCreateOrder = (actor: Actor) => actor.can('order:create');
