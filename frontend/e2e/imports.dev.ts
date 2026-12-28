import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';

// Run only against an isolated, disposable development container.
test('local opt-in import, file validation, templates and search refresh', async ({ page }) => {
  await page.goto('http://127.0.0.1:14302');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  const modal = page.getByRole('dialog');
  const file = modal.locator('input[type=file]');
  await file.setInputFiles({
    name: 'invalid.exe',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('bad'),
  });
  await expect(modal.getByText(/Unsupported file format/)).toBeVisible();
  await file.setInputFiles({
    name: 'example.json',
    mimeType: 'application/json',
    buffer: Buffer.from('[{"id":"test-in-browser","full_name":"Iri Tindral"}]'),
  });
  const submit = modal.getByRole('button', { name: 'Import records' });
  await submit.click();
  for (const format of ['JSON', 'JSONL', 'CSV', 'TXT']) {
    await modal.getByRole('button', { name: 'Import another file' }).click();
    await modal.getByRole('button', { name: /Paste records/ }).click();
    await modal.getByRole('button', { name: format, exact: true }).click();
    await submit.click();
    await expect(modal.getByText(/Import complete/)).toBeVisible();
  }
  await modal.getByRole('button', { name: /View candidates/ }).click();
  await page.getByRole('combobox', { name: 'Search candidates' }).fill('Iri Tindral');
  await page.route('**/api/v1/profiles/**', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    json.primaryEmail = 'synthetic@example.invalid';
    json.socialProfiles = [
      { network: 'Example', url: 'https://example.invalid/social' },
      { network: 'Untrusted', url: 'file:///invalid' },
    ];
    json.education = [{ schoolName: 'Sample College', degrees: ['BSc'], majors: ['Design'], gpa: '3.8' }];
    json.certifications = ['Example certification'];
    json.languages = ['English'];
    await route.fulfill({ response, json });
  });
  await page.getByRole('button', { name: 'View profile Iri Tindral' }).click();
  await expect(modal.getByRole('link', { name: 'Example', exact: true })).toHaveAttribute(
    'rel',
    'noopener noreferrer',
  );
  await expect(modal).not.toContainText('Untrusted');
  await expect(modal).toContainText('synthetic@example.invalid');
  await expect(modal).toContainText('BSc in Design');
  await expect(modal).toContainText('Example certification');
  await expect(modal).toContainText('English');
});

test('mobile import validates replacement files and recovers from parser errors', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('http://127.0.0.1:14302');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  const modal = page.getByRole('dialog');
  const file = modal.locator('input[type=file]');
  const submit = modal.getByRole('button', { name: 'Import records' });
  const upload = (name: string, text: string) =>
    file.setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(text) });
  await upload('one.json', '[]');
  await expect(submit).toBeEnabled();
  await upload('empty.json', '');
  await expect(submit).toBeDisabled();
  await expect(modal.getByRole('alert')).toHaveText(/empty/);
  await upload('bad.json', 'malformed');
  await submit.click();
  await expect(modal.getByRole('alert')).toHaveText(/parse/);
  await expect(submit).toBeInViewport({ ratio: 1 });
  expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(audit.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])).toEqual([]);
  await modal.getByRole('button', { name: 'Paste records' }).click();
  await modal.getByRole('button', { name: 'JSONL', exact: true }).click();
  await submit.click();
  await expect(modal.getByRole('status')).toContainText('Import complete');
  await expect(modal.getByRole('button', { name: 'View candidates' })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Import', exact: true })).toBeFocused();
});

test('local engine control honors health and transmits the selected engine', async ({ page }) => {
  await page.route('**/api/v1/health', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    expect(json.services.demo).toBe(false);
    json.services.elasticsearch = { status: 'healthy' };
    await route.fulfill({ response, json });
  });
  await page.goto('http://127.0.0.1:14302');
  const engines = page.getByLabel('Search engine');
  for (const [option, engine] of [
    ['elasticsearch', 'elasticsearch'],
    ['database', 'db'],
  ]) {
    const request = page.waitForRequest((req) => {
      const url = new URL(req.url());
      return url.pathname === '/api/v1/search' && url.searchParams.get('engine') === engine;
    });
    await engines.selectOption(option);
    await request;
    await expect(engines).toHaveValue(option);
  }
  await page.setViewportSize({ width: 640, height: 360 });
  await page.getByRole('button', { name: 'Use dark mode' }).click();
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Import records' })).toBeInViewport({ ratio: 1 });
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(audit.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])).toEqual([]);
});
