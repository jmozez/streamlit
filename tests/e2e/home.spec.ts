import { test, expect } from '@playwright/test';

test.describe('Home page', () => {
  test('renders the hero section', async ({ page }) => {
    await page.goto('/home');
    await expect(page.locator('h1')).toContainText('Streamlit');
    await expect(page.getByRole('link', { name: /get started/i })).toBeVisible();
  });

  test('navigates to dashboard on CTA click', async ({ page }) => {
    await page.goto('/home');
    await page.getByRole('link', { name: /get started/i }).click();
    await expect(page).toHaveURL('/dashboard');
  });
});
