import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { GEO, WEATHER, makeAir } from './fixtures.js';
import { mockFetch, setupDom, sleep, waitFor } from './helpers/dom.js';

let window;
let app;
let geo = () => GEO;
const $ = (selector) => window.document.querySelector(selector);
const $$ = (selector) => [...window.document.querySelectorAll(selector)];
const type = async (text) => {
  const input = $('#place-input');
  input.value = text;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  await sleep(320);
};
const key = (target, name) =>
  target.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

before(async () => {
  window = setupDom();
  mockFetch({
    'geocoding-api.open-meteo.com': () => geo(),
    'air-quality-api.open-meteo.com': () => makeAir(),
    'api.open-meteo.com': () => WEATHER
  });
  const { init } = await import('../src/app.js');
  app = init();
});

after(() => app.dispose());

test('one-letter queries do not search and keep the list closed', async () => {
  await type('B');
  assert.equal($('#place-list').hidden, true);
});

test('arrow keys move through suggestions and Escape closes them', async () => {
  geo = () => ({
    results: [
      GEO.results[0],
      { name: 'Bareilly Cantt', latitude: 28.34, longitude: 79.4, country: 'India', admin1: 'Uttar Pradesh' }
    ]
  });
  await type('Bare');
  const items = $$('#place-list li[data-index]');
  assert.equal(items.length, 2);
  key($('#place-input'), 'ArrowDown');
  assert.equal(window.document.activeElement, items[0]);
  key($('#place-list'), 'ArrowDown');
  assert.equal(window.document.activeElement, items[1]);
  key($('#place-list'), 'ArrowUp');
  assert.equal(window.document.activeElement, items[0]);
  key($('#place-list'), 'ArrowUp');
  assert.equal(window.document.activeElement, $('#place-input'));
  key($('#place-input'), 'Escape');
  assert.equal($('#place-list').hidden, true);
  assert.equal($('#place-input').getAttribute('aria-expanded'), 'false');
});

test('Enter on a focused suggestion loads that place', async () => {
  await type('Bare');
  const items = $$('#place-list li[data-index]');
  items[1].focus();
  key($('#place-list'), 'Enter');
  await waitFor(() => $('#sky').dataset.state === 'ready');
  assert.equal($('#top-city').textContent, 'Bareilly Cantt, Uttar Pradesh');
  assert.equal($('#place-input').value, '');
});

test('Escape inside the list closes it and returns focus to the box', async () => {
  await type('Bare');
  $$('#place-list li[data-index]')[0].focus();
  key($('#place-list'), 'Escape');
  assert.equal($('#place-list').hidden, true);
  assert.equal(window.document.activeElement, $('#place-input'));
});

test('clicking elsewhere closes the list', async () => {
  await type('Bare');
  assert.equal($('#place-list').hidden, false);
  window.document.body.dispatchEvent(new window.Event('click', { bubbles: true }));
  assert.equal($('#place-list').hidden, true);
});

test('submitting the form picks the first suggestion, or searches when none is open', async () => {
  await type('Bare');
  $('#place-form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await waitFor(() => $('#top-city').textContent === 'Bareilly, Uttar Pradesh');
  geo = () => ({
    results: [{ name: 'Lucknow', latitude: 26.85, longitude: 80.95, country: 'India', admin1: 'Uttar Pradesh' }]
  });
  $('#place-input').value = 'Lucknow';
  $('#place-form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await waitFor(() => $('#top-city').textContent === 'Lucknow, Uttar Pradesh');
});

test('an empty submit does nothing', () => {
  $('#place-input').value = ' ';
  assert.doesNotThrow(() =>
    $('#place-form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  );
});

test('no matches and a failing search both explain themselves', async () => {
  geo = () => ({ results: [] });
  await type('Zzzzz');
  assert.match($('#place-list').textContent, /No places found/);
  geo = () => 500;
  await type('Delhi');
  assert.match($('#place-list').textContent, /City search is unavailable/);
});

test('a place without a region falls back to the country', async () => {
  geo = () => ({ results: [{ name: 'Monaco', latitude: 43.7, longitude: 7.4, country: 'Monaco' }] });
  await type('Mon');
  $$('#place-list li[data-index]')[0].dispatchEvent(new window.Event('click', { bubbles: true }));
  await waitFor(() => $('#top-city').textContent === 'Monaco, Monaco');
});
