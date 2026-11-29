import { expect, test } from '@playwright/test';
import { mockApis } from './helpers.js';

const ENDPOINT = 'https://airkind-ai.test.workers.dev/ask';

async function openWithAi(page, handler) {
  await mockApis(page);
  // Serve index.html with the AI endpoint switched on, the way a deployer would.
  await page.route('**/', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      'name="airkind-ai-endpoint" content=""',
      `name="airkind-ai-endpoint" content="${ENDPOINT}"`
    );
    await route.fulfill({ response, body });
  });
  await page.route(ENDPOINT, handler);
  await page.goto('/');
  await page.locator('.pick[data-city="Bareilly"]').click();
  await page.locator('#sky[data-state="ready"]').waitFor();
}

test('Ask Airkind sends today’s readings and shows the answer', async ({ page }) => {
  let sent;
  await openWithAi(page, async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({
      json: { answer: 'Walk around 7 AM and wear an N95.' },
      headers: { 'access-control-allow-origin': '*' }
    });
  });
  await page.locator('#ask-input').scrollIntoViewIfNeeded();
  await page.locator('#ask-input').fill('Can my daughter play outside at 5 PM?');
  await page.locator('#ask-button').click();
  await expect(page.locator('#ask-answer')).toContainText('Walk around 7 AM');
  expect(sent.context.value).toBe(300);
  expect(sent.question).toBe('Can my daughter play outside at 5 PM?');
  expect(Object.keys(sent).sort()).toEqual(['context', 'lifestyle', 'question']);
});

test('a failing proxy leaves the rest of the page working', async ({ page }) => {
  await openWithAi(page, (route) =>
    route.fulfill({ status: 502, json: { error: 'x' }, headers: { 'access-control-allow-origin': '*' } })
  );
  await page.locator('#ask-input').fill('Any tips for today?');
  await page.locator('#ask-button').click();
  await expect(page.locator('#ask-answer')).toContainText('unavailable');
  await expect(page.locator('#tailored li').first()).toBeVisible();
});
