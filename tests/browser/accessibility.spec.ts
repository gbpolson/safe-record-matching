/** What a program can check of WCAG 2.2 AA, plus the keyboard, zoom and focus
 *  behavior it cannot. Passing is not the same as being tried by people who
 *  use a screen reader every day. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PAGES = ['', 'customers/', 'review/', 'break/', 'history/'];
const BREAKS = [['Change an ID', 'Change their ID'], ['Send a wrong answer', 'Send the wrong account'], ['Replay an old sync', 'Run the old sync'], ['Let a report fall behind', 'Add a booking'], ['Guess by name', 'Send the guess']];
const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
/** Everything but the tour's own test starts as somebody who has seen it. */
const open = async (page: Page, path: string) => { await page.addInitScript(() => localStorage.setItem('safe-record-matching.tour', 'seen')); await page.goto(`/${path}`); await page.waitForSelector('.app'); };
const check = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.failureSummary}`).join(' | ')}`)).toEqual([]);
};
const spill = (page: Page) => page.evaluate(() => { const e = document.documentElement, w = document.querySelector('.work'); return [e.scrollWidth - innerWidth, e.scrollHeight - innerHeight, w ? w.scrollHeight - w.clientHeight : 0]; });

for (const colorScheme of ['light', 'dark'] as const) for (const [width, height] of [[1440, 820], [390, 844]]) {
  test(`axe finds nothing, ${colorScheme}, ${width} wide`, async ({ browser }) => {
    const page = await (await browser.newContext({ colorScheme, viewport: { width, height } })).newPage();
    for (const path of PAGES) { await open(page, path); await check(page); }
    await open(page, 'break/');
    await page.getByRole('button', { name: 'Change their ID' }).click();
    await check(page);
    await open(page, 'review/');
    await page.getByRole('button', { name: /Maple Street Bakery/ }).click();
    await check(page);
  });
}

test('each task fits one screen, with no page to scroll', async ({ page }) => {
  for (const size of [{ width: 1440, height: 820 }, { width: 1092, height: 580 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(size);
    for (const path of PAGES) { await open(page, path); expect(await spill(page), `${path} at ${size.width}`).toEqual([0, 0, 0]); }
  }
});

test('every failure is caught, says so, and fits the screen', async ({ page }) => {
  await page.setViewportSize({ width: 1092, height: 580 });
  await open(page, 'break/');
  for (const [title, press] of BREAKS) {
    await page.getByRole('button', { name: new RegExp(`^${title}`) }).click();
    await page.getByRole('button', { name: press }).click();
    await expect(page.getByRole('button', { name: new RegExp(`^${title}`) })).toContainText('Caught');
    expect(await spill(page), title).toEqual([0, 0, 0]);
  }
  await page.getByRole('link', { name: 'History' }).click();
  await page.getByLabel('Only what was caught').check();
  await expect(page.getByRole('row')).toHaveCount(1 + 3 + 1 + 1);
});

test('every review fits too', async ({ page }) => {
  await page.setViewportSize({ width: 1092, height: 580 });
  await open(page, 'review/');
  for (let i = 0; i < 12; i++) {
    const name = await page.locator('h2').innerText();
    expect(await spill(page), name).toEqual([0, 0, 0]);
    // Nothing may run underneath Previous and Next.
    const [step, why] = await Promise.all([page.locator('.step').boundingBox(), page.locator('.why').boundingBox()]);
    expect(why!.y, name).toBeGreaterThanOrEqual(step!.y + step!.height);
    await page.getByRole('button', { name: 'Next' }).click();
  }
});

test('nothing is cut off at 320 wide, which is 400% zoom', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of PAGES) { await open(page, path); expect((await spill(page))[0], path).toBeLessThanOrEqual(0); }
});

test('a match can be confirmed with only a keyboard, and focus is not lost', async ({ page }) => {
  await open(page, 'review/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to the page' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip the list' })).toBeFocused();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Undo this link' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('The Oak Room was matched again by exact ID');
  await expect(page.locator('h2')).toHaveText('Copper Pot Diner');
  await page.getByRole('button', { name: /Cobalt Cycles/ }).click();
  await page.getByRole('button', { name: /^Link it/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('Cobalt Cycles is linked');
});

test('any of a customer’s IDs finds them, and a fixed link survives a reload', async ({ page }) => {
  await open(page, 'customers/');
  await page.getByRole('searchbox').fill('site-8300');
  await expect(page.locator('h2')).toHaveText('The Oak Room');
  await expect(page.getByRole('row', { name: /Booking app/ })).toContainText('Looks wrong');
  await page.getByRole('row', { name: /Booking app/ }).getByRole('button', { name: /Undo/ }).click();
  await page.reload();
  await expect(page.getByRole('row', { name: /Booking app/ })).toContainText('Sure');
});

for (const colorScheme of ['light', 'dark'] as const) test(`the tour shows a first visitor around, once, ${colorScheme}`, async ({ browser }) => {
  for (const viewport of [{ width: 1136, height: 582 }, { width: 390, height: 844 }]) {
    const page = await (await browser.newContext({ colorScheme, viewport, reducedMotion: 'reduce' })).newPage();
    await page.goto('/');
    const tour = page.getByRole('dialog');
    await check(page);
    await page.getByRole('button', { name: 'Show me' }).click();
    for (let i = 1; i <= 4; i++) {
      await expect(tour).toContainText(`${i} of 4`);
      await expect(tour.getByRole('heading')).toBeFocused();
      await expect(tour).toBeInViewport({ ratio: 1 });
      await check(page);
      await tour.getByRole('button', { name: i < 4 ? 'Next' : 'Done' }).click();
    }
    await expect(tour).toHaveCount(0);
    await page.reload();
    await page.waitForSelector('.app');
    await expect(tour).toHaveCount(0);
    await page.getByRole('button', { name: 'Take the tour' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Take the tour' })).toBeFocused();
  }
});

test('every page has a way back to all the projects', async ({ page }) => {
  for (const path of PAGES) { await open(page, path); await expect(page.getByRole('link', { name: 'Back to GitHub' })).toHaveAttribute('href', 'https://github.com/gbpolson'); }
});
