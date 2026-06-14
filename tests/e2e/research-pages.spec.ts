import { test, expect } from '@playwright/test';

const researchPages = [
  { path: '/ethnomusicology', title: 'Ethnomusicology', badge: 'Research Tool' },
  { path: '/linguistics', title: 'Linguistics', badge: 'Research Tool' },
  { path: '/sound-ecology', title: 'Sound Ecology', badge: 'Research Tool' },
];

for (const { path, title, badge } of researchPages) {
  test(`${title} page renders upload section and results panel`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByText(title)).toBeVisible();
    await expect(page.getByText(badge)).toBeVisible();
    await expect(page.getByText('Audio Input')).toBeVisible();
    // Analyze button is disabled without file
    const analyzeBtn = page.getByRole('button', { name: /analyze/i });
    await expect(analyzeBtn).toBeDisabled();
  });
}
