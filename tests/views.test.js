import test from 'node:test';
import assert from 'node:assert/strict';
import { setupDom, sleep } from './helpers/dom.js';
import { WEATHER } from './fixtures.js';
import { renderWeather } from '../src/views/weather.js';
import { renderPollutants } from '../src/views/pollutants.js';
import { renderPeaks } from '../src/views/ribbon.js';
import { countTo, renderFailure } from '../src/views/hero.js';

const page = () => setupDom();
const text = (window, selector) => window.document.querySelector(selector).textContent;
const withWind = (speed) => ({ ...WEATHER, current: { ...WEATHER.current, wind_speed_10m: speed } });

test('weather shows values and a note that matches the wind', () => {
  const window = page();
  renderWeather(withWind(3));
  assert.equal(text(window, '#wx-temp'), '24°C');
  assert.match(text(window, '#wx-note'), /Light winds/);
  renderWeather(withWind(25));
  assert.match(text(window, '#wx-note'), /Breezy/);
  renderWeather(withWind(10));
  assert.match(text(window, '#wx-note'), /Moderate winds/);
});

test('missing weather leaves dashes and says so', () => {
  const window = page();
  renderWeather(null);
  assert.equal(text(window, '#wx-temp'), '—');
  assert.match(text(window, '#wx-note'), /unavailable/);
});

test('pollutants skip missing values and compare the rest with WHO', () => {
  const window = page();
  renderPollutants({ pm2_5: 30, pm10: 10, nitrogen_dioxide: undefined, ozone: 28 });
  const rows = [...window.document.querySelectorAll('#pollutant-list li')];
  assert.equal(rows.length, 3);
  assert.match(rows[0].textContent, /2\.0× the WHO guideline/);
  assert.match(rows[1].textContent, /Within the WHO guideline/);
  renderPollutants({ pm2_5: 300 });
  assert.match(window.document.querySelector('#pollutant-list li').textContent, /20× the WHO guideline/);
});

test('peaks: a flat day is called steady, and no data shows nothing', () => {
  const window = page();
  renderPeaks({
    best: { time: '2026-11-27T10:00', value: 100 },
    worst: { time: '2026-11-27T12:00', value: 105 },
    steady: true
  });
  assert.match(text(window, '#chart-insights'), /Steady/);
  renderPeaks(null);
  assert.equal(window.document.querySelector('#chart-insights').children.length, 0);
});

test('the failure state replaces the reading with a clear message', () => {
  const window = page();
  renderFailure(new Error('Request failed (503).'));
  assert.equal(text(window, '#air-status'), 'Data unavailable');
  assert.equal(text(window, '#verdict'), 'Request failed (503).');
  renderFailure({ message: '' });
  assert.match(text(window, '#verdict'), /could not be reached/);
});

test('the count-up animates to the target when motion is allowed', async () => {
  const window = setupDom({ reducedMotion: false });
  const element = window.document.querySelector('#aqi-value');
  countTo(element, 180);
  await sleep(1000);
  assert.equal(element.textContent, '180');
});

test('the count-up jumps straight to the target for reduced motion', () => {
  const window = setupDom({ reducedMotion: true });
  const element = window.document.querySelector('#aqi-value');
  countTo(element, 42);
  assert.equal(element.textContent, '42');
});
