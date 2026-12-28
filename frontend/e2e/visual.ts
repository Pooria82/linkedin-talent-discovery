import { test, expect, type Page } from '@playwright/test';

// Capture the served build. Keep the dataset, labels and counts live.
// Normalize only the query duration, which varies between requests.
test.beforeEach(async ({ page }) => {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://127.0.0.1:14301') throw Error('Unexpected origin');
    if (url.pathname !== '/api/v1/search') return route.continue();
    const response = await route.fetch();
    const json = await response.json();
    expect(json.meta.synthetic).toBe(true);
    json.meta.executionTimeMs = 12.34;
    await route.fulfill({ response, json });
  });
});
async function open(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '300 candidates' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Synthetic profiles' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}
const press = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click();
async function shot(page: Page, name: string) {
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot(name + '.png', { animations: 'disabled', maxDiffPixels: 40 });
}

test('desktop directory, comparison and dark table', async ({ page }) => {
  await open(page, 1360, 850);
  await shot(page, 'directory');
  await press(page, 'Save Aven Valewisp');
  await press(page, 'Save Zevi Valewisp');
  await page.getByRole('button', { name: 'Dismiss notification' }).first().click();
  await press(page, 'Dismiss notification');
  await press(page, 'Shortlist 2');
  await shot(page, 'comparison');
  await page.keyboard.press('Escape');
  await press(page, 'Use dark mode');
  await press(page, 'Table view');
  await shot(page, 'dark-table');
});
test('tablet criteria and grid', async ({ page }) => {
  await open(page, 834, 960);
  await press(page, 'Filters');
  await press(page, 'Python');
  await press(page, 'Show results');
  await press(page, 'Grid view');
  await expect(page.getByRole('heading', { name: '121 candidates' })).toBeVisible();
  await shot(page, 'filtered-grid');
});
test('phone discovery, filter sheet and profile', async ({ page }) => {
  await open(page, 390, 844);
  await shot(page, 'mobile');
  await press(page, 'Filters');
  await shot(page, 'filters');
  await press(page, 'Show results');
  await press(page, 'View profile Aven Valewisp');
  await expect(page.getByText('Work Experience Timeline')).toBeVisible();
  await shot(page, 'profile');
});

test('branded recovery on desktop and a narrow dark screen', async ({ page }) => {
  await page.goto('/does-not-exist');
  await expect(page.getByRole('heading', { name: /404/ })).toBeVisible();
  await expect(page.getByText('API online')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await shot(page, 'not-found');
  await page.setViewportSize({ width: 320, height: 680 });
  await press(page, 'Use dark mode');
  await shot(page, 'not-found-mobile');
});
