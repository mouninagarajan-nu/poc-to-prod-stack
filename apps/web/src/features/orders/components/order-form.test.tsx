// Contract test: a server error keyed "items.1.quantity" lands under row 2's quantity, nowhere else.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { OrderForm } from './order-form';

const createOrderAction = vi.hoisted(() => vi.fn());
vi.mock('../actions', () => ({ createOrderAction }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/orders/new',
}));

const products = [
  { id: '0193a000-0000-7000-8000-0000000000a1', name: 'Lamp', priceMinor: 4900, currency: 'USD', stock: 25 },
  { id: '0193a000-0000-7000-8000-0000000000a4', name: 'Mat', priceMinor: 6500, currency: 'USD', stock: 3 },
];

beforeEach(() => createOrderAction.mockReset());

test('shows a required error under the empty product picker without calling the server', async () => {
  render(<OrderForm products={products} />);
  await userEvent.click(screen.getByRole('button', { name: 'Place order' }));
  expect(await screen.findByRole('combobox', { name: 'Product 1' })).toHaveAccessibleDescription(
    'This field is required.',
  );
  expect(createOrderAction).not.toHaveBeenCalled();
});

test('maps server field errors to the exact row and focuses it', async () => {
  createOrderAction.mockResolvedValue({
    ok: false,
    error: {
      kind: 'business_rule',
      code: 'order.insufficient_stock',
      message: 'Only 3 left in stock.',
      fieldErrors: {
        'items.1.quantity': [{ code: 'order.insufficient_stock', message: 'Only 3 left in stock.' }],
      },
      requestId: 'req-1',
    },
  });
  render(<OrderForm products={products} />);
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Product 1' }), products[0]!.id);
  await userEvent.click(screen.getByRole('button', { name: 'Add product' }));
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Product 2' }), products[1]!.id);
  const quantities = screen.getAllByRole('spinbutton', { name: 'Quantity' });
  await userEvent.clear(quantities[1]!);
  await userEvent.type(quantities[1]!, '9');
  await userEvent.click(screen.getByRole('button', { name: 'Place order' }));

  expect(await screen.findByText('Only 3 left in stock.')).toBeInTheDocument();
  expect(quantities[1]).toHaveAttribute('aria-invalid', 'true');
  expect(quantities[1]).toHaveFocus();
  expect(quantities[0]).not.toHaveAttribute('aria-invalid');
  expect(createOrderAction).toHaveBeenCalledWith({
    items: [
      { productId: products[0]!.id, quantity: 1 },
      { productId: products[1]!.id, quantity: 9 },
    ],
  });
});
