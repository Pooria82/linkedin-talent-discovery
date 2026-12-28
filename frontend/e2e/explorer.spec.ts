import { pageWindow } from '../src/components/results/Pagination';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { skillLabel, formatExperience, formatSalary } from '../src/utils/formatters';
import { escapeCSVValue } from '../src/utils/export';

const search = (p: Page) => p.getByRole('combobox', { name: 'Search candidates' });
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const total = (p: Page, n: number) =>
  expect(p.getByRole('heading', { name: n + ' candidates', exact: true })).toBeVisible();

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect
    .soft(
      violations.map((v) => [
        v.id,
        v.nodes.length,
        v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
      ]),
    )
    .toEqual([]);
}

test('formatting and portable CSV cells', () => {
  expect(skillLabel('sql')).toBe('SQL');
  expect(formatExperience(0)).toContain('< 1');
  expect(formatExperience(undefined)).toBe('Not specified');
  expect(formatSalary('78000-93000')).toBe('$78,000 – $93,000');
  expect(escapeCSVValue('=1+1')).toBe('"\'=1+1"');
  expect(escapeCSVValue(' A,"B"')).toBe('" A,""B"""');
});

test('page window is bounded and keeps both ends and the selected page', () => {
  expect(pageWindow({ page: 1, totalPages: 0 })).toEqual([]);
  expect(pageWindow({ page: 1, totalPages: 1 })).toEqual([1]);
  for (const totalPages of [2, 6, 7, 8, 90]) {
    for (let page = 1; page <= totalPages; page++) {
      const items = pageWindow({ page, totalPages });
      expect(items.length).toBeLessThanOrEqual(7);
      expect(items).toContain(page);
      expect(items[0]).toBe(1);
      expect(items[items.length - 1]).toBe(totalPages);
      expect(new Set(items).size).toBe(items.length);
    }
  }
});
test.describe('demo', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/*', (route) => {
      if (new URL(route.request().url()).origin !== 'http://127.0.0.1:14301')
        throw new Error('Unexpected origin');
      return route.continue();
    });
    page.on('pageerror', (err) => {
      throw err;
    });
    await page.goto('/');
    await total(page, 300);
    await expect(page.getByText(/Synthetic profiles/)).toBeVisible();
  });
  test('same-origin SPA, public boundaries, headers and live suggestions', async ({ page, request }) => {
    await expect(page.getByText(/Import/)).toHaveCount(0);
    await expect(page.getByText('SQLite FTS5')).toBeVisible();
    await expect(page.getByText(/offline/i)).toHaveCount(0);
    for (const path of ['/healthz', '/api/v1/live', '/api/v1/ready', '/explore/results']) {
      const res = await request.get(path);
      expect(res.ok()).toBe(true);
      expect(res.headers()['x-frame-options']).toBe('DENY');
      expect(res.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
    }
    expect((await request.get('/assets/missing.js')).status()).toBe(404);
    expect((await request.get('/api/v1/metrics')).status()).toBe(404);
    expect([403, 404, 405]).toContain((await request.post('/api/v1/ingest', { data: '[]' })).status());
    expect([403, 405, 413]).toContain(
      (await request.post('/api/v1/ingest', { data: 'x'.repeat(2048) })).status(),
    );
    await page.goto('/explore/results');
    await page.reload();
    await total(page, 300);
    const calls: string[] = [];
    page.on('request', (req) => calls.push(new URL(req.url()).pathname));
    await page.keyboard.press('/');
    await expect(search(page)).toBeFocused();
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await search(page).fill('py');
    await expect(page.getByRole('option', { name: /python/i })).toBeVisible();
    await search(page).press('ArrowDown');
    await search(page).press('Enter');
    await expect(search(page)).toHaveValue('python');
    await total(page, 121);
    expect(calls).not.toContain('/api/v1/facets');
    await button(page, 'Clear search').click();
    await button(page, 'Clear recent searches').click();
    await total(page, 300);
  });
  test('search retains the synthetic label when the health check fails', async ({ page }) => {
    await page.route('**/api/v1/health', (r) => r.abort());
    await page.reload();
    await total(page, 300);
    await expect(page.getByText(/Synthetic profiles/)).toBeVisible({ timeout: 1500 });
    await expect(button(page, 'Import')).toHaveCount(0);
    await expect(page.getByText('SQLite FTS5')).toBeVisible();
  });
  test('conjunctive skills, single facets, chips, slider, query-preserving reset', async ({ page }) => {
    await button(page, 'Python').press('Space');
    await total(page, 121);
    await button(page, 'SQL').click();
    await total(page, 72);
    await button(page, 'Job Title').click();
    await button(page, 'Backend Engineer').click();
    await expect(page.locator('.cards h3').first()).toBeVisible();
    await button(page, 'Remove Role: Backend Engineer').click();
    await total(page, 72);
    await page.getByRole('slider', { name: 'Minimum years' }).press('ArrowRight');
    await expect(page.getByRole('button', { name: /Remove Exp: 1/ })).toBeVisible();
    await button(page, 'Remove Skill: SQL').click();
    await search(page).fill('Python');
    await button(page, 'Clear filters').click();
    await expect(search(page)).toHaveValue('Python');
    await total(page, 121);
    for (const [section, value] of [
      ['Company', 'Glintfern Labs'],
      ['Industry', 'Software'],
      ['Location', 'Lunavia'],
    ]) {
      await button(page, section).click();
      await page.getByRole('searchbox', { name: 'Filter ' + section }).fill(value);
      await button(page, value).click();
      await expect(button(page, 'Remove ' + section + ': ' + value)).toBeVisible();
      await button(page, 'Reset').click();
    }
  });
  test('browse list, filter from skills, switch layout and preserve selection', async ({ page }) => {
    const first = page.getByRole('article').first();
    await expect(button(page, 'List view')).toHaveAttribute('aria-pressed', 'true');
    await first.getByRole('button', { name: 'Filter by Python', exact: true }).click();
    await total(page, 121);
    await expect(button(page, 'Python')).toHaveAttribute('aria-pressed', 'true');
    await button(page, 'Grid view').click();
    await first.getByRole('button', { name: 'Filter by SQL', exact: true }).click();
    await total(page, 72);
    await button(page, 'Save Aven Valewisp').click();
    await button(page, 'Table view').click();
    await expect(button(page, 'Saved Aven Valewisp')).toHaveAttribute('aria-pressed', 'true');
    await button(page, 'List view').click();
    await expect(button(page, 'Shortlist 1')).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
    await button(page, 'Clear filters').click();
    await total(page, 300);
  });
  test('table, paging, sorting, page-only downloads and shortlist across pages', async ({ page }) => {
    await button(page, 'Save Aven Valewisp').click();
    await button(page, 'Table view').click();
    await page.getByLabel('Results per page').selectOption('10');
    await expect(page.locator('tbody tr')).toHaveCount(10);
    await button(page, 'Next page').click();
    await expect(button(page, 'Page 2')).toHaveAttribute('aria-current', 'page');
    await button(page, 'Save Pella Valewisp').click();
    await button(page, 'Shortlist 2').click();
    const dialog = page.getByRole('dialog', { name: 'Shortlist' });
    await expect(dialog.getByText('Pella Valewisp')).toBeVisible();
    await dialog.getByText('Aven Valewisp').click();
    await expect(page.getByText('Work Experience Timeline')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog.getByText('Aven Valewisp')).toBeFocused();
    await button(page, 'Remove Aven Valewisp').click();
    await page.keyboard.press('Escape');
    await page.getByLabel('Sort results').selectOption('name_asc');
    await expect(button(page, 'Page 1')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('tbody tr').first()).toContainText('Aven Aerwyn');
    for (const kind of ['CSV', 'JSON']) {
      const event = page.waitForEvent('download');
      await button(page, 'Export page').click();
      await button(page, kind).click();
      const file = await event;
      const bytes = await readFile(await file.path(), 'utf8');
      if (kind === 'JSON') expect(JSON.parse(bytes).totalExported).toBe(10);
      else expect(bytes.trim().split('\n')).toHaveLength(11);
      expect(bytes).not.toContain('@');
    }
    await page.reload();
    await expect(button(page, 'Shortlist 0')).toBeVisible();
  });
  test('recovery from network and detail errors, no stale export', async ({ page }) => {
    await page.route('**/api/v1/profiles/**', (r) => r.abort(), { times: 1 });
    const trigger = button(page, 'View profile Aven Valewisp');
    await trigger.press('Enter');
    await button(page, 'Retry details').click();
    await expect(page.getByText('Work Experience Timeline')).toBeVisible();
    await expect(page.getByText('Contact & Social Profiles')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await page.route('**/api/v1/search?*', (r) => r.abort(), { times: 1 });
    await search(page).fill('python');
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(trigger).toHaveCount(0);
    await expect(button(page, 'Export page')).toBeDisabled();
    await button(page, 'Try Again').click();
    await total(page, 121);
    await search(page).fill('zzznosuchskill');
    await button(page, 'Reset search and filters').click();
    await total(page, 300);
  });
  test('error feedback, cancellation, fallback and resilient storage', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw Error('blocked');
        },
      });
    });
    await page.reload();
    await total(page, 300);
    await page.route('**/api/v1/search?*', (r) => r.fulfill({ status: 429 }), { times: 1 });
    await search(page).fill('one');
    await expect(page.getByRole('alert')).toContainText('Too many');
    await page.route('**/api/v1/search?*', (r) => r.fulfill({ status: 422 }), { times: 1 });
    await button(page, 'Try Again').click();
    await expect(page.getByRole('alert')).toContainText('Use letters or numbers');
    await page.route('**/api/v1/search?*', async (r) => {
      const response = await r.fetch();
      const json = await response.json();
      json.meta.fallbackUsed = true;
      if (r.request().url().includes('q=slow')) await new Promise((resolve) => setTimeout(resolve, 1100));
      await r.fulfill({ response, json });
    });
    const slowRequest = page.waitForRequest((req) => req.url().includes('q=slow'));
    await search(page).fill('slow');
    await slowRequest;
    await expect(page.getByRole('status')).toContainText('Searching');
    await search(page).fill('Python');
    await total(page, 121);
    await expect(page.getByRole('status')).toContainText('fallback');
    await expect(search(page)).toHaveAttribute('maxlength', '250');
    // Wait for the deliberately slow earlier response before checking the last result.
    await page.waitForTimeout(1200);
    await total(page, 121);
  });
  test('malformed input, suggestion outage, empty result and shortlist accessibility', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await search(page).fill('!!!');
    await expect(page.getByRole('alert')).toContainText('Use letters or numbers');
    await audit(page);
    await page.route('**/api/v1/search/autocomplete?*', (r) => r.abort(), { times: 1 });
    await search(page).fill('nonesuchcandidate');
    await expect(page.getByText(/Suggestions unavailable/)).toBeVisible();
    await expect(page.getByText(/No matching candidates/)).toBeVisible();
    await button(page, 'Reset search and filters').click();
    await total(page, 300);
    await button(page, 'Save Aven Valewisp').click();
    await button(page, 'Shortlist 1').click();
    await audit(page);
    const event = page.waitForEvent('download');
    await button(page, 'Export JSON').click();
    const result = JSON.parse(await readFile(await (await event).path(), 'utf8'));
    expect(result.candidates.map((c: { id: string }) => c.id)).toEqual(['demo-001']);
  });

  test('pending searches keep results legible and prevent stale exports', async ({ page }) => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/v1/search?*', async (route) => {
      await pending;
      await route.continue();
    });
    const requested = page.waitForRequest((req) => req.url().includes('q=Python'));
    await search(page).fill('Python');
    await requested;
    try {
      await expect(page.getByRole('status')).toContainText('Searching');
      await expect(button(page, 'Export page')).toBeDisabled();
      await expect(page.locator('.results-container')).toHaveCSS('opacity', '1');
      await audit(page);
    } finally {
      release();
    }
    await total(page, 121);
  });
  test('drawer stays aligned with motion enabled', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await button(page, 'View profile Aven Valewisp').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Work Experience Timeline')).toBeVisible();
    await dialog.evaluate((el) =>
      Promise.all(el.getAnimations().map((anim) => anim.finished.then(() => true))),
    );
    expect(await dialog.evaluate((el) => el.scrollLeft === 0 && el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(button(page, 'Close profile')).toBeFocused();
  });
  test('keyboard selection, loading feedback and no repeated facet calculations', async ({ page }) => {
    await search(page).fill('Back');
    await expect(page.getByRole('option', { name: /Backend Engineer/ })).toBeVisible();
    await audit(page);
    await search(page).press('ArrowDown');
    await search(page).press('Enter');
    await expect(search(page)).toHaveValue('Backend Engineer');
    await total(page, 25);
    const pages: string[] = [];
    page.on('request', (req) => pages.push(new URL(req.url()).pathname));
    await search(page).fill('Data');
    await search(page).press('Enter');
    await expect(page.locator('.status h2')).toHaveText('75 candidates');
    expect(pages.filter((path) => path === '/api/v1/search')).toHaveLength(1);
    expect(pages).not.toContain('/api/v1/facets');
  });

  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [430, 932],
    [640, 360],
    [768, 1024],
    [834, 1194],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
    [3840, 2160],
  ]) {
    test('responsive search, drawer and table at ' + width, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const fits = async () =>
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await fits();
      await button(page, 'Grid view').click();
      await fits();
      if (width >= 1920)
        expect(
          await page
            .locator('.directory-grid')
            .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length),
        ).toBe(4);
      await button(page, 'List view').click();
      if (width <= 1000) {
        await button(page, 'Filters').click();
        await button(page, 'Python').click();
        await button(page, 'Show results').last().click();
        await total(page, 121);
        await button(page, 'Clear filters').click();
        await total(page, 300);
      }
      await button(page, 'View profile Aven Valewisp').click();
      const dialog = page.getByRole('dialog', { name: 'Aven Valewisp' });
      await expect(dialog.getByText('Work Experience Timeline')).toBeVisible();
      expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await page.keyboard.press('Escape');
      await button(page, 'Table view').click();
      await expect(page.getByRole('table')).toBeVisible();
      await fits();
      await page.goto('/404');
      await expect(page.getByRole('heading', { name: /404/ })).toBeVisible();
      await fits();
      await button(page, 'Use dark mode').click();
      await fits();
    });
  }
  test('WCAG 2.1 AA light and dark results, dialog and table', async ({ page }) => {
    await audit(page);
    await button(page, 'Use dark mode').click();
    await audit(page);
    await button(page, 'View profile Aven Valewisp').click();
    await expect(page.getByText('Work Experience Timeline')).toBeVisible();
    await audit(page);
    await page.keyboard.press('Escape');
    await button(page, 'Table view').click();
    await audit(page);
    await page.reload();
    await expect(button(page, 'Use light mode')).toBeVisible();
  });
  test('keyboard search, dataset disclosure and export dismissal', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (req) => {
      if (new URL(req.url()).pathname === '/api/v1/search') requests.push(req.url());
    });
    const dataset = button(page, 'Synthetic profiles');
    await dataset.press('Enter');
    const info = page.getByRole('dialog', { name: 'About this dataset' });
    await expect(info).toContainText('fictional');
    await expect(info).toContainText('read-only');
    await expect(info.getByRole('link')).toHaveCount(0);
    await audit(page);
    await page.keyboard.press('Escape');
    await expect(dataset).toBeFocused();
    await page.keyboard.press('/');
    await search(page).fill('Python');
    await button(page, 'Search').click();
    await total(page, 121);
    await expect(page.getByRole('listbox')).toHaveCount(0);
    const menu = button(page, 'Export page');
    await menu.press('Enter');
    await page.keyboard.press('Tab');
    await expect(button(page, 'CSV')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    expect(requests).toHaveLength(1);
  });
  test('offline retry keeps the query, filters and saved profiles', async ({ page, context }) => {
    await button(page, 'Save Aven Valewisp').click();
    await button(page, 'Python').click();
    await total(page, 121);
    await context.setOffline(true);
    await search(page).fill('SQL');
    await search(page).press('Enter');
    await expect(page.getByRole('alert')).toContainText('offline');
    await expect(button(page, 'Export page')).toBeDisabled();
    await context.setOffline(false);
    await button(page, 'Try Again').click();
    await total(page, 72);
    await expect(search(page)).toHaveValue('SQL');
    await expect(button(page, 'Shortlist 1')).toBeVisible();
    await expect(button(page, 'Python')).toHaveAttribute('aria-pressed', 'true');
  });
  test('short screens keep filter actions reachable and restore focus', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 550 });
    await button(page, 'Use dark mode').click();
    await button(page, 'Filters').click();
    const sheet = page.getByRole('dialog', { name: 'Filter candidates' });
    await expect(button(page, 'Close filters')).toBeFocused();
    await button(page, 'Python').press('Space');
    await expect(sheet).toContainText('121 matches');
    await button(page, 'Location').click();
    await expect(button(page, 'Show results')).toBeInViewport({ ratio: 1 });
    await audit(page);
    await button(page, 'Show results').click();
    await expect(button(page, 'Filters')).toBeFocused();
    await expect(button(page, 'Remove Skill: Python')).toBeVisible();
    await button(page, 'Filters').click();
    await button(page, 'Reset').click();
    await expect(sheet).toContainText('300 matches');
    await page.keyboard.press('Escape');
    await total(page, 300);
  });
  test('page size, last page and bounded result rendering', async ({ page }) => {
    await page.getByLabel('Results per page').selectOption('100');
    await expect(page.getByRole('article')).toHaveCount(100);
    await button(page, 'Page 3').click();
    await expect(page.getByText('201–300 of 300')).toBeVisible();
    await expect(button(page, 'Next page')).toBeDisabled();
    await expect(page.locator('#results')).toBeFocused();
    await search(page).fill('Python');
    await total(page, 121);
    await expect(button(page, 'Page 1')).toHaveAttribute('aria-current', 'page');
  });
  test('reviewing the page cancels stale details and hides contact fields in the demo', async ({ page }) => {
    let finish!: () => void;
    const pause = new Promise<void>((resolve) => {
      finish = resolve;
    });
    await page.route('**/api/v1/profiles/**', async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      json.primaryEmail = 'synthetic@example.invalid';
      json.linkedinUrl = 'https://example.invalid/profile';
      json.socialProfiles = [{ network: 'Example', url: 'https://example.invalid/account' }];
      if (json.id === 'demo-001') await pause;
      await route.fulfill({ response, json });
    });
    const first = button(page, 'View profile Aven Valewisp');
    const loading = page.waitForRequest('**/api/v1/profiles/demo-001?*');
    await first.press('Enter');
    await loading;
    const panel = page.getByRole('dialog');
    try {
      await expect(panel.getByRole('status')).toContainText('Loading profile');
      await expect(button(page, 'Previous candidate')).toBeDisabled();
      await button(page, 'Next candidate').press('Enter');
      await expect(panel).toHaveAccessibleName('Mira Valewisp');
      await expect(panel.getByText('Work Experience Timeline')).toBeVisible();
    } finally {
      finish();
    }
    await expect(panel.getByRole('link')).toHaveCount(0);
    await expect(panel).not.toContainText('example.invalid');
    await expect(panel).not.toContainText('Aven Valewisp');
    await expect(button(page, 'Next candidate')).toBeFocused();
    await panel.getByRole('button', { name: 'Save Mira Valewisp' }).click();
    await button(page, 'Previous candidate').click();
    await expect(panel).toContainText('Builds APIs');
    await expect(panel).not.toContainText('Mira Valewisp');
    await page.keyboard.press('Escape');
    await expect(first).toBeFocused();
    await expect(button(page, 'Saved Mira Valewisp')).toHaveAttribute('aria-pressed', 'true');
  });
  test('compares only visible candidates, exports all and preserves review order on removal', async ({
    page,
  }) => {
    await button(page, 'Shortlist 0').click();
    await button(page, 'Browse candidates').click();
    for (const name of ['Aven', 'Zevi', 'Eska', 'Mira'])
      await button(page, 'Save ' + name + ' Valewisp').click();
    await button(page, 'Shortlist 4').click();
    const list = page.getByRole('dialog', { name: 'Shortlist' });
    await expect(list.getByRole('article')).toHaveCount(3);
    await expect(list.getByText(/Python, SQL/)).toBeVisible();
    await expect(list).not.toContainText('Mira');
    await audit(page);
    await button(page, 'Next group').click();
    await expect(list.getByRole('article')).toHaveCount(1);
    await expect(list).not.toContainText('Skills in common');
    const downloading = page.waitForEvent('download');
    await button(page, 'Export CSV').click();
    expect((await readFile(await (await downloading).path(), 'utf8')).trim().split('\n')).toHaveLength(5);
    await button(page, 'Previous group').click();
    await button(page, 'Aven Valewisp').click();
    await page
      .getByRole('dialog', { name: 'Aven Valewisp' })
      .getByRole('button', { name: 'Saved Aven Valewisp' })
      .click();
    await button(page, 'Next candidate').click();
    await expect(page.getByRole('dialog', { name: 'Zevi Valewisp' })).toContainText('2 of 4');
    await page.keyboard.press('Escape');
    await expect(list.getByRole('article')).toHaveCount(3);
    await expect(list).not.toContainText('Aven');
    await expect(button(page, 'Close shortlist')).toBeFocused();
    await expect(list).not.toContainText('Skills in common');
  });
  test('a mismatched detail response cannot replace the selected profile', async ({ page }) => {
    await page.route(
      '**/api/v1/profiles/**',
      (r) => r.fulfill({ json: { id: 'demo-002', fullName: 'Mira Valewisp' } }),
      { times: 1 },
    );
    await button(page, 'View profile Aven Valewisp').click();
    const panel = page.getByRole('dialog');
    await expect(panel.getByRole('alert')).toBeVisible();
    await expect(panel).not.toContainText('Mira');
    await button(page, 'Retry details').click();
    await expect(panel).toContainText('Builds APIs');
  });
  test('narrow controls fit each selected label and apply the requested ordering', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 680 });
    await page.evaluate(() => document.fonts.ready);
    const select = page.getByLabel('Sort results');
    for (const [sort, field, direction] of [
      ['experience_asc', 'experience', 'asc'],
      ['experience_desc', 'experience', 'desc'],
      ['salary_desc', 'salary', 'desc'],
      ['name_asc', 'name', 'asc'],
      ['relevance', '', ''],
    ] as const) {
      const requested = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/v1/search');
      await select.selectOption(sort);
      const result = await requested;
      expect(result.ok()).toBe(true);
      const query = new URL(result.url()).searchParams;
      expect(query.get('sortBy')).toEqual(field || null);
      expect(query.get('sortOrder')).toEqual(direction || null);
      const { data } = await result.json();
      await expect(page.getByRole('article').first().getByRole('heading')).toHaveText(data[0].fullName);
      const size = await select.evaluate((element: HTMLSelectElement) => {
        const text = document.createElement('span');
        const style = getComputedStyle(element);
        text.style.font = style.font;
        text.style.whiteSpace = 'nowrap';
        text.style.position = 'absolute';
        text.textContent = element.selectedOptions[0].text;
        document.body.append(text);
        const width = text.getBoundingClientRect().width;
        text.remove();
        return {
          width,
          space: element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
        };
      });
      expect(size.width, sort).toBeLessThanOrEqual(size.space + 1);
      await expect(button(page, 'Export page')).toBeInViewport({ ratio: 1 });
    }
  });
});

