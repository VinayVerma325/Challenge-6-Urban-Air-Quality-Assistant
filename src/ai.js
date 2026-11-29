/** Client for the optional Gemini proxy (see worker/). The API key never reaches the browser. */
import { hourLabel, cleanQuery } from './logic.js';

export const MAX_QUESTION = 300;
export const AI_TIMEOUT_MS = 15000;

/**
 * The proxy URL from <meta name="airkind-ai-endpoint">. Only https URLs are accepted; empty means "not configured".
 * @param {Document} [doc]
 * @returns {string}
 */
export function aiEndpoint(doc = document) {
  const value = doc.querySelector('meta[name="airkind-ai-endpoint"]')?.getAttribute('content')?.trim() ?? '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

/** @param {unknown} value @returns {number|null} */
const num = (value) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 10) / 10 : null);

/**
 * The facts sent to the model. Only numbers and short strings from the page: nothing the visitor typed.
 * @param {{label: string, scale: string, value: number, categoryName: string, current: Record<string, number>, insight: {best: {time: string}, worst: {time: string}, steady: boolean}|null, weather: any}} input
 */
export function buildContext({ label, scale, value, categoryName, current, insight, weather }) {
  const useful = insight && !insight.steady ? insight : null;
  return {
    place: label.slice(0, 80),
    scale,
    value,
    category: categoryName,
    pm25: num(current.pm2_5),
    pm10: num(current.pm10),
    no2: num(current.nitrogen_dioxide),
    o3: num(current.ozone),
    so2: num(current.sulphur_dioxide),
    co: num(current.carbon_monoxide),
    cleanestHour: useful ? hourLabel(useful.best.time) : null,
    highestHour: useful ? hourLabel(useful.worst.time) : null,
    temperatureC: num(weather?.current?.temperature_2m),
    humidity: num(weather?.current?.relative_humidity_2m),
    windKmh: num(weather?.current?.wind_speed_10m)
  };
}

/**
 * Keep the answer as plain text: drop control characters (except newlines) and cap the length.
 * @param {unknown} text
 */
export function sanitizeAnswer(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/[^\P{Cc}\n]/gu, '')
    .trim()
    .slice(0, 1500);
}

/**
 * Ask the proxy a question about today's air.
 * @param {{endpoint: string, question: string, context: object, lifestyle: object, fetchFn?: typeof fetch, timeoutMs?: number}} options
 * @returns {Promise<string>} the answer text
 */
export async function askAirkind({
  endpoint,
  question,
  context,
  lifestyle,
  fetchFn = globalThis.fetch,
  timeoutMs = AI_TIMEOUT_MS
}) {
  const clean = cleanQuery(question).slice(0, MAX_QUESTION);
  if (clean.length < 3) throw new Error('Ask a short question, for example: Is it safe to walk at 5 PM?');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: clean, context, lifestyle }),
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer'
    });
    if (response.status === 429) throw new Error('Too many questions. Please wait a minute and try again.');
    if (!response.ok) throw new Error('The AI assistant is unavailable right now. Your plan above still works.');
    const answer = sanitizeAnswer((await response.json())?.answer);
    if (!answer) throw new Error('The AI assistant did not return an answer. Try asking in other words.');
    return answer;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError')
      throw new Error('The AI assistant took too long. Please try again.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
