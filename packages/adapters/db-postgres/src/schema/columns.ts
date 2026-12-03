// Shared column helpers: every table gets the same timestamps and audit columns.
import { timestamp, uuid } from 'drizzle-orm/pg-core';

export const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
};

export const auditColumns = { createdBy: uuid('created_by'), updatedBy: uuid('updated_by') };
