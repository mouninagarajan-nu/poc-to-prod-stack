import { expect, test } from '@playwright/test';

test('home page explains the project and leads to the demo', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Client demos that are ready for production.',
  );
  const sections = ['The problem', 'How it solves it', 'What it is', "What's built in", 'Future plan'];
  await Promise.all(sections.map((name) => expect(page.getByText(name, { exact: true })).toBeVisible()));
  await page.getByRole('link', { name: 'Try the demo app' }).first().click();
  await expect(page).toHaveURL(/\/sign-in/);
});
