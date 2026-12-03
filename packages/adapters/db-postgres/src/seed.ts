// Synthetic demo data. Idempotent: running it twice changes nothing.
import { DEMO_PERSONAS } from '@nulogic/contracts';
import type { Database } from './client';
import { products, users } from './schema';

export const DEMO_PRODUCTS = [
  { id: '0193a000-0000-7000-8000-0000000000a1', name: 'Aurora Desk Lamp', priceMinor: 4_900, stock: 25 },
  { id: '0193a000-0000-7000-8000-0000000000a2', name: 'Boreal Notebook (A5)', priceMinor: 1_200, stock: 120 },
  { id: '0193a000-0000-7000-8000-0000000000a3', name: 'Cirrus Wireless Mouse', priceMinor: 2_999, stock: 8 },
  { id: '0193a000-0000-7000-8000-0000000000a4', name: 'Delta Standing Mat', priceMinor: 6_500, stock: 3 },
  { id: '0193a000-0000-7000-8000-0000000000a5', name: 'Ember Ceramic Mug', priceMinor: 1_800, stock: 0 },
] as const;

export async function seed({ db }: Database): Promise<void> {
  // Batch inserts: 1 statement per table, never one per row.
  await db
    .insert(users)
    .values(DEMO_PERSONAS.map(({ id, name, email, roles }) => ({ id, name, email, roles })))
    .onConflictDoNothing();
  await db
    .insert(products)
    .values(DEMO_PRODUCTS.map((p) => ({ ...p, currency: 'USD' })))
    .onConflictDoNothing();
}
