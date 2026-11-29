/** Open-Meteo and BigDataCloud requests: URL builders plus a hardened fetch. */
import { AIR_API, FETCH_TIMEOUT_MS, GEO_API, PLACE_API, WEATHER_API } from './constants.js';

/**
 * Coordinates are rounded to two decimals (about 1 km) before they leave the device.
 * @param {{latitude: number|string, longitude: number|string}} place
 */
export function roundedCoordinates(place) {
  return {
    latitude: Number(Number(place.latitude).toFixed(2)),
    longitude: Number(Number(place.longitude).toFixed(2))
  };
}

/**
 * @param {string} base
 * @param {Record<string, string|number>} params
 * @returns {URL}
 */
function build(base, params) {
  const url = new URL(base);
  url.search = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])).toString();
  return url;
}

/** @param {number} latitude @param {number} longitude */
export function airURL(latitude, longitude) {
  return build(AIR_API, {
    latitude,
    longitude,
    timezone: 'auto',
    forecast_hours: '26',
    hourly: 'us_aqi,pm2_5',
    current: 'us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide'
  });
}

/** @param {number} latitude @param {number} longitude */
export function weatherURL(latitude, longitude) {
  return build(WEATHER_API, {
    latitude,
    longitude,
    timezone: 'auto',
    current: 'temperature_2m,relative_humidity_2m,wind_speed_10m'
  });
}

/** @param {string} query */
export function geocodeURL(query) {
  return build(GEO_API, { name: query, count: '6', language: 'en', format: 'json' });
}

/** @param {number} latitude @param {number} longitude */
export function reverseURL(latitude, longitude) {
  return build(PLACE_API, { latitude, longitude, localityLanguage: 'en' });
}

/**
 * GET JSON with a timeout. No cookies and no referrer are sent.
 * @param {URL|string} url
 * @param {{timeoutMs?: number, fetchFn?: typeof fetch}} [options]
 * @returns {Promise<any>}
 */
export async function fetchJSON(url, { timeoutMs = FETCH_TIMEOUT_MS, fetchFn = globalThis.fetch } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn(url, {
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer'
    });
    if (!response.ok) throw new Error(`Request failed (${response.status}).`);
    return await response.json();
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw new Error('The request took too long.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
