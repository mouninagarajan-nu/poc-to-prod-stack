import { expect, test, type Page } from '@playwright/test';

// Seeded demo products (packages/adapters/db-postgres/src/seed.ts)
const NOTEBOOK = '0193a000-0000-7000-8000-0000000000a2';
const STANDING_MAT = '0193a000-0000-7000-8000-0000000000a4'; // only 3 in stock

async function signInAs(page: Page, name: string) {
  await page.goto('/orders');
  await expect(page).toHaveURL(/\/sign-in/);
  await page.getByRole('button', { name: new RegExp(name) }).click();
  await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible();
}

test('member places an order; stock errors show under the exact field', async ({ page }) => {
  await signInAs(page, 'Riley Member');
  await page.getByRole('link', { name: 'New order' }).click();

  // Client-side validation: nothing chosen
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('combobox', { name: 'Product 1' })).toHaveAccessibleDescription(
    'This field is required.',
  );

  // Server-side business rule: more than in stock → error under row 2's quantity
  await page.getByRole('combobox', { name: 'Product 1' }).selectOption(NOTEBOOK);
  await page.getByRole('button', { name: 'Add product' }).click();
  await page.getByRole('combobox', { name: 'Product 2' }).selectOption(STANDING_MAT);
  const qty2 = page.getByRole('spinbutton', { name: 'Quantity' }).nth(1);
  await qty2.fill('50');
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(qty2).toHaveAttribute('aria-invalid', 'true');
  await expect(qty2).toHaveAccessibleDescription(/Only \d+ left in stock\./);
  await expect(page.getByRole('spinbutton', { name: 'Quantity' }).first()).not.toHaveAttribute(
    'aria-invalid',
    'true',
  );

  // Fix it and submit
  await qty2.fill('1');
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: /^Order ORD-\d+$/ })).toBeVisible();

  // Cancel: reason too short → error under the textarea; then a valid reason
  const reason = page.getByLabel(/Reason for cancelling/);
  await reason.fill('nope');
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await expect(reason).toHaveAccessibleDescription(/at least 10 characters/i);
  await reason.fill('Ordered the wrong size by mistake');
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await expect(page.getByText('cancelled', { exact: true })).toBeVisible();
  await expect(page.getByText('Ordered the wrong size by mistake')).toBeVisible();
});

test('viewer can read but not create', async ({ page }) => {
  await signInAs(page, 'Casey Viewer');
  await expect(page.getByRole('link', { name: 'New order' })).toHaveCount(0);
  await page.goto('/orders/new');
  await expect(page.getByText("Your role can't place orders.")).toBeVisible();
});

test('API returns RFC 9457 problem+json when signed out', async ({ request }) => {
  const res = await request.get('/api/orders');
  expect(res.status()).toBe(401);
  expect(res.headers()['content-type']).toContain('application/problem+json');
  expect(await res.json()).toMatchObject({ code: 'auth.unauthenticated', status: 401 });
});
