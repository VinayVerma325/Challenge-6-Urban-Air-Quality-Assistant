import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { GEO, WEATHER, makeAir } from './fixtures.js';
import { mockFetch, setupDom, sleep, waitFor } from './helpers/dom.js';
import { VERDICTS } from '../src/constants.js';

let window;
let app;
let calls;
let failAir = false;
const $ = (selector) => window.document.querySelector(selector);
const $$ = (selector) => [...window.document.querySelectorAll(selector)];
const click = (element) => element.dispatchEvent(new window.Event('click', { bubbles: true }));

before(async () => {
  window = setupDom();
  calls = mockFetch({
    'geocoding-api.open-meteo.com': () => GEO,
    'air-quality-api.open-meteo.com': () => (failAir ? 503 : makeAir()),
    'api.open-meteo.com': () => WEATHER,
    'api.bigdatacloud.net': () => ({ city: 'Bareilly', countryName: 'India' })
  });
  const { init } = await import('../src/app.js');
  app = init();
});

after(() => app.dispose());

test('starts in the first-run state with city picks and a skyline', () => {
  assert.equal($('#sky').dataset.state, 'idle');
  assert.ok($$('.pick').length >= 5);
  assert.equal($$('#skyline svg').length, 3);
  assert.equal($('#theme-toggle').getAttribute('aria-pressed'), 'false');
});

test('search suggests only valid places', async () => {
  const input = $('#place-input');
  input.value = 'Bare';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  await sleep(320);
  const items = $$('#place-list li[data-index]');
  assert.equal(items.length, 1);
  assert.match(items[0].textContent, /Bareilly/);
  assert.equal(input.getAttribute('aria-expanded'), 'true');
});

test('choosing a place renders the reading, plan, pollutants and weather', async () => {
  click($('#place-list li[data-index="0"]'));
  await waitFor(() => $('#sky').dataset.state === 'ready');
  assert.equal($('#aqi-value').textContent, '267');
  assert.equal($('#air-status').textContent, 'Poor');
  assert.equal($('#aqi-unit').textContent, 'India AQI');
  assert.equal($('#verdict').textContent, VERDICTS[3]);
  assert.equal($$('#ribbon i').length, 24);
  assert.equal($$('#pollutant-list li').length, 6);
  assert.equal($('#wx-temp').textContent, '24°C');
  assert.equal($('#wx-humidity').textContent, '41%');
  assert.equal($('#wx-wind').textContent, '4 km/h');
  assert.match($$('.routine-text')[1].textContent, /Open windows around \d{1,2} (AM|PM)/);
  assert.match(window.document.title, /Bareilly/);
  assert.match($('#location-message').textContent, /Bareilly/);
  assert.match(window.localStorage.getItem('airkind.place'), /Bareilly/);
});

test('the hourly chart has a matching data table for screen readers', () => {
  const rows = $$('#ribbon-table-body tr');
  assert.equal(rows.length, 24);
  assert.equal(rows[0].cells.length, 3);
  assert.match(rows[0].cells[2].textContent, /Poor|Moderate|Very poor/);
});

test('the tailored plan explains why each step helps, and updates with your choices', () => {
  const items = $$('#tailored li');
  assert.ok(items.length >= 3);
  assert.ok(items.every((item) => item.querySelector('.impact-label')));
  const before = $('#tailored').textContent;
  const chip = $('input[name="ls-household"][value="children"]');
  chip.checked = true;
  chip.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.notEqual($('#tailored').textContent, before);
  assert.match($('#tailored li').textContent, /children/);
  assert.match(window.localStorage.getItem('airkind.lifestyle'), /children/);
});

test('the AI box stays hidden without an endpoint', () => {
  assert.ok($('#ai-panel').hidden);
});

test('requests use rounded coordinates and send no credentials', () => {
  const air = calls.find((call) => call.url.host === 'air-quality-api.open-meteo.com');
  assert.equal(air.url.searchParams.get('latitude'), '28.36');
  assert.equal(air.url.searchParams.get('longitude'), '79.43');
  for (const call of calls) {
    assert.equal(call.options.credentials, 'omit');
    assert.equal(call.options.referrerPolicy, 'no-referrer');
  }
});

test('hovering an hour reads it out, leaving goes back to now', () => {
  const bar = $$('#ribbon i')[5];
  bar.dispatchEvent(new window.Event('pointerover', { bubbles: true }));
  assert.ok($('#ribbon-readout').textContent.includes(bar.dataset.when));
  $('#ribbon').dispatchEvent(new window.Event('pointerleave'));
  assert.match($('#ribbon-readout').textContent, /Now, Poor/);
});

test('switching scale re-renders without a new request', () => {
  const before = calls.length;
  click($('.scale-option[data-scale="us"]'));
  assert.equal($('#aqi-value').textContent, '182');
  assert.equal($('#air-status').textContent, 'Unhealthy');
  assert.equal($('#aqi-unit').textContent, 'US AQI');
  assert.equal(calls.length, before);
  assert.equal($('.scale-option[data-scale="us"]').getAttribute('aria-pressed'), 'true');
  assert.equal($('.scale-option[data-scale="india"]').getAttribute('aria-pressed'), 'false');
  assert.equal(window.localStorage.getItem('airkind.scale'), '"us"');
});

test('plan items are counted and can be reset', () => {
  const [first] = $$('.routine-check');
  first.checked = true;
  first.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.equal($('#plan-progress').textContent, '1 of 3 ideas picked');
  click($('#reset-plan'));
  assert.equal($('#plan-progress').textContent, '0 of 3 ideas picked');
  assert.equal($$('.routine-check').filter((box) => box.checked).length, 0);
});

test('the privacy note opens, closes with Escape, and tracks aria-expanded', () => {
  const help = $('#location-help');
  assert.equal($('#location-info').hidden, true);
  click(help);
  assert.equal($('#location-info').hidden, false);
  assert.equal(help.getAttribute('aria-expanded'), 'true');
  window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal($('#location-info').hidden, true);
  assert.equal(help.getAttribute('aria-expanded'), 'false');
  click(help);
  click(help);
  assert.equal($('#location-info').hidden, true);
});

test('the impact selector marks one option as pressed', () => {
  const options = $$('.impact-option');
  click(options[1]);
  assert.equal($('#impact-value').textContent, 'Carpool');
  assert.equal(options[1].getAttribute('aria-pressed'), 'true');
  assert.equal(options[0].getAttribute('aria-pressed'), 'false');
});

test('theme toggle flips the theme, remembers it and updates its label', () => {
  const button = $('#theme-toggle');
  click(button);
  assert.equal(window.document.documentElement.dataset.theme, 'dark');
  assert.equal(window.localStorage.getItem('airkind.theme'), '"dark"');
  assert.equal(button.getAttribute('aria-label'), 'Switch to light theme');
  assert.equal(button.getAttribute('aria-pressed'), 'true');
  click(button);
  assert.equal(window.document.documentElement.dataset.theme, 'light');
});

test('a failed background refresh keeps the last reading', async () => {
  failAir = true;
  await app.refresh();
  failAir = false;
  assert.equal($('#aqi-value').textContent, '182');
  assert.match($('#location-message').textContent, /Showing the last reading/);
  assert.ok($('#location-banner').classList.contains('has-error'));
});
