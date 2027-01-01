/** What a program can check of WCAG 2.2 AA, plus the keyboard, zoom and focus
 *  behavior it cannot. Passing is not the same as being tried by people who
 *  use a screen reader every day. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PAGES = ['', 'review/', 'audit/', 'history/'];
const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const open = async (page: Page, path: string) => { await page.goto(`/${path}`); await page.waitForSelector('.app'); };
const check = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.failureSummary}`).join(' | ')}`)).toEqual([]);
};

for (const colorScheme of ['light', 'dark'] as const) for (const [width, height] of [[1440, 820], [390, 844]]) {
  test(`axe finds nothing, ${colorScheme}, ${width} wide`, async ({ browser }) => {
    const page = await (await browser.newContext({ colorScheme, viewport: { width, height } })).newPage();
    for (const path of PAGES) { await open(page, path); await check(page); }
    await open(page, '');
    await page.getByRole('button', { name: /Waiting on a lookup/ }).click();
    await check(page);
    await open(page, 'audit/');
    await page.getByRole('button', { name: 'Undo this link' }).click();
    await expect(page.getByRole('status')).toContainText('no longer linked');
    await check(page);
  });
}

test('each task fits one screen, with no page to scroll', async ({ page }) => {
  for (const size of [{ width: 1440, height: 820 }, { width: 1092, height: 580 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(size);
    for (const path of PAGES) {
      await open(page, path);
      const over = await page.evaluate(() => {
        const e = document.documentElement, w = document.querySelector('.work');
        return [e.scrollWidth - innerWidth, e.scrollHeight - innerHeight, w ? w.scrollHeight - w.clientHeight : 0];
      });
      expect(over, `${path} at ${size.width}`).toEqual([0, 0, 0]);
    }
  }
});

test('every one of the 40 reviews fits too', async ({ page }) => {
  await page.setViewportSize({ width: 1092, height: 580 });
  await open(page, 'review/');
  for (let i = 0; i < 40; i++) {
    expect(await page.locator('.work').evaluate((w) => w.scrollHeight - w.clientHeight), await page.locator('h2').innerText()).toBeLessThanOrEqual(0);
    await page.getByRole('button', { name: 'Next' }).click();
  }
});

test('nothing is cut off at 320 wide, which is 400% zoom', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['', 'review/', 'audit/']) {
    await open(page, path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});

test('a match can be approved with only a keyboard, and focus is not lost', async ({ page }) => {
  await open(page, 'review/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to the page' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip the list' })).toBeFocused();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Approve A-5150' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toHaveText('Maple Street Bakery is linked to A-5150.');
  await expect(page.locator('#work')).toBeFocused();
});

test('the list of waiting lookups closes with Escape and gives focus back', async ({ page }) => {
  await open(page, '');
  const opener = page.getByRole('button', { name: /Waiting on a lookup/ });
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
});

test('undoing the wrong link and running again puts both businesses right', async ({ page }) => {
  await open(page, 'audit/');
  await page.getByRole('button', { name: 'Undo this link' }).click();
  await page.getByRole('button', { name: 'Run matching again' }).click();
  await page.getByRole('link', { name: 'History' }).click();
  await page.getByRole('searchbox').fill('oak room');
  await expect(page.getByRole('row', { name: /Linked by exact ID Oak Room Supply C-1142 A-5142/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Linked by exact ID The Oak Room C-1141 A-5141/ })).toBeVisible();
});
