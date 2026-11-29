import test from 'node:test';
import assert from 'node:assert/strict';
import { WEATHER, makeAir } from './fixtures.js';
import { mockFetch, setupDom, sleep, waitFor } from './helpers/dom.js';

test('a valid saved city loads on start, and tampered storage is ignored', async () => {
  const { init } = await import('../src/app.js');

  // Tampered: out-of-range latitude must never reach the network.
  let window = setupDom();
  let calls = mockFetch({});
  window.localStorage.setItem(
    'airkind.place',
    JSON.stringify({ latitude: 9999, longitude: 0, label: '<img src=x onerror=alert(1)>' })
  );
  window.localStorage.setItem('airkind.scale', '"<script>"');
  let app = init();
  await sleep(60);
  assert.equal(window.document.querySelector('#sky').dataset.state, 'idle');
  assert.equal(calls.length, 0);
  app.dispose();

  // Valid: loads straight away, label is rendered as text only.
  window = setupDom();
  calls = mockFetch({
    'air-quality-api.open-meteo.com': () => makeAir(),
    'api.open-meteo.com': () => WEATHER
  });
  window.localStorage.setItem(
    'airkind.place',
    JSON.stringify({ latitude: 28.36, longitude: 79.43, label: 'Bareilly <b>x</b>' })
  );
  app = init();
  await waitFor(() => window.document.querySelector('#sky').dataset.state === 'ready');
  assert.equal(window.document.querySelector('#top-city').textContent, 'Bareilly <b>x</b>');
  assert.equal(window.document.querySelector('#top-city b'), null);
  assert.ok(calls.length >= 2);
  app.dispose();
});
