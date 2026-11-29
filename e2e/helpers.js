/** Shared helpers for the browser tests: realistic Open-Meteo payloads and network mocks. */

export function airPayload({ pm = 120, us = 190 } = {}) {
  const times = [];
  for (let hour = 14; hour < 24; hour += 1) times.push(`2026-11-27T${String(hour).padStart(2, '0')}:00`);
  for (let hour = 0; hour < 16; hour += 1) times.push(`2026-11-28T${String(hour).padStart(2, '0')}:00`);
  const series = times.map((_, index) => Math.max(3, pm + ((index * 7) % 30) - 15));
  return {
    utc_offset_seconds: 19800,
    timezone: 'Asia/Kolkata',
    current: {
      time: '2026-11-27T14:00',
      us_aqi: us,
      pm2_5: pm,
      pm10: pm * 1.6,
      nitrogen_dioxide: 38,
      ozone: 28,
      sulphur_dioxide: 9,
      carbon_monoxide: 700
    },
    hourly: { time: times, us_aqi: series.map((value) => Math.round(value * 2.2)), pm2_5: series }
  };
}

const WEATHER = {
  current_units: { temperature_2m: '°C', wind_speed_10m: 'km/h' },
  current: { temperature_2m: 22, relative_humidity_2m: 48, wind_speed_10m: 5 }
};

const GEO = {
  results: [{ name: 'Bareilly', latitude: 28.36, longitude: 79.43, country: 'India', admin1: 'Uttar Pradesh' }]
};

/** Route every external API to a fixture so tests are fast and offline. */
export async function mockApis(page, options = {}) {
  await page.route('**/air-quality-api.open-meteo.com/**', (route) => route.fulfill({ json: airPayload(options) }));
  await page.route('**/api.open-meteo.com/**', (route) => route.fulfill({ json: WEATHER }));
  await page.route('**/geocoding-api.open-meteo.com/**', (route) => route.fulfill({ json: GEO }));
  await page.route('**/api.bigdatacloud.net/**', (route) =>
    route.fulfill({ json: { city: 'Bareilly', countryName: 'India' } })
  );
}

export async function loadReading(page, options) {
  await mockApis(page, options);
  await page.goto('/');
  await page.locator('.pick[data-city="Bareilly"]').click();
  await page.locator('#sky[data-state="ready"]').waitFor();
}
