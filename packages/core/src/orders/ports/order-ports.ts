// What the orders feature needs from the outside world. Adapters implement these.
import type { OrderDetailDto, OrderListItemDto, Page, ProductOptionDto } from '@nulogic/contracts';
import type { Result } from '../../shared/result';
import type { Order } from '../domain/order';

/** Write side: load and save the aggregate. */
export interface OrderRepository {
  findById(id: string): Promise<Order | null>;
  /** Inserts order + lines. Returns the human-friendly number assigned by the database. */
  insert(order: Order, actorId: string): Promise<{ number: string }>;
  /** Persists a status change. Throws Conflict when someone else saved first (optimistic lock). */
  saveStatus(order: Order, actorId: string): Promise<void>;
}

/** Which orders an actor may see. Built by policies, applied by the read model as a WHERE clause. */
export type OrderScope = { kind: 'all' } | { kind: 'customer'; customerId: string };

/** Read side: screen-shaped DTOs, ONE query each. */
export interface OrderReadModel {
  list(params: {
    scope: OrderScope;
    cursor?: string | undefined;
    limit: number;
  }): Promise<Page<OrderListItemDto>>;
  getDetail(params: { id: string; scope: OrderScope }): Promise<OrderDetailDto | null>;
}

export type StockLine = { productId: string; quantity: number };
export type ReservedLine = { productId: string; unitPriceMinor: number; currency: string };
/** available = null means the product doesn't exist. */
export type Shortage = { productId: string; available: number | null };

export interface Inventory {
  /** Atomically reserves stock for ALL lines in one statement, or reports the shortages. */
  reserve(lines: readonly StockLine[]): Promise<Result<ReservedLine[], Shortage[]>>;
  release(lines: readonly StockLine[]): Promise<void>;
  listProducts(): Promise<ProductOptionDto[]>;
}
