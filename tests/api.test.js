import test from 'node:test';
import assert from 'node:assert/strict';
import { airURL, fetchJSON, geocodeURL, reverseURL, roundedCoordinates, weatherURL } from '../src/api.js';

test('coordinates are rounded to two decimals', () => {
  assert.deepEqual(roundedCoordinates({ latitude: 28.367891, longitude: 79.4212 }), {
    latitude: 28.37,
    longitude: 79.42
  });
  assert.deepEqual(roundedCoordinates({ latitude: '28.361', longitude: '79.439' }), {
    latitude: 28.36,
    longitude: 79.44
  });
});

test('airURL asks for every pollutant and the hourly outlook', () => {
  const url = airURL(28.37, 79.42);
  assert.equal(url.origin, 'https://air-quality-api.open-meteo.com');
  assert.equal(url.searchParams.get('latitude'), '28.37');
  assert.equal(url.searchParams.get('timezone'), 'auto');
  assert.equal(url.searchParams.get('hourly'), 'us_aqi,pm2_5');
  for (const field of ['us_aqi', 'pm2_5', 'pm10', 'nitrogen_dioxide', 'ozone', 'sulphur_dioxide', 'carbon_monoxide']) {
    assert.ok(url.searchParams.get('current').split(',').includes(field), field);
  }
});

test('weatherURL asks for temperature, humidity and wind', () => {
  const url = weatherURL(28.37, 79.42);
  assert.equal(url.origin, 'https://api.open-meteo.com');
  assert.equal(url.searchParams.get('current'), 'temperature_2m,relative_humidity_2m,wind_speed_10m');
});

test('geocodeURL encodes the query safely', () => {
  const url = geocodeURL('New Delhi & <script>');
  assert.equal(url.origin, 'https://geocoding-api.open-meteo.com');
  assert.equal(url.searchParams.get('name'), 'New Delhi & <script>');
  assert.equal(url.search.includes('<'), false);
  assert.equal(url.searchParams.get('count'), '6');
});

test('reverseURL targets the reverse geocoder', () => {
  const url = reverseURL(28.37, 79.42);
  assert.equal(url.origin, 'https://api.bigdatacloud.net');
  assert.equal(url.searchParams.get('localityLanguage'), 'en');
});

test('fetchJSON returns parsed JSON and sends no cookies or referrer', async () => {
  let seen;
  const fetchFn = async (url, options) => {
    seen = options;
    return { ok: true, json: async () => ({ ok: 1 }) };
  };
  assert.deepEqual(await fetchJSON('https://example.test/', { fetchFn }), { ok: 1 });
  assert.equal(seen.credentials, 'omit');
  assert.equal(seen.referrerPolicy, 'no-referrer');
  assert.ok(seen.signal);
});

test('fetchJSON turns a bad status into a readable error', async () => {
  const fetchFn = async () => ({ ok: false, status: 503, json: async () => ({}) });
  await assert.rejects(fetchJSON('https://example.test/', { fetchFn }), /Request failed \(503\)/);
});

test('fetchJSON gives up after the timeout', async () => {
  const fetchFn = (url, { signal }) =>
    new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    });
  await assert.rejects(fetchJSON('https://example.test/', { fetchFn, timeoutMs: 20 }), /took too long/);
});

test('fetchJSON passes network errors through', async () => {
  const fetchFn = async () => {
    throw new TypeError('network down');
  };
  await assert.rejects(fetchJSON('https://example.test/', { fetchFn }), /network down/);
});
