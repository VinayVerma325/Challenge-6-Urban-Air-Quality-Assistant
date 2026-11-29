import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { GEO } from './fixtures.js';
import { mockFetch, setupDom, waitFor } from './helpers/dom.js';

let window;
let app;
let airResponse = 503;
const $ = (selector) => window.document.querySelector(selector);
const pick = (city) => $(`.pick[data-city="${city}"]`).dispatchEvent(new window.Event('click', { bubbles: true }));

before(async () => {
  window = setupDom();
  mockFetch({
    'geocoding-api.open-meteo.com': () => GEO,
    'air-quality-api.open-meteo.com': () => airResponse,
    'api.open-meteo.com': () => 500
  });
  const { init } = await import('../src/app.js');
  app = init();
});

after(() => app.dispose());

test('an air-data outage shows a clear message instead of a blank page', async () => {
  pick('Delhi');
  await waitFor(() => $('#sky').dataset.state === 'ready');
  assert.equal($('#air-status').textContent, 'Data unavailable');
  assert.match($('#verdict').textContent, /Request failed \(503\)/);
  assert.equal($('#data-live-pill span').textContent, 'Unavailable');
  assert.ok($('#location-banner').classList.contains('has-error'));
  assert.equal($('#ribbon').children.length, 0);
});

test('an unexpected response shape is rejected', async () => {
  airResponse = {};
  pick('Patna');
  await waitFor(() => /unexpected data/.test($('#verdict').textContent));
  assert.equal($('#air-status').textContent, 'Data unavailable');
});
