// Order aggregate: owns its lines and its rules. Persistence details never leak in here.
import type { OrderStatus } from '@nulogic/contracts';
import { BusinessRuleViolation } from '../../shared/errors';
import { err, ok, type Result } from '../../shared/result';

export type OrderLine = { id: string; productId: string; quantity: number; unitPriceMinor: number };

export type OrderSnapshot = {
  id: string;
  number: string | null; // assigned by the database on insert (ORD-1042)
  customerId: string;
  status: OrderStatus;
  currency: string;
  lines: readonly OrderLine[];
  cancelReason: string | null;
  cancelledAt: Date | null;
  version: number;
  createdAt: Date;
};

export class Order {
  private constructor(private state: OrderSnapshot) {}

  static create(input: {
    id: string;
    customerId: string;
    currency: string;
    lines: OrderLine[];
    now: Date;
  }): Order {
    return new Order({
      id: input.id,
      number: null,
      customerId: input.customerId,
      status: 'pending',
      currency: input.currency,
      lines: input.lines,
      cancelReason: null,
      cancelledAt: null,
      version: 1,
      createdAt: input.now,
    });
  }

  static restore(snapshot: OrderSnapshot): Order {
    return new Order({ ...snapshot, lines: snapshot.lines.map((l) => ({ ...l })) });
  }

  get id() {
    return this.state.id;
  }
  get customerId() {
    return this.state.customerId;
  }
  get status() {
    return this.state.status;
  }
  get version() {
    return this.state.version;
  }
  get lines() {
    return this.state.lines;
  }
  get totalMinor() {
    return this.state.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceMinor, 0);
  }

  /** Business rule: shipped or already-cancelled orders can't be cancelled. */
  cancel(reason: string, now: Date): Result<void, BusinessRuleViolation> {
    if (this.state.status === 'shipped') return err(new BusinessRuleViolation('order.already_shipped'));
    if (this.state.status === 'cancelled') return err(new BusinessRuleViolation('order.already_cancelled'));
    this.state = { ...this.state, status: 'cancelled', cancelReason: reason, cancelledAt: now };
    return ok(undefined);
  }

  /** Called by the repository after a successful optimistic-lock update. */
  markPersisted(version: number, number?: string) {
    this.state = { ...this.state, version, number: number ?? this.state.number };
  }

  snapshot(): Readonly<OrderSnapshot> {
    return this.state;
  }
}
