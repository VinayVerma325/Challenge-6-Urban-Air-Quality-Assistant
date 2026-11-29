import { expect, test } from '@playwright/test';
import { loadReading, mockApis } from './helpers.js';

test('first-run screen offers city picks and a skyline', async ({ page }) => {
  await mockApis(page);
  await page.goto('/');
  await expect(page.locator('#sky')).toHaveAttribute('data-state', 'idle');
  await expect(page.locator('.pick')).toHaveCount(7);
  await expect(page.locator('#skyline svg')).toHaveCount(3);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('breathing today');
});

test('picking a city shows the reading, the 24-hour ribbon and the pollutants', async ({ page }) => {
  await loadReading(page);
  await expect(page.locator('#aqi-value')).toHaveText('300');
  await expect(page.locator('#air-status')).toHaveText('Poor');
  await expect(page.locator('#ribbon i')).toHaveCount(24);
  await expect(page.locator('#pollutant-list li')).toHaveCount(6);
  await expect(page.locator('#wx-temp')).toHaveText('22°C');
  await expect(page).toHaveTitle(/Bareilly, Uttar Pradesh air quality 300/);
});

test('hovering an hour reads it out', async ({ page, isMobile }) => {
  test.skip(isMobile, 'hover is a pointer interaction');
  await loadReading(page, { reducedMotion: 'reduce' });
  await page.locator('#ribbon').scrollIntoViewIfNeeded();
  await page.locator('#ribbon i').nth(8).hover();
  await expect(page.locator('#ribbon-readout')).not.toContainText('Now');
});

test('the US scale shows a different number without a new request', async ({ page }) => {
  await loadReading(page);
  let requests = 0;
  page.on('request', (request) => {
    if (request.url().includes('open-meteo')) requests += 1;
  });
  await page.locator('.scale-option[data-scale="us"]').click();
  await expect(page.locator('#aqi-value')).toHaveText('190');
  await expect(page.locator('#aqi-unit')).toHaveText('US AQI');
  expect(requests).toBe(0);
});

test('the theme toggle switches to dark and the choice survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await mockApis(page);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.locator('#theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#theme-toggle')).toHaveAccessibleName('Switch to light theme');
});

test('city search works from the keyboard', async ({ page }) => {
  await mockApis(page);
  await page.goto('/');
  await page.locator('#place-input').fill('Bare');
  await expect(page.locator('#place-list li[data-index]')).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator('#sky')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('#top-city')).toHaveText('Bareilly, Uttar Pradesh');
});

test('the tailored plan reacts to household choices', async ({ page }) => {
  await loadReading(page);
  await page.locator('#personalise').scrollIntoViewIfNeeded();
  const before = await page.locator('#tailored').innerText();
  await page.locator('.chip:has-text("Young children")').click();
  await expect(page.locator('#tailored')).not.toHaveText(before);
  await expect(page.locator('#tailored li').first()).toContainText('children');
  await expect(page.locator('#tailored .impact-label').first()).toBeVisible();
});

test('a saved city loads on the next visit', async ({ page }) => {
  await loadReading(page);
  await page.reload();
  await expect(page.locator('#sky')).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('#top-city')).toHaveText('Bareilly, Uttar Pradesh');
});

test('an API outage shows a clear message', async ({ page }) => {
  await mockApis(page);
  await page.route('**/air-quality-api.open-meteo.com/**', (route) => route.fulfill({ status: 503, body: '{}' }));
  await page.goto('/');
  await page.locator('.pick[data-city="Bareilly"]').click();
  await expect(page.locator('#air-status')).toHaveText('Data unavailable');
  await expect(page.locator('#location-banner')).toHaveClass(/has-error/);
});

test('the strict CSP blocks nothing the app needs, and nothing errors', async ({ page }) => {
  const problems = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  await loadReading(page);
  await page.locator('#theme-toggle').click();
  await page.mouse.wheel(0, 3000);
  await page.waitForTimeout(500);
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => typeof gsap)).toBe('object');
});

test('no horizontal scrolling at this screen size', async ({ page }) => {
  await loadReading(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('reduced motion shows the final state straight away', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await loadReading(page);
  await expect(page.locator('#aqi-value')).toHaveText('300');
  expect(
    await page
      .locator('#ribbon i')
      .first()
      .evaluate((node) => getComputedStyle(node).opacity)
  ).toBe('1');
});
