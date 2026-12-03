// Minimal in-memory fakes for unit tests. Real adapters are tested against PGlite in @nulogic/db-postgres.
import type { OrderDetailDto, OrderListItemDto, Page } from '@nulogic/contracts';
import {
  Conflict,
  createActor,
  err,
  isErrResult,
  ok,
  Order,
  type Clock,
  type IdGenerator,
  type Inventory,
  type Mailer,
  type OrderReadModel,
  type OrderRepository,
  type OrderScope,
  type ReservedLine,
  type Result,
  type Shortage,
  type StockLine,
  type UnitOfWork,
} from '../src';
import type { Role } from '@nulogic/contracts';

export const PRODUCT_A = '00000000-0000-7000-8000-00000000000a';
export const PRODUCT_B = '00000000-0000-7000-8000-00000000000b';
export const MISSING = '00000000-0000-7000-8000-0000000000ff';

export const actorAs = (role: Role, userId = `user-${role}`) =>
  createActor({
    userId,
    sessionId: 's1',
    name: `Test ${role}`,
    email: `${role}@example.test`,
    roles: [role],
  });

export class FakeClock implements Clock {
  constructor(public current = new Date('2026-01-15T10:00:00Z')) {}
  now() {
    return this.current;
  }
}

export class SequentialIds implements IdGenerator {
  private n = 0;
  next() {
    return `00000000-0000-7000-8000-${String(++this.n).padStart(12, '0')}`;
  }
}

export class RecordingMailer implements Mailer {
  sent: Parameters<Mailer['send']>[0][] = [];
  async send(message: Parameters<Mailer['send']>[0]) {
    this.sent.push(message);
  }
}

type Products = Map<string, { name: string; stock: number; priceMinor: number }>;

/** Snapshots state so a returned err(...) or a throw rolls everything back, like a real transaction. */
export class FakeUnitOfWork implements UnitOfWork {
  private pending: (() => Promise<void>)[] = [];
  constructor(private readonly db: InMemoryDb) {}
  async run<T>(fn: () => Promise<T>): Promise<T> {
    const backup = this.db.snapshot();
    this.pending = [];
    try {
      const result = await fn();
      if (isErrResult(result)) {
        this.db.restore(backup);
        return result;
      }
      for (const cb of this.pending) await cb(); // eslint-disable-line no-await-in-loop -- test fake, sequential on purpose
      return result;
    } catch (e) {
      this.db.restore(backup);
      throw e;
    } finally {
      this.pending = [];
    }
  }
  afterCommit(cb: () => Promise<void>) {
    this.pending.push(cb);
  }
}

export class InMemoryDb implements OrderRepository, Inventory, OrderReadModel {
  orders = new Map<string, ReturnType<Order['snapshot']>>();
  products: Products = new Map([
    [PRODUCT_A, { name: 'Widget', stock: 5, priceMinor: 1500 }],
    [PRODUCT_B, { name: 'Gadget', stock: 1, priceMinor: 4200 }],
  ]);
  private seq = 1000;
  queries = 0;

  snapshot() {
    return {
      orders: new Map(this.orders),
      products: new Map([...this.products].map(([k, v]) => [k, { ...v }])),
      seq: this.seq,
    };
  }
  restore(s: ReturnType<InMemoryDb['snapshot']>) {
    this.orders = s.orders;
    this.products = s.products;
    this.seq = s.seq;
  }

  async findById(id: string) {
    this.queries++;
    const s = this.orders.get(id);
    return s ? Order.restore(s) : null;
  }
  async insert(order: Order) {
    this.queries++;
    const number = `ORD-${++this.seq}`;
    order.markPersisted(order.version, number);
    this.orders.set(order.id, order.snapshot());
    return { number };
  }
  async saveStatus(order: Order) {
    this.queries++;
    const stored = this.orders.get(order.id);
    if (!stored || stored.version !== order.version) throw new Conflict('order');
    order.markPersisted(order.version + 1);
    this.orders.set(order.id, order.snapshot());
  }

  async reserve(lines: readonly StockLine[]): Promise<Result<ReservedLine[], Shortage[]>> {
    this.queries++;
    const shortages = lines.flatMap((l): Shortage[] => {
      const p = this.products.get(l.productId);
      if (!p) return [{ productId: l.productId, available: null }];
      return p.stock < l.quantity ? [{ productId: l.productId, available: p.stock }] : [];
    });
    if (shortages.length) return err(shortages);
    return ok(
      lines.map((l) => {
        const p = this.products.get(l.productId)!; // checked above
        p.stock -= l.quantity;
        return { productId: l.productId, unitPriceMinor: p.priceMinor, currency: 'USD' };
      }),
    );
  }
  async release(lines: readonly StockLine[]) {
    this.queries++;
    for (const l of lines) {
      const p = this.products.get(l.productId);
      if (p) p.stock += l.quantity;
    }
  }
  async listProducts() {
    this.queries++;
    return [...this.products].map(([id, p]) => ({
      id,
      name: p.name,
      priceMinor: p.priceMinor,
      currency: 'USD',
      stock: p.stock,
    }));
  }

  private visible(scope: OrderScope) {
    return [...this.orders.values()].filter((o) => scope.kind === 'all' || o.customerId === scope.customerId);
  }
  async list({
    scope,
    limit,
  }: {
    scope: OrderScope;
    cursor?: string | undefined;
    limit: number;
  }): Promise<Page<OrderListItemDto>> {
    this.queries++;
    const items = this.visible(scope)
      .slice(0, limit)
      .map((o) => ({
        id: o.id,
        number: o.number ?? '',
        status: o.status,
        currency: o.currency,
        itemCount: o.lines.length,
        totalMinor: o.lines.reduce((s, l) => s + l.quantity * l.unitPriceMinor, 0),
        customerName: o.customerId,
        createdAt: o.createdAt.toISOString(),
      }));
    return { items, nextCursor: null };
  }
  async getDetail({ id, scope }: { id: string; scope: OrderScope }): Promise<OrderDetailDto | null> {
    this.queries++;
    const o = this.visible(scope).find((x) => x.id === id);
    if (!o) return null;
    return {
      id: o.id,
      number: o.number ?? '',
      status: o.status,
      currency: o.currency,
      createdAt: o.createdAt.toISOString(),
      totalMinor: o.lines.reduce((s, l) => s + l.quantity * l.unitPriceMinor, 0),
      cancelReason: o.cancelReason,
      customer: { id: o.customerId, name: o.customerId, email: `${o.customerId}@example.test` },
      items: o.lines.map((l) => ({
        productName: this.products.get(l.productId)?.name ?? '?',
        quantity: l.quantity,
        unitPriceMinor: l.unitPriceMinor,
      })),
    };
  }
}
