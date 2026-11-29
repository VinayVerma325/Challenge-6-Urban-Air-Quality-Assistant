import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { loadReading, mockApis } from './helpers.js';

// axe injects its own script, so the page CSP is bypassed for this file only.
// The CSP itself is checked in app.spec.js.
test.use({ bypassCSP: true });

const scan = (page) =>
  new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();

for (const scheme of ['light', 'dark']) {
  test(`first-run screen has no axe violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await mockApis(page);
    await page.goto('/');
    const { violations } = await scan(page);
    expect(violations, JSON.stringify(violations.map((v) => [v.id, v.nodes.map((n) => n.target)]))).toEqual([]);
  });

  test(`reading screen has no axe violations (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await loadReading(page);
    await page.waitForTimeout(400);
    const { violations } = await scan(page);
    expect(violations, JSON.stringify(violations.map((v) => [v.id, v.nodes.map((n) => n.target)]))).toEqual([]);
  });
}
