import { test, expect } from '@playwright/test';

test.describe('Workflow pipeline', () => {
  test('dashboard renders workflow steps', async ({ page }) => {
    await page.goto('/dashboard');
    // WorkflowPageShell renders step indicators
    await expect(page.getByText('Upload')).toBeVisible();
    await expect(page.getByText('Stem Separation')).toBeVisible();
    await expect(page.getByText('Transcription')).toBeVisible();
    await expect(page.getByText('Audio Analysis')).toBeVisible();
    await expect(page.getByText('Export')).toBeVisible();
  });

  test('dashboard shows upload dropzone when no files', async ({ page }) => {
    await page.goto('/dashboard');
    // The upload dropzone is visible when sharedAudioFiles is empty
    await expect(page.getByText(/drag.*drop|upload audio/i)).toBeVisible();
  });

  test('stem separation page shows workflow step', async ({ page }) => {
    await page.goto('/stem-separation');
    await expect(page.locator('[data-active="true"], .text-primary').first()).toBeVisible();
  });

  test('sidebar navigation works', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('link', { name: /transcription/i }).first().click();
    await expect(page).toHaveURL('/transcription');
  });

  test('ethnomusicology page loads with upload section', async ({ page }) => {
    await page.goto('/ethnomusicology');
    await expect(page.getByText('Ethnomusicology')).toBeVisible();
    await expect(page.getByText(/audio input/i)).toBeVisible();
  });

  test('export page shows workflow position', async ({ page }) => {
    await page.goto('/export');
    await expect(page.getByText('Export')).toBeVisible();
  });
});
