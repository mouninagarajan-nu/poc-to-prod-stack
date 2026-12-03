// Order contracts: input schemas (shared by forms + server) and output DTOs.
import { z } from 'zod';

export const OrderStatus = z.enum(['pending', 'paid', 'shipped', 'cancelled']);
export type OrderStatus = z.infer<typeof OrderStatus>;

export const CreateOrderInput = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1).pipe(z.uuid()), // empty picker → "required", garbage → "format"
        quantity: z.coerce.number<number>().int().min(1).max(99),
      }),
    )
    .min(1)
    .max(20),
});
export type CreateOrderInput = z.infer<typeof CreateOrderInput>;

export const CancelOrderInput = z.object({
  orderId: z.uuid(),
  reason: z.string().trim().min(10).max(500),
});
export type CancelOrderInput = z.infer<typeof CancelOrderInput>;

export const ListOrdersInput = z.object({
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number<number>().int().min(1).max(50).default(20),
});
export type ListOrdersInput = z.infer<typeof ListOrdersInput>;

export type OrderListItemDto = {
  id: string;
  number: string;
  status: OrderStatus;
  totalMinor: number;
  currency: string;
  createdAt: string;
  customerName: string;
  itemCount: number;
};

export type OrderDetailDto = {
  id: string;
  number: string;
  status: OrderStatus;
  totalMinor: number;
  currency: string;
  createdAt: string;
  cancelReason: string | null;
  customer: { id: string; name: string; email: string };
  items: { productName: string; quantity: number; unitPriceMinor: number }[];
};

export type ProductOptionDto = {
  id: string;
  name: string;
  priceMinor: number;
  currency: string;
  stock: number;
};

export type Page<T> = { items: T[]; nextCursor: string | null };
