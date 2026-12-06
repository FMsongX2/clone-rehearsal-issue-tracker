import { expect, test, type Page } from '@playwright/test';

const FIXED_NOW = new Date('2026-12-07T09:00:00Z');
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';

// Console hygiene gate: every test fails if the page logs an error or warning or throws.
let pageErrors: string[] = [];
test.beforeEach(() => {
  pageErrors = [];
});
test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

async function boot(page: Page, path = '/') {
  const errors = pageErrors;
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto(path);
  await expect(page.locator('main.main[aria-busy="false"]')).toBeVisible();
  return errors;
}

test.describe('desktop 1440', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('creates an issue from the keyboard and keeps it after reload', async ({ page }) => {
    const errors = await boot(page);
    await page.keyboard.press('c');
    const title = page.locator('#create-title');
    await expect(title).toBeFocused();
    await page.keyboard.press(`${MOD}+Enter`);
    await expect(page.getByRole('alert').filter({ hasText: 'Title is required' })).toBeVisible();
    await title.fill('Keyboard-only create flow');
    await page.keyboard.press(`${MOD}+Enter`);
    await expect(page).toHaveURL(/issue=CLN-23/);
    await expect(page.locator('.panel')).toHaveAttribute('data-open', 'true');
    await page.reload();
    await expect(page.locator('.row-title', { hasText: 'Keyboard-only create flow' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('changes status with J/K and S, then undoes from the toast', async ({ page }) => {
    const errors = await boot(page);
    await page.keyboard.press('j');
    await page.keyboard.press('j');
    await expect(page.locator('.row[data-focused="true"] .row-key')).toHaveText('CLN-8');
    await page.keyboard.press('s');
    await page.keyboard.type('done');
    await page.keyboard.press('Enter');
    const toast = page.locator('.toast', { hasText: 'Status → Done · CLN-8' });
    await expect(toast).toBeVisible();
    await toast.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.toast', { hasText: 'Undid: Status → Done · CLN-8' })).toBeVisible();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cln.workspace')!).data.issues['seed-8'].status);
    expect(saved).toBe('backlog');
    expect(errors).toEqual([]);
  });

  test('filters from the URL, shows the empty state and clears it', async ({ page }) => {
    const errors = await boot(page, '/?q=zzzz-no-match');
    await expect(page.getByRole('heading', { name: 'No issues match these filters' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.locator('.row')).toHaveCount(21); // 22 seeded issues; the Canceled group (1) starts collapsed
    expect(errors).toEqual([]);
  });

  test('Escape closes the detail panel and returns focus to the row', async ({ page }) => {
    await boot(page);
    await page.locator('.row-main', { hasText: 'CLN-3' }).click();
    await expect(page.locator('#panel-heading')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.panel')).toHaveAttribute('data-open', 'false');
    await expect(page.locator('.row-main', { hasText: 'CLN-3' })).toBeFocused();
  });

  test('shows "Issue not found" for a deleted or mistyped issue link', async ({ page }) => {
    const errors = await boot(page, '/?issue=CLN-999');
    await expect(page.locator('.panel')).toHaveAttribute('data-open', 'true');
    await expect(page.getByRole('heading', { name: 'Issue not found' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).not.toHaveURL(/issue=/);
    expect(errors).toEqual([]);
  });

  test('keeps an unsent draft when the create dialog is closed by accident', async ({ page }) => {
    await boot(page);
    await page.keyboard.press('c');
    await page.locator('#create-title').fill('Half-written idea');
    await page.keyboard.press('Escape');
    await expect(page.locator('#create-title')).toHaveCount(0);
    await page.keyboard.press('c');
    await expect(page.locator('#create-title')).toHaveValue('Half-written idea');
  });

  test('keeps the old title when an inline rename is emptied', async ({ page }) => {
    await boot(page, '/?issue=CLN-3');
    const title = page.locator('#detail-title');
    await title.fill('');
    await title.press('Enter');
    await expect(page.getByRole('alert').filter({ hasText: 'Title is required' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.row-main', { hasText: 'CLN-3' })).toContainText('Persist list grouping per view');
  });

  test('Esc closes a dialog first and leaves the issue panel open', async ({ page }) => {
    await boot(page, '/?issue=CLN-3');
    await page.locator('.row-main', { hasText: 'CLN-5' }).focus();
    await page.keyboard.press('c');
    await expect(page.locator('#create-title')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#create-title')).toHaveCount(0);
    await expect(page.locator('.panel')).toHaveAttribute('data-open', 'true');
  });

  test('asks for a focused issue before running an issue command', async ({ page }) => {
    await boot(page);
    await page.keyboard.press('s');
    await expect(page.locator('.toast', { hasText: 'Focus an issue first (J/K)' })).toBeVisible();
  });

  test('shows the first-run empty state when the workspace has no issues', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem(
          'cln.workspace',
          JSON.stringify({ v: 1, savedAt: 0, tabId: 'x', data: { teamKey: 'CLN', nextNumber: 1, issues: {}, members: {}, labels: {} } }),
        );
        sessionStorage.setItem('seeded', '1');
      }
    });
    await boot(page);
    await expect(page.getByRole('heading', { name: 'No issues yet' })).toBeVisible();
    await page.getByRole('button', { name: 'Create issue' }).click();
    await expect(page.locator('#create-title')).toBeFocused();
  });

  test('keeps working offline and says so', async ({ page, context }) => {
    const errors = await boot(page);
    await context.setOffline(true);
    await expect(page.getByRole('status').filter({ hasText: 'Offline' })).toBeVisible();
    await page.keyboard.press('j');
    await page.keyboard.press('p');
    await page.keyboard.type('urgent');
    await page.keyboard.press('Enter');
    await expect(page.locator('.toast', { hasText: 'Priority → Urgent' })).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByRole('status').filter({ hasText: 'Offline' })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('keyboard drag: Esc cancels, arrows move a card to the next column, Undo restores it', async ({ page }) => {
    await boot(page, '/board');
    const card = page.locator('.card-slot', { hasText: 'CLN-4' });
    const live = page.locator('[role=status]').filter({ hasText: /Picked up|Over|Moved|Cancelled/ });
    await card.focus();
    await page.keyboard.press('Space');
    await expect(page.locator('[data-dragging="true"]')).toHaveCount(1);
    await page.waitForTimeout(100); // the keyboard sensor measures layout for one frame after pickup
    await page.keyboard.press('ArrowRight');
    await expect(live).toHaveText('Over Todo.');
    await page.keyboard.press('Escape');
    await expect(live).toHaveText('Cancelled.');
    await expect(page.locator('.column').nth(0)).toContainText('CLN-4');
    await expect(page.locator('.toast')).toHaveCount(0);
    await card.focus();
    await page.keyboard.press('Space');
    await expect(page.locator('[data-dragging="true"]')).toHaveCount(1);
    await page.waitForTimeout(100); // the keyboard sensor measures layout for one frame after pickup
    await page.keyboard.press('ArrowRight');
    await expect(live).toHaveText('Over Todo.');
    await page.keyboard.press('Space');
    const toast = page.locator('.toast', { hasText: 'Moved CLN-4 to Todo' });
    await expect(toast).toBeVisible();
    await expect(page.locator('.column').nth(1)).toContainText('CLN-4');
    await toast.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('.column').nth(0)).toContainText('CLN-4');
  });

  test('a filter that empties board columns still accepts drops by keyboard', async ({ page }) => {
    await boot(page, '/board?label=l-perf');
    await expect(page.locator('.column').nth(1).locator('.card-slot')).toHaveCount(1); // CLN-20 in Todo
    await expect(page.locator('.column').nth(2).locator('.card-slot')).toHaveCount(0); // In Progress empty
    const live = page.locator('[role=status]').filter({ hasText: /Picked up|Over|Moved/ });
    await page.locator('.card-slot', { hasText: 'CLN-20' }).focus();
    await page.keyboard.press('Space');
    await expect(page.locator('[data-dragging="true"]')).toHaveCount(1);
    await page.waitForTimeout(100); // the keyboard sensor measures layout for one frame after pickup
    await page.keyboard.press('ArrowRight');
    await expect(live).toHaveText('Over In Progress.');
    await page.keyboard.press('Space');
    await expect(page.locator('.toast', { hasText: 'Moved CLN-20 to In Progress' })).toBeVisible();
    await expect(page.locator('.column').nth(2)).toContainText('CLN-20');
  });

  test('recovers when saved data is corrupted', async ({ page }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem('cln.workspace', '{"v":1,"data":');
        sessionStorage.setItem('seeded', '1');
      }
    });
    await boot(page);
    await expect(page.locator('.toast', { hasText: 'Started from sample data' })).toBeVisible();
    await expect(page.locator('.row-key', { hasText: 'CLN-1' }).first()).toBeVisible();
  });

  test('reduced motion turns transition durations to zero', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await boot(page);
    const duration = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--dur-panel').trim());
    expect(duration).toMatch(/^0m?s$/);
  });

  test('visual: list, board, command menu', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await boot(page);
    await expect(page).toHaveScreenshot('list-1440.png', { fullPage: false });
    await page.screenshot({ path: 'docs/screenshots/list-1440.png' });
    await page.keyboard.press(`${MOD}+k`);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/command-menu-1440.png' });
    await page.keyboard.press('Escape');
    await page.keyboard.press('g');
    await page.keyboard.press('b');
    await expect(page).toHaveURL(/\/board/);
    await expect(page).toHaveScreenshot('board-1440.png');
    await page.screenshot({ path: 'docs/screenshots/board-1440.png' });
  });
});

test.describe('mobile 390', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('collapses the sidebar into a drawer and keeps rows readable', async ({ page }) => {
    const errors = await boot(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('.sidebar')).toHaveAttribute('data-open', 'false');
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(hasOverflow).toBe(false);
    await expect(page).toHaveScreenshot('list-390.png');
    await page.screenshot({ path: 'docs/screenshots/list-390.png' });
    await page.getByRole('button', { name: 'Open sidebar' }).click();
    await expect(page.locator('.sidebar')).toHaveAttribute('data-open', 'true');
    await page.screenshot({ path: 'docs/screenshots/drawer-390.png' });
    await page.getByRole('link', { name: /Board/ }).click();
    await expect(page).toHaveURL(/\/board/);
    await expect(page.locator('.sidebar')).toHaveAttribute('data-open', 'false');
    await expect(page.locator('.column').first()).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/board-390.png' });
    expect(errors).toEqual([]);
  });
});
