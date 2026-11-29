import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { aiEndpoint, askAirkind, buildContext, sanitizeAnswer } from '../src/ai.js';
import { DEFAULT_LIFESTYLE } from '../src/lifestyle.js';

const docWith = (content) => new JSDOM(`<meta name="airkind-ai-endpoint" content="${content}">`).window.document;
const context = buildContext({
  label: 'Bareilly, Uttar Pradesh',
  scale: 'india',
  value: 267,
  categoryName: 'Poor',
  current: { pm2_5: 110.44, pm10: 196.2, nitrogen_dioxide: 38, ozone: 28, sulphur_dioxide: 9, carbon_monoxide: 700 },
  insight: { best: { time: '2026-11-28T07:00' }, worst: { time: '2026-11-27T21:00' }, steady: false },
  weather: { current: { temperature_2m: 24, relative_humidity_2m: 41, wind_speed_10m: 4 } }
});

test('aiEndpoint accepts only https URLs and treats empty as not configured', () => {
  assert.equal(
    aiEndpoint(docWith('https://airkind-ai.example.workers.dev/ask')),
    'https://airkind-ai.example.workers.dev/ask'
  );
  for (const bad of ['', 'http://insecure.example.com', 'javascript:alert(1)', 'not a url', '//x.test'])
    assert.equal(aiEndpoint(docWith(bad)), '', bad);
  assert.equal(aiEndpoint(new JSDOM('<p>no meta</p>').window.document), '');
});

test('buildContext sends readings only, rounded, with null for missing values', () => {
  assert.equal(context.place, 'Bareilly, Uttar Pradesh');
  assert.equal(context.pm25, 110.4);
  assert.equal(context.cleanestHour, '7 AM');
  assert.equal(context.highestHour, '9 PM');
  assert.equal(context.windKmh, 4);
  const sparse = buildContext({
    label: 'X',
    scale: 'us',
    value: 50,
    categoryName: 'Good',
    current: {},
    insight: null,
    weather: null
  });
  assert.equal(sparse.pm25, null);
  assert.equal(sparse.cleanestHour, null);
  assert.equal(sparse.temperatureC, null);
});

test('sanitizeAnswer strips control characters, keeps newlines and caps the length', () => {
  assert.equal(sanitizeAnswer('  Hello\u0007 world\nSecond line \u0000 '), 'Hello world\nSecond line');
  assert.equal(sanitizeAnswer(42), '');
  assert.equal(sanitizeAnswer('x'.repeat(3000)).length, 1500);
});

const ok = (answer) => async () => ({ ok: true, status: 200, json: async () => ({ answer }) });
const args = (fetchFn, extra = {}) => ({
  endpoint: 'https://p.test/ask',
  question: 'Is it safe for a walk?',
  context,
  lifestyle: DEFAULT_LIFESTYLE,
  fetchFn,
  ...extra
});

test('askAirkind posts the question, context and lifestyle and returns clean text', async () => {
  let seen;
  const fetchFn = async (url, options) => {
    seen = { url, options };
    return ok('Walk at 7 AM.\u0000')();
  };
  assert.equal(await askAirkind(args(fetchFn)), 'Walk at 7 AM.');
  assert.equal(seen.url, 'https://p.test/ask');
  assert.equal(seen.options.method, 'POST');
  assert.equal(seen.options.credentials, 'omit');
  const body = JSON.parse(seen.options.body);
  assert.equal(body.question, 'Is it safe for a walk?');
  assert.equal(body.context.value, 267);
  assert.deepEqual(body.lifestyle, DEFAULT_LIFESTYLE);
});

test('askAirkind rejects empty questions before any request', async () => {
  let called = false;
  await assert.rejects(
    askAirkind(
      args(
        async () => {
          called = true;
        },
        { question: ' a ' }
      )
    ),
    /short question/
  );
  assert.equal(called, false);
});

test('askAirkind caps very long questions', async () => {
  let body;
  await askAirkind(
    args(
      async (url, options) => {
        body = JSON.parse(options.body);
        return ok('ok')();
      },
      { question: 'a '.repeat(500) }
    )
  );
  assert.ok(body.question.length <= 300);
});

test('askAirkind explains rate limits, outages and empty answers', async () => {
  await assert.rejects(
    askAirkind(args(async () => ({ ok: false, status: 429, json: async () => ({}) }))),
    /Too many questions/
  );
  await assert.rejects(
    askAirkind(args(async () => ({ ok: false, status: 502, json: async () => ({}) }))),
    /unavailable/
  );
  await assert.rejects(askAirkind(args(ok('   '))), /did not return an answer/);
});

test('askAirkind times out', async () => {
  const fetchFn = (url, { signal }) =>
    new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    });
  await assert.rejects(askAirkind(args(fetchFn, { timeoutMs: 20 })), /took too long/);
});

test('askAirkind passes network errors through', async () => {
  await assert.rejects(
    askAirkind(
      args(async () => {
        throw new TypeError('offline');
      })
    ),
    /offline/
  );
});
