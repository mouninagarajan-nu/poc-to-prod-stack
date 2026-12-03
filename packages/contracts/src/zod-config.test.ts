import { describe, expect, test } from 'vitest';
import { CancelOrderInput, CreateOrderInput } from './index';

describe('Zod speaks our error catalog', () => {
  test('too-short reason uses the catalog message', () => {
    const r = CancelOrderInput.safeParse({
      orderId: '01938b7e-0000-7000-8000-000000000001',
      reason: 'short',
    });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('Must be at least 10 characters.');
  });

  test('missing field → "This field is required."', () => {
    const r = CancelOrderInput.safeParse({ orderId: '01938b7e-0000-7000-8000-000000000001' });
    expect(r.error?.issues[0]?.message).toBe('This field is required.');
  });

  test('nested array paths are kept for field mapping', () => {
    const r = CreateOrderInput.safeParse({
      items: [{ productId: '01938b7e-0000-7000-8000-000000000001', quantity: 0 }],
    });
    expect(r.error?.issues[0]?.path).toEqual(['items', 0, 'quantity']);
    expect(r.error?.issues[0]?.message).toBe('Must be at least 1.');
  });
});