test('same-origin metadata, icon dimensions and cache boundaries', async ({ page, request }) => {
  const index = await page.goto('/');
  expect(index?.headers()['cache-control']).toBe('no-cache');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'http://127.0.0.1:14301/');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'http://127.0.0.1:14301/og-image.png',
  );
  const script = await page.locator('script[type=module]').getAttribute('src');
  expect(script).toMatch(/^\/assets\//);
  for (const path of [
    script || '',
    '/robots.txt',
    '/sitemap.xml',
    '/manifest.webmanifest',
    '/theme-init.js',
    '/og-image.png',
    '/apple-touch-icon.png',
    '/icon-192.png',
    '/icon-512.png',
  ]) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const h = res.headers();
    expect(h['cache-control']).toBe(
      path === script ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
    );
    expect(h['content-security-policy']).toContain("script-src 'self'");
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['permissions-policy']).toContain('camera=()');
    expect(h['referrer-policy']).toBe('no-referrer');
    if (path.endsWith('.png')) {
      const buf = await res.body();
      const dims = path.includes('og-image')
        ? [1200, 630]
        : Array(2).fill(Number(path.match(/\d+/)?.[0] ?? 180));
      expect([buf.readUInt32BE(16), buf.readUInt32BE(20)]).toEqual(dims);
    }
    if (path.endsWith('webmanifest')) expect((await res.json()).icons).toHaveLength(2);
  }
  const cached = await request.get('/api/v1/search?q=python');
  expect(cached.headers()['cache-control']).toContain('stale-while-revalidate=300');
  expect(
    (
      await request.get('/api/v1/search?q=python', { headers: { 'If-None-Match': cached.headers().etag } })
    ).status(),
  ).toBe(304);
  await page.evaluate(() => localStorage.setItem('siberian_theme', 'dark'));
  await page.route('**/assets/*.js', (r) => r.abort());
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test.describe('Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/*', (route) => {
      expect(new URL(route.request().url()).origin).toBe('http://127.0.0.1:14301');
      return route.continue();
    });
    page.on('pageerror', (err) => {
      throw err;
    });
  });
  test('lost visitors can search, go back or pick a preset without external requests', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto('/nonexistent-route');
    await expect(page.getByRole('heading', { name: /404.*Page not found/ })).toBeVisible();
    await expect(page).toHaveTitle('Page Not Found (404) · Talent Explorer');
    const robots = page.locator('meta[name=robots]');
    await expect(robots).toHaveAttribute('content', 'noindex');
    await expect(page.getByText('/nonexistent-route')).toBeVisible();
    await expect(page.getByRole('contentinfo')).toContainText('API online');
    await audit(page);
    await button(page, 'Use dark mode').click();
    await audit(page);
    await page.keyboard.press('/');
    await page.keyboard.type('Python');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/?q=Python');
    await total(page, 121);
    await expect(robots).toHaveCount(0);
    await page.goBack();
    await expect(robots).toHaveCount(1);
    await page.goto('/404');
    await expect(page.getByRole('heading', { name: /404/ })).toBeVisible();
    await button(page, 'Python + SQL').click();
    await total(page, 72);
    await page.goto('/foo/%3Cimg%20src%3Dmissing%3E');
    await expect(page.locator('bdi')).toHaveText('/foo/<img src=missing>');
    await button(page, 'Go Back').click();
    await total(page, 72);
    await page.goto('/lost');
    await button(page, 'Back to Talent Explorer').click();
    await total(page, 300);
    expect(errors).toEqual([]);
  });
  test('deep links, keyboard controls and shortlist history retain context and forget saved data on reload', async ({
    page,
  }) => {
    await page.goto('/profiles/demo-001');
    const dialog = page.getByRole('dialog', { name: 'Aven Valewisp' });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveTitle('Aven Valewisp · Talent Explorer');
    await expect(button(page, 'Next candidate')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL('/profiles/demo-002');
    await page.keyboard.press('ArrowLeft');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('s');
    await expect(dialog.getByRole('button', { name: 'Saved Aven Valewisp' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL('/');
    await button(page, 'Shortlist 1').click();
    await expect(page).toHaveURL('/shortlist');
    await button(page, 'Aven Valewisp').click();
    await expect(dialog).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('dialog', { name: 'Shortlist' })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goForward();
    await page.reload();
    await expect(page.getByText('No saved profiles yet')).toBeVisible();
    await page.goto('/profiles/does-not-exist');
    await expect(page.getByRole('heading', { name: 'Candidate Not Found' })).toBeVisible();
    await audit(page);
    await button(page, 'Back to directory').click();
    await expect(page).toHaveURL('/');
  });
  test('validated filters, page, order and layout survive reload and browser navigation', async ({
    page,
  }) => {
    await page.goto('/explore/results?q=Python&skills=SQL&limit=10&page=2&sortBy=name_asc&view=grid');
    await total(page, 72);
    await expect(page).toHaveTitle('Python · Talent Explorer');
    await expect(button(page, 'Page 2')).toHaveAttribute('aria-current', 'page');
    await button(page, 'Table view').click();
    await page.reload();
    await expect(page.locator('tbody tr')).toHaveCount(10);
    await expect(button(page, 'Page 2')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByLabel('Sort results')).toHaveValue('name_asc');
    await expect(button(page, 'Remove Skill: SQL')).toBeVisible();
    await page.goBack();
    await expect(button(page, 'Grid view')).toHaveAttribute('aria-pressed', 'true');
    await page.goForward();
    await expect(button(page, 'Table view')).toHaveAttribute('aria-pressed', 'true');
    await search(page).fill('React');
    await search(page).press('Enter');
    await expect(page).toHaveURL(/q=React&skills=sql&sortBy=name_asc&limit=10&view=table$/);
    await page.goto(
      '/explore?q=%23&salaryMin=20&salaryMax=10&minExperience=32&maxExperience=-1&sortBy=unknown&jobTitle=%3Cb%3E&skills=a,,b&page=9999&limit=999&view=broken&phone=555',
    );
    await total(page, 300);
    await expect(page).toHaveURL('/explore');
  });
  test('keyboard help, global theme and text input ownership', async ({ page }) => {
    await page.goto('/');
    await total(page, 300);
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
    await audit(page);
    await page.keyboard.press('Escape');
    await page.keyboard.press('t');
    await expect(button(page, 'Use light mode')).toBeVisible();
    await page.keyboard.press('/');
    await page.keyboard.type('t?');
    await expect(search(page)).toHaveValue('t?');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(button(page, 'Use light mode')).toBeVisible();
    await button(page, 'Keyboard shortcuts').click();
    await audit(page);
  });
});

test('discovery presets use live facets, focus results and recover empty searches', async ({ page }) => {
  await page.goto('/');
  await total(page, 300);
  await expect(page.locator('.banner dd')).toHaveText(['300', '12', '4']);
  for (const [name, count, param] of [
    ['Python + SQL', 72, 'skills=python%2Csql'],
    ['Frontend · React', 25, 'jobTitle=Frontend+Engineer'],
    ['10+ years', 138, 'minExperience=10'],
    ['Product Designers', 25, 'jobTitle=Product+Designer'],
    ['Docker', 49, 'skills=docker'],
  ] as const) {
    await button(page, name).click();
    await total(page, count);
    await expect(page).toHaveURL('/?' + param);
    await expect(page.locator('#results')).toBeFocused();
    await expect(page.locator('.banner')).toHaveCount(0);
    await page.goBack();
    await total(page, 300);
  }
  await search(page).fill('zzznosuchskill');
  await button(page, 'Search for Python').click();
  await total(page, 121);
});
test('salary checks both bounds, excludes over-budget salaries and supports undo via history', async ({
  page,
}) => {
  await page.goto('/');
  await total(page, 300);
  await button(page, 'Salary range').click();
  await button(page, '$90k+').click();
  await total(page, 122);
  await expect(page).toHaveURL('/?salaryMin=90000');
  await page.getByLabel('Maximum', { exact: true }).fill('80000');
  await button(page, 'Apply salary').click();
  await expect(page.getByRole('alert')).toContainText('Maximum');
  await total(page, 122);
  await page.getByLabel('Minimum', { exact: true }).fill('70000');
  await page.getByLabel('Maximum', { exact: true }).fill('95000');
  await button(page, 'Apply salary').click();
  await total(page, 40);
  await expect(page).toHaveURL('/?salaryMin=70000&salaryMax=95000');
  await page.reload();
  await total(page, 40);
  await button(page, 'Salary range').click();
  await expect(page.getByLabel('Minimum', { exact: true })).toHaveValue('70000');
  await audit(page);
  await button(page, 'Remove Salary: $70,000 – $95,000').click();
  await total(page, 300);
  await page.goBack();
  await total(page, 40);
  await button(page, 'Use dark mode').click();
  await audit(page);
});

test('share links omit unrelated data, support manual copy and remain usable in a modal', async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    let text = '';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          text = value;
        },
        readText: async () => text,
      },
    });
  });
  await page.goto('/?skills=python&view=grid&ignored=abc');
  await total(page, 121);
  await button(page, 'Share search').click();
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  await expect(page.getByText('Search link copied')).toBeVisible();
  expect(await clipboard()).toBe('http://127.0.0.1:14301/?skills=python&view=grid');
  await button(page, 'View profile Aven Valewisp').click();
  await button(page, 'Copy profile link').click();
  await expect(page.getByRole('dialog').getByText('Profile link copied')).toBeVisible();
  expect(await clipboard()).toBe('http://127.0.0.1:14301/profiles/demo-001');
  await button(page, 'Dismiss notification').click();
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await button(page, 'Copy profile link').click();
  await expect(page.getByLabel('Link to copy')).toHaveValue('http://127.0.0.1:14301/profiles/demo-001');
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Link to copy')).toHaveCount(0);
});
test('saved and removed notifications, restore order, page download feedback and scroll recovery', async ({
  page,
}) => {
  await page.goto('/');
  await total(page, 300);
  await button(page, 'Save Aven Valewisp').click();
  await expect(page.locator('[aria-live=polite].notices')).toContainText('Candidate saved');
  await button(page, 'View Shortlist').click();
  await button(page, 'Remove Aven Valewisp').click();
  await expect(page.getByText('Candidate removed')).toBeVisible();
  await button(page, 'Undo').click();
  await expect(button(page, 'Remove Aven Valewisp')).toBeVisible();
  await page.keyboard.press('Escape');
  await button(page, 'Python + SQL').click();
  await total(page, 72);
  await button(page, 'Clear filters').click();
  await expect(page.getByText('Filters cleared')).toBeVisible();
  await total(page, 300);
  await button(page, 'Export page').click();
  await button(page, 'JSON').click();
  await expect(page.getByText('JSON download started')).toBeVisible();
  await button(page, 'Dismiss notification').first().click();
  await button(page, 'Dismiss notification').click();
  await page.evaluate(() => window.scrollTo(0, 800));
  await button(page, 'Back to top').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator('.brand')).toBeFocused();
});

