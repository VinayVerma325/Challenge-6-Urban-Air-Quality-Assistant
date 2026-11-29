/** Pure functions: no DOM, no network, no globals. Everything here is unit tested. */
import { PM25_BREAKPOINTS, SCALES, WHO } from './constants.js';

/**
 * @typedef {import('./constants.js').ScaleKey} ScaleKey
 * @typedef {{ time: string, value: number }} Hour
 * @typedef {{ best: Hour, worst: Hour, steady: boolean }} Insight
 * @typedef {{ time?: string[], us_aqi?: (number|null)[], pm2_5?: (number|null)[] }} Hourly
 */

/**
 * Estimate an India AQI sub-index from PM2.5 (ug/m3) with CPCB breakpoints.
 * The official index uses 24-hour averages; this uses the current value, so it is an estimate.
 * @param {unknown} pm25
 * @returns {number} 0 to 500, or NaN when the input is not a finite number
 */
export function indiaIndex(pm25) {
  if (typeof pm25 !== 'number' || !Number.isFinite(pm25)) return NaN;
  const value = Math.max(0, pm25);
  for (const [cLow, cHigh, iLow, iHigh] of PM25_BREAKPOINTS) {
    if (value <= cHigh) return Math.round(iLow + ((iHigh - iLow) * (value - cLow)) / (cHigh - cLow));
  }
  return 500;
}

/**
 * Current reading on the chosen scale.
 * @param {{pm2_5?: number, us_aqi?: number}} current
 * @param {ScaleKey} scale
 * @returns {number}
 */
export function currentValue(current, scale) {
  return scale === 'india' ? indiaIndex(current.pm2_5) : Math.round(current.us_aqi ?? NaN);
}

/**
 * Index (0 to 5) of the category that contains `value`.
 * @param {ScaleKey} scale
 * @param {number} value
 */
export function categoryIndex(scale, value) {
  return Math.max(
    0,
    SCALES[scale].cats.findIndex((category) => value <= category.max)
  );
}

/**
 * Hourly values on the chosen scale.
 * @param {Hourly} hourly
 * @param {ScaleKey} scale
 * @returns {(number|null)[]}
 */
export function hourlySeries(hourly, scale) {
  return scale === 'india' ? (hourly.pm2_5 || []).map(indiaIndex) : hourly.us_aqi || [];
}

/**
 * "2026-11-27T14:00" to "2 PM". Reads the hour straight from the string, so the
 * result is in the place's own time zone, whatever the viewer's time zone is.
 * @param {string} time
 */
