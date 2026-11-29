import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyseHours,
  categoryIndex,
  cleanQuery,
  currentValue,
  defaultScale,
  formatModelTime,
  hourLabel,
  hourlySeries,
  indiaIndex,
  isUsableResult,
  isValidAirPayload,
  multipleTone,
  placeLabel,
  pollutantMultiple,
  routineIdeas,
  sanitizePlace,
  upcomingHours
} from '../src/logic.js';
import { makeAir } from './fixtures.js';

test('indiaIndex follows the CPCB PM2.5 breakpoints', () => {
  const table = [
    [0, 0],
    [15, 25],
    [30, 50],
    [45, 75],
    [60, 100],
    [75, 150],
    [90, 200],
    [105, 250],
    [120, 300],
    [185, 350],
    [250, 400],
    [315, 450],
    [380, 500]
  ];
  for (const [pm, expected] of table) assert.equal(indiaIndex(pm), expected, `PM2.5 ${pm}`);
});

test('indiaIndex clamps and rejects bad input', () => {
  assert.equal(indiaIndex(999), 500);
  assert.equal(indiaIndex(-5), 0);
  for (const bad of [NaN, undefined, null, '12', Infinity]) assert.ok(Number.isNaN(indiaIndex(bad)), String(bad));
});

test('categoryIndex uses inclusive upper bounds on the US scale', () => {
  const cases = [
    [0, 0],
    [50, 0],
    [51, 1],
    [100, 1],
    [101, 2],
    [150, 2],
    [151, 3],
    [200, 3],
    [201, 4],
    [300, 4],
    [301, 5],
    [999, 5]
  ];
  for (const [value, expected] of cases) assert.equal(categoryIndex('us', value), expected, `US ${value}`);
});

test('categoryIndex uses the CPCB bands on the India scale', () => {
  const cases = [
    [50, 0],
    [51, 1],
    [100, 1],
    [200, 2],
    [201, 3],
    [300, 3],
    [400, 4],
    [401, 5]
  ];
  for (const [value, expected] of cases) assert.equal(categoryIndex('india', value), expected, `India ${value}`);
});

test('currentValue reads the right field for each scale', () => {
  const current = { us_aqi: 181.6, pm2_5: 110.4 };
  assert.equal(currentValue(current, 'us'), 182);
  assert.equal(currentValue(current, 'india'), 268);
  assert.ok(Number.isNaN(currentValue({}, 'us')));
  assert.ok(Number.isNaN(currentValue({}, 'india')));
});

test('hourLabel handles midnight, noon and evening', () => {
  const label = (hour) => hourLabel(`2026-11-27T${String(hour).padStart(2, '0')}:00`);
  assert.deepEqual([0, 1, 11, 12, 13, 23].map(label), ['12 AM', '1 AM', '11 AM', '12 PM', '1 PM', '11 PM']);
});

test('hourlySeries picks the series for the scale', () => {
  const air = makeAir();
  assert.equal(hourlySeries(air.hourly, 'us'), air.hourly.us_aqi);
  assert.equal(hourlySeries(air.hourly, 'india').length, air.hourly.pm2_5.length);
  assert.deepEqual(hourlySeries({}, 'us'), []);
  assert.deepEqual(hourlySeries({}, 'india'), []);
});

test('upcomingHours starts at the current hour and returns at most 24 rounded values', () => {
  const air = makeAir();
  const hours = upcomingHours(air.hourly, air.current.time, 'us');
  assert.equal(hours.length, 24);
  assert.equal(hours[0].time, '2026-11-27T14:00');
  assert.ok(hours.every((hour) => Number.isInteger(hour.value)));
});

test('upcomingHours skips missing values and starts later when the current time is later', () => {
  const hourly = { time: ['2026-11-27T10:00', '2026-11-27T11:00', '2026-11-27T12:00'], us_aqi: [50, null, 70] };
  const hours = upcomingHours(hourly, '2026-11-27T11:00', 'us');
  assert.deepEqual(hours, [{ time: '2026-11-27T12:00', value: 70 }]);
});

test('analyseHours finds the cleanest and highest hour', () => {
  const hours = [300, 280, 150, 200, 320, 310].map((value, index) => ({ time: `2026-11-27T${10 + index}:00`, value }));
  const insight = analyseHours(hours);
  assert.equal(insight.best.value, 150);
  assert.equal(insight.worst.value, 320);
  assert.equal(insight.steady, false);
});

test('analyseHours calls a flat day steady and needs at least four hours', () => {
  const flat = [200, 205, 198, 202, 201].map((value, index) => ({ time: `2026-11-27T${10 + index}:00`, value }));
  assert.equal(analyseHours(flat).steady, true);
  assert.equal(analyseHours(flat.slice(0, 3)), null);
});