test.describe('touch sizing', () => {
  test.use({ hasTouch: true });
  test('coarse pointers have full targets on narrow phones and short landscape', async ({ page }) => {
    const measure = async () => {
      const undersized = await page.locator('a,button,input,select').evaluateAll((nodes) =>
        nodes.flatMap((node) => {
          const r = node.getBoundingClientRect();
          return r.width &&
            r.height &&
            getComputedStyle(node).visibility === 'visible' &&
            (r.width < 43.9 || r.height < 43.9)
            ? [[node.className, node.getAttribute('aria-label'), r.width, r.height]]
            : [];
        }),
      );
      expect.soft(undersized).toEqual([]);
      expect
        .soft(
          await page.locator('.sort').evaluate((label) => {
            const control = label.querySelector('select')?.getBoundingClientRect();
            const arrow = label.lastElementChild?.getBoundingClientRect();
            return control && arrow && control.left <= arrow.left && control.right >= arrow.right;
          }),
        )
        .toBe(true);
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    };
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [640, 360],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await total(page, 300);
      expect(await page.evaluate(() => matchMedia('(pointer:coarse)').matches)).toBe(true);
      await measure();
      await button(page, 'Filters').click();
      await button(page, 'Salary range').click();
      await measure();
      await button(page, 'Show results').click();
      await button(page, 'View profile Aven Valewisp').click();
      await expect(page.getByText('Work Experience Timeline')).toBeVisible();
      await measure();
      expect(
        await page
          .getByRole('dialog')
          .evaluate((el) => el.scrollWidth === el.clientWidth && el.scrollLeft === 0),
      ).toBe(true);
      await page.keyboard.press('Escape');
      await button(page, 'Table view').click();
      await measure();
    }
  });
});
test('reduced motion is static and normal motion never fades result text', async ({ page }) => {
  await page.goto('/');
  await total(page, 300);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0);
  await button(page, 'Python + SQL').click();
  await total(page, 72);
  expect(
    await page
      .locator('.candidate')
      .first()
      .evaluate((el) => getComputedStyle(el).opacity),
  ).toBe('1');
  await button(page, 'View profile Aven Valewisp').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  expect(
    await dialog.evaluate((el) => [
      el.scrollLeft,
      el.scrollWidth - el.clientWidth,
      getComputedStyle(el).opacity,
    ]),
  ).toEqual([0, 0, '1']);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(
    'accessible dialogs, suggestions, notifications and error recovery in ' + colorScheme,
    async ({ page }) => {
      test.setTimeout(80000);
      await page.emulateMedia({ colorScheme });
      await page.goto('/');
      await total(page, 300);
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
      await button(page, 'Synthetic profiles').click();
      await audit(page);
      await page.keyboard.press('Escape');
      await button(page, 'Grid view').click();
      await button(page, 'Save Aven Valewisp').click();
      await audit(page);
      await button(page, 'Shortlist 1').click();
      await audit(page);
      await button(page, 'Aven Valewisp').click();
      await expect(page.getByText('Work Experience Timeline')).toBeVisible();
      await audit(page);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(1);
      await page.keyboard.press('Escape');
      await button(page, 'Export page').click();
      await audit(page);
      await page.keyboard.press('Escape');
      await search(page).fill('py');
      await expect(page.getByRole('listbox')).toBeVisible();
      await audit(page);
      await search(page).fill('zzzMissingSkill');
      await search(page).press('Enter');
      await expect(button(page, 'Reset search and filters')).toBeVisible();
      await audit(page);
      await page.route('**/api/v1/search?*', (route) => route.abort(), { times: 1 });
      await button(page, 'Reset search and filters').click();
      await expect(button(page, 'Try Again')).toBeVisible();
      await audit(page);
      await button(page, 'Try Again').click();
      await total(page, 300);
      await page.setViewportSize({ width: 375, height: 667 });
      await button(page, 'Filters').click();
      await button(page, 'Salary range').click();
      await audit(page);
      await page.keyboard.press('Escape');
      await page.goto('/profiles/unavailable');
      await expect(page.getByRole('heading', { name: 'Candidate Not Found' })).toBeVisible();
      await audit(page);
    },
  );
}
test('root boundary contains unexpected rendering failures and reloads a working workspace', async ({
  page,
}) => {
  await page.route(
    '**/api/v1/search?*',
    async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      json.data[0].fullName = { bad: 'synthetic internal marker' };
      await route.fulfill({ response, json });
    },
    { times: 1 },
  );
  await page.goto('/explore');
  await expect(page.getByRole('alert')).toContainText('open this workspace');
  await expect(page.locator('body')).not.toContainText('synthetic internal marker');
  await expect(page.getByRole('link', { name: 'Return to Home' })).toHaveAttribute('href', '/');
  await audit(page);
  await button(page, 'Try Reloading').click();
  await total(page, 300);
});
test('conditional demo reads revalidate through the reverse proxy and private probes stay uncached', async ({
  request,
}) => {
  for (const path of [
    '/search?q=python',
    '/search/autocomplete?prefix=py',
    '/facets',
    '/profiles/demo-001',
  ]) {
    const response = await request.get('/api/v1' + path);
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toBe('public, max-age=60, stale-while-revalidate=300');
    const tag = response.headers().etag;
    expect(tag.startsWith('W/')).toBe(true);
    const check = await request.get('/api/v1' + path, { headers: { 'If-None-Match': tag } });
    expect(check.status()).toBe(304);
    expect((await check.body()).length).toBe(0);
    expect(check.headers().etag).toBe(tag);
  }
  for (const path of ['live', 'ready', 'health']) {
    const response = await request.get('/api/v1/' + path);
    expect(response.headers()['cache-control']).toBe('no-store');
  }
});