export function hourLabel(time) {
  const hour = Number(time.slice(11, 13));
  return `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;
}

/**
 * The next 24 hours starting at the first hour at or after `currentTime`.
 * Skips missing values and rounds the rest.
 * @param {Hourly} hourly
 * @param {string} currentTime
 * @param {ScaleKey} scale
 * @returns {Hour[]}
 */
export function upcomingHours(hourly, currentTime, scale) {
  const times = hourly.time || [];
  const values = hourlySeries(hourly, scale);
  const start = Math.max(
    0,
    times.findIndex((time) => time >= currentTime)
  );
  /** @type {Hour[]} */
  const hours = [];
  for (let i = start; i < Math.min(start + 24, values.length); i += 1) {
    const reading = values[i];
    if (typeof reading === 'number' && Number.isFinite(reading))
      hours.push({ time: times[i], value: Math.round(reading) });
  }
  return hours;
}

/**
 * Find the cleanest and highest hours. `steady` means the day is too flat to recommend a window.
 * @param {Hour[]} hours
 * @returns {Insight|null}
 */
export function analyseHours(hours) {
  if (hours.length < 4) return null;
  const best = hours.reduce((a, b) => (b.value < a.value ? b : a));
  const worst = hours.reduce((a, b) => (b.value > a.value ? b : a));
  const steady = worst.value - best.value < Math.max(10, worst.value * 0.12);
  return { best, worst, steady };
}

/**
 * Color tone for a pollutant that is `multiple` times its WHO guideline.
 * @param {number} multiple
 */
export function multipleTone(multiple) {
  if (multiple <= 1) return 'good';
  if (multiple <= 2) return 'moderate';
  if (multiple <= 3.5) return 'sensitive';
  if (multiple <= 6) return 'unhealthy';
  return 'very-unhealthy';
}

/**
 * How many times a pollutant is above its WHO guideline.
 * @param {string} key pollutant key, for example 'pm2_5'
 * @param {number} value
 */
export function pollutantMultiple(key, value) {
  return value / WHO[key];
}

/**
 * Three short, specific ideas for today: [commute, at home, outside].
 * @param {number} level category index 0 to 5
 * @param {Insight|null} insight
 * @returns {string[]}
 */
export function routineIdeas(level, insight) {
  const bestHour = insight && !insight.steady ? hourLabel(insight.best.time) : null;
  const commute =
    level >= 3
      ? 'Take the metro or a bus for at least one trip. On a two-wheeler, wear a fitted N95.'
      : 'Try transit or a shared ride for one trip, and walk the short ones.';
  let home = 'Let fresh air in, and skip indoor smoke from candles and incense.';
  if (level >= 2) {
    home = bestHour
      ? `Open windows around ${bestHour}, when the air is cleanest today. Keep them shut at other times.`
      : 'Keep windows shut, run a purifier if you have one, and skip candles and incense.';
  }
  let outside = 'A good day for a walk. Check local advice before longer plans.';
  if (level >= 4)
    outside = 'Move exercise indoors and keep outings short. If you must go out, a fitted N95 or FFP2 helps.';
  else if (level === 3) outside = 'Skip hard outdoor exercise. If you go out, a fitted N95 or FFP2 helps.';
  else if (level === 2) {
    outside = `Keep outdoor effort light${bestHour ? `; ${bestHour} looks best` : ''}, especially for children and older adults.`;
  }
  return [commute, home, outside];
}

/**
 * Display name for a searched place or a BigDataCloud reverse-geocode result.
 * @param {{label?: string, city?: string, locality?: string, localityInfo?: {administrative?: {name?: string}[]}, principalSubdivision?: string, countryName?: string}|null|undefined} place
 */
export function placeLabel(place) {
  if (!place) return 'Your area';
  if (place.label) return place.label;
  const name =
    place.city ||
    place.locality ||
    place.localityInfo?.administrative?.[0]?.name ||
    place.principalSubdivision ||
    'Your area';
  return place.countryName && name !== place.countryName ? `${name}, ${place.countryName}` : name;
}

/**
 * Model time (in the place's zone) as a short local-time string for the viewer.
 * @param {string|undefined} time
 * @param {number|undefined} offsetSeconds
 * @param {string|undefined} timezone
 */
export function formatModelTime(time, offsetSeconds, timezone) {
  if (!time) return '';
  const [datePart = '', timePart = ''] = time.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  const utc = Date.UTC(year, month - 1, day, hour, minute) - (offsetSeconds || 0) * 1000;
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: timezone || undefined
  }).format(new Date(utc));
}

/**
 * India scale for places in the India time zone, US scale elsewhere.
 * @param {string|undefined} timezone
 * @returns {ScaleKey}
 */
export function defaultScale(timezone) {
  return timezone === 'Asia/Kolkata' ? 'india' : 'us';
}

/**
 * Trim, collapse whitespace and cap the length of a search query.
 * @param {unknown} query
 */
export function cleanQuery(query) {
  return String(query ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

/** @param {unknown} value @param {number} limit @returns {value is number} */
const isCoordinate = (value, limit) => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;

/**
 * A geocoding result is usable only if it has a name and valid coordinates.
 * @param {{name?: unknown, latitude?: unknown, longitude?: unknown}|null|undefined} result
 */
export function isUsableResult(result) {
  return (
    Boolean(result) &&
    typeof result?.name === 'string' &&
    result.name.length > 0 &&
    isCoordinate(result.latitude, 90) &&
    isCoordinate(result.longitude, 180)
  );
}

/**
 * Validate a place read from localStorage. Anything unexpected returns null,
 * so tampered or corrupt storage can never reach a network request.
 * @param {unknown} value
 * @returns {{latitude: number, longitude: number, label: string}|null}
 */
export function sanitizePlace(value) {
  if (!value || typeof value !== 'object') return null;
  const place = /** @type {Record<string, unknown>} */ (value);
  if (!isCoordinate(place.latitude, 90) || !isCoordinate(place.longitude, 180)) return null;
  const label = typeof place.label === 'string' ? place.label.replace(/\p{Cc}/gu, '').slice(0, 80) : '';
  return { latitude: place.latitude, longitude: place.longitude, label: label || 'Saved place' };
}

/**
 * Minimum shape the UI relies on from the air-quality response.
 * @param {unknown} payload
 */
export function isValidAirPayload(payload) {
  const current =
    payload && typeof payload === 'object' ? /** @type {Record<string, unknown>} */ (payload).current : null;
  return Boolean(current) && typeof current === 'object';
}