test('multipleTone grows with the multiple of the WHO guideline', () => {
  const tones = [0.5, 1, 1.5, 2, 3, 3.5, 5, 6, 7.4].map(multipleTone);
  assert.deepEqual(tones, [
    'good',
    'good',
    'moderate',
    'moderate',
    'sensitive',
    'sensitive',
    'unhealthy',
    'unhealthy',
    'very-unhealthy'
  ]);
});

test('pollutantMultiple divides by the WHO 24-hour guideline', () => {
  assert.equal(pollutantMultiple('pm2_5', 30), 2);
  assert.equal(pollutantMultiple('carbon_monoxide', 2000), 0.5);
});

test('routineIdeas escalate with the level', () => {
  const calm = routineIdeas(0, null).join(' ');
  const severe = routineIdeas(5, null).join(' ');
  assert.doesNotMatch(calm, /N95/);
  assert.match(severe, /N95/);
  assert.match(routineIdeas(3, null)[0], /N95/);
});

test('routineIdeas names the cleanest hour only when the day is not steady', () => {
  const insight = { best: { time: '2026-11-28T07:00' }, steady: false };
  assert.match(routineIdeas(3, insight)[1], /7 AM/);
  assert.match(routineIdeas(2, insight)[2], /7 AM looks best/);
  const steady = { best: { time: '2026-11-28T07:00' }, steady: true };
  assert.doesNotMatch(routineIdeas(3, steady)[1], /7 AM/);
});

test('placeLabel prefers a label, then city and country', () => {
  assert.equal(placeLabel(null), 'Your area');
  assert.equal(placeLabel({ label: 'Bareilly, Uttar Pradesh' }), 'Bareilly, Uttar Pradesh');
  assert.equal(placeLabel({ city: 'Bareilly', countryName: 'India' }), 'Bareilly, India');
  assert.equal(placeLabel({ city: 'India', countryName: 'India' }), 'India');
  assert.equal(placeLabel({}), 'Your area');
});

test('formatModelTime returns a clock time and handles empty input', () => {
  assert.equal(formatModelTime('', 0, 'UTC'), '');
  assert.match(formatModelTime('2026-11-27T14:00', 19800, 'Asia/Kolkata'), /\d{1,2}:\d{2}/);
});

test('defaultScale is India only for the India time zone', () => {
  assert.equal(defaultScale('Asia/Kolkata'), 'india');
  assert.equal(defaultScale('Europe/London'), 'us');
  assert.equal(defaultScale(undefined), 'us');
});

test('cleanQuery trims, collapses spaces and caps the length', () => {
  assert.equal(cleanQuery('  New   Delhi  '), 'New Delhi');
  assert.equal(cleanQuery(null), '');
  assert.equal(cleanQuery('x'.repeat(200)).length, 80);
});

test('isUsableResult rejects missing names and out-of-range coordinates', () => {
  assert.equal(isUsableResult({ name: 'Bareilly', latitude: 28.36, longitude: 79.43 }), true);
  for (const bad of [
    null,
    {},
    { name: '', latitude: 1, longitude: 1 },
    { name: 'X', latitude: 91, longitude: 0 },
    { name: 'X', latitude: 0, longitude: 181 },
    { name: 'X', latitude: '1', longitude: 1 }
  ]) {
    assert.equal(isUsableResult(bad), false);
  }
});

test('sanitizePlace accepts a good place and rejects tampered storage', () => {
  assert.deepEqual(sanitizePlace({ latitude: 28.36, longitude: 79.43, label: 'Bareilly' }), {
    latitude: 28.36,
    longitude: 79.43,
    label: 'Bareilly'
  });
  assert.equal(sanitizePlace({ latitude: 28.36, longitude: 79.43 }).label, 'Saved place');
  assert.equal(sanitizePlace({ latitude: 28.36, longitude: 79.43, label: 'A\u0000B\nC' }).label, 'ABC');
  assert.equal(sanitizePlace({ latitude: 28, longitude: 79, label: 'x'.repeat(300) }).label.length, 80);
  for (const bad of [
    null,
    'text',
    5,
    {},
    { latitude: 'a', longitude: 1 },
    { latitude: 100, longitude: 0 },
    { latitude: NaN, longitude: 0 }
  ]) {
    assert.equal(sanitizePlace(bad), null);
  }
});

test('isValidAirPayload needs a current object', () => {
  assert.equal(isValidAirPayload(makeAir()), true);
  for (const bad of [null, undefined, 'x', {}, { current: null }, { current: 5 }])
    assert.equal(isValidAirPayload(bad), false);
});
