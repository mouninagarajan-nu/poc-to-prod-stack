'use server';
// Server Actions for orders: thin. Validation, auth, logging and error mapping live in defineAction.
import { CancelOrderInput, CreateOrderInput } from '@nulogic/contracts';
import { revalidatePath } from 'next/cache';
import { defineAction } from '@/server/action';

export const createOrderAction = defineAction(
  'orders.create',
  CreateOrderInput,
  async ({ actor, input, app }) => {
    const result = await app.createOrder.execute(actor, input);
    if (result.ok) revalidatePath('/orders');
    return result;
  },
);

export const cancelOrderAction = defineAction(
  'orders.cancel',
  CancelOrderInput,
  async ({ actor, input, app }) => {
    const result = await app.cancelOrder.execute(actor, input);
    if (result.ok) revalidatePath(`/orders/${input.orderId}`);
    return result;
  },
);
