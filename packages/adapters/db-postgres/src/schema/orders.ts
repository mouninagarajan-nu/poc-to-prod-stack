import { relations, sql } from 'drizzle-orm';
import {
  char,
  check,
  index,
  integer,
  pgSequence,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { auditColumns, timestamps } from './columns';
import { users } from './users';

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    priceMinor: integer('price_minor').notNull(),
    currency: char('currency', { length: 3 }).notNull().default('USD'),
    stock: integer('stock').notNull().default(0),
    ...timestamps,
  },
  (t) => [
    check('products_price_minor_ck', sql`${t.priceMinor} >= 0`),
    check('products_stock_ck', sql`${t.stock} >= 0`), // the database is the last line of defence against overselling
  ],
);

/** Human-friendly order numbers (ORD-1001) without a read-then-write race. */
export const orderNumberSeq = pgSequence('order_number_seq', { startWith: 1001 });

export const ORDER_STATUSES = ['pending', 'paid', 'shipped', 'cancelled'] as const;

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey(),
    number: text('number')
      .notNull()
      .default(sql`('ORD-' || nextval('order_number_seq'))`),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    status: text('status', { enum: ORDER_STATUSES }).notNull(),
    totalMinor: integer('total_minor').notNull(),
    currency: char('currency', { length: 3 }).notNull(),
    cancelReason: text('cancel_reason'),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    version: integer('version').notNull().default(1),
    ...timestamps,
    ...auditColumns,
  },
  (t) => [
    uniqueIndex('orders_number_uq').on(t.number),
    // Serves both "my orders" and keyset pagination: WHERE customer_id = ? ORDER BY created_at DESC, id DESC
    index('orders_customer_created_idx').on(t.customerId, t.createdAt.desc(), t.id.desc()),
    // Serves "all orders" for managers
    index('orders_created_idx').on(t.createdAt.desc(), t.id.desc()),
    check('orders_status_ck', sql`${t.status} in ('pending','paid','shipped','cancelled')`),
    check('orders_total_ck', sql`${t.totalMinor} >= 0`),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    position: integer('position').notNull(),
    quantity: integer('quantity').notNull(),
    unitPriceMinor: integer('unit_price_minor').notNull(),
  },
  (t) => [
    index('order_items_order_idx').on(t.orderId),
    index('order_items_product_idx').on(t.productId), // every FK gets an index
    check('order_items_qty_ck', sql`${t.quantity} > 0`),
  ],
);

export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(users, { fields: [orders.customerId], references: [users.id] }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
}));
