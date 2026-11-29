import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { WEATHER, makeAir } from './fixtures.js';
import { mockFetch, setupDom, waitFor } from './helpers/dom.js';

let window;
let app;
let calls;
let mode = 'granted';
const $ = (selector) => window.document.querySelector(selector);

before(async () => {
  window = setupDom({
    geolocation: {
      getCurrentPosition: (onSuccess, onError) => {
        if (mode === 'granted') onSuccess({ coords: { latitude: 28.3712, longitude: 79.4187 } });
        else onError({ code: 1 });
      }
    }
  });
  calls = mockFetch({
    'air-quality-api.open-meteo.com': () => makeAir(),
    'api.open-meteo.com': () => WEATHER,
    'api.bigdatacloud.net': () => ({ city: 'Bareilly', countryName: 'India' })
  });
  const { init } = await import('../src/app.js');
  app = init();
});

after(() => app.dispose());

test('device location names the place and is never saved', async () => {
  $('#locate-button').dispatchEvent(new window.Event('click', { bubbles: true }));
  await waitFor(() => $('#sky').dataset.state === 'ready');
  assert.match($('#location-message').textContent, /Bareilly, India/);
  const reverse = calls.find((call) => call.url.host === 'api.bigdatacloud.net');
  assert.equal(reverse.url.searchParams.get('latitude'), '28.37');
  assert.equal(reverse.url.searchParams.get('longitude'), '79.42');
  assert.equal(window.localStorage.getItem('airkind.place'), null);
  assert.equal($('#location-action').textContent, 'Refresh location');
});

test('denied location explains what to do next', async () => {
  mode = 'denied';
  $('#locate-button').dispatchEvent(new window.Event('click', { bubbles: true }));
  await waitFor(() => /Location access is off/.test($('#location-message').textContent));
  assert.equal($('#data-live-pill span').textContent, 'Location needed');
  assert.ok($('#location-banner').classList.contains('has-error'));
});
