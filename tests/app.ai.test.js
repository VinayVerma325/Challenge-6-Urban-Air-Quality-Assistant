import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { GEO, WEATHER, makeAir } from './fixtures.js';
import { mockFetch, setupDom, waitFor } from './helpers/dom.js';

const ENDPOINT = 'https://airkind-ai.example.workers.dev/ask';
let window;
let app;
let calls;
let proxy = () => ({ answer: 'Walk at 7 AM and wear an N95.\nKeep windows shut after 4 PM.' });
const $ = (selector) => window.document.querySelector(selector);
const click = (node) => node.dispatchEvent(new window.Event('click', { bubbles: true }));
const submit = () => $('#ask-form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));

before(async () => {
  window = setupDom();
  window.document.querySelector('meta[name="airkind-ai-endpoint"]').setAttribute('content', ENDPOINT);
  calls = mockFetch({
    'geocoding-api.open-meteo.com': () => GEO,
    'air-quality-api.open-meteo.com': () => makeAir(),
    'api.open-meteo.com': () => WEATHER,
    'airkind-ai.example.workers.dev': (url) => proxy(url)
  });
  const { init } = await import('../src/app.js');
  app = init();
});

after(() => app.dispose());

test('the Ask box appears when an endpoint is configured, with suggestions', () => {
  assert.equal($('#ai-panel').hidden, false);
  assert.equal(window.document.querySelectorAll('.ask-chip').length, 3);
});

test('asking before a city is chosen asks for a city', async () => {
  $('#ask-input').value = 'Is it safe to walk?';
  submit();
  await waitFor(() => /Pick a city first/.test($('#ask-answer').textContent));
  assert.ok($('#ask-answer').classList.contains('error'));
  assert.equal(
    calls.some((call) => call.url.host.includes('workers.dev')),
    false
  );
});

test('a suggestion fills the box, and the answer is shown as text paragraphs', async () => {
  window.document
    .querySelector('.pick[data-city="Bareilly"]')
    .dispatchEvent(new window.Event('click', { bubbles: true }));
  await waitFor(() => $('#sky').dataset.state === 'ready');
  click(window.document.querySelector('.ask-chip'));
  assert.equal($('#ask-input').value, 'Is it safe for a morning walk?');
  submit();
  await waitFor(() => $('#ask-answer').querySelectorAll('p').length === 2);
  assert.equal($('#ask-answer').querySelectorAll('p')[0].textContent, 'Walk at 7 AM and wear an N95.');
  assert.equal($('#ask-answer').classList.contains('error'), false);
  const call = calls.find((item) => item.url.host.includes('workers.dev'));
  const body = JSON.parse(call.options.body);
  assert.equal(body.context.value, 267);
  assert.equal(body.context.place, 'Bareilly, Uttar Pradesh');
  assert.equal(body.context.cleanestHour.length > 0, true);
  assert.equal(body.lifestyle.commute, 'bike');
  assert.equal($('#ask-button').disabled, false);
});

test('model output is rendered as text, never as HTML', async () => {
  proxy = () => ({ answer: '<img src=x onerror=alert(1)> <b>bold</b>' });
  $('#ask-input').value = 'Any tips for today?';
  submit();
  await waitFor(() => /bold/.test($('#ask-answer').textContent));
  assert.equal($('#ask-answer').querySelector('img'), null);
  assert.equal($('#ask-answer').querySelector('b'), null);
  assert.match($('#ask-answer').textContent, /<img src=x/);
});

test('a proxy outage is explained without breaking the page', async () => {
  proxy = () => 502;
  $('#ask-input').value = 'Any tips for today?';
  submit();
  await waitFor(() => /unavailable/.test($('#ask-answer').textContent));
  assert.ok($('#ask-answer').classList.contains('error'));
  assert.equal($('#ask-button').disabled, false);
  assert.ok($$tailored() > 0);
});

const $$tailored = () => window.document.querySelectorAll('#tailored li').length;
