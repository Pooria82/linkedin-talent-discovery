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
  const submit = modal.getByRole('button', { name: 'Ingest & Index Dataset' });
  await submit.click();
  for (const format of ['JSON', 'CSV', 'TXT']) {
    await modal.getByRole('button', { name: 'Import Another File' }).click();
    await modal.getByRole('button', { name: /Paste Records/ }).click();
    await modal.getByRole('button', { name: format, exact: true }).click();
    await submit.click();
    await expect(modal.getByText(/Ingestion Completed/)).toBeVisible();
  }
  await modal.getByRole('button', { name: /Done & Explore/ }).click();
  await page.getByRole('combobox', { name: 'Search candidates' }).fill('Iri Tindral');
  await expect(page.getByRole('button', { name: 'View profile Iri Tindral' })).toBeVisible();
});
