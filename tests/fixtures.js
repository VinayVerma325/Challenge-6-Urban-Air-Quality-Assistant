/** Realistic Open-Meteo-shaped payloads for tests. */
export function makeAir({ pm = 110, us = 182, timezone = 'Asia/Kolkata' } = {}) {
  const times = [];
  for (let hour = 14; hour < 24; hour += 1) times.push(`2026-11-27T${String(hour).padStart(2, '0')}:00`);
  for (let hour = 0; hour < 16; hour += 1) times.push(`2026-11-28T${String(hour).padStart(2, '0')}:00`);
  const series = times.map((_, index) => Math.max(3, pm + ((index * 7) % 30) - 15));
  return {
    utc_offset_seconds: 19800,
    timezone,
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

export const WEATHER = {
  current_units: { temperature_2m: '°C', wind_speed_10m: 'km/h' },
  current: { temperature_2m: 24, relative_humidity_2m: 41, wind_speed_10m: 4 }
};

export const GEO = {
  results: [
    { name: 'Bareilly', latitude: 28.36, longitude: 79.43, country: 'India', admin1: 'Uttar Pradesh' },
    { name: 'Broken', latitude: 999, longitude: 0, country: 'Nowhere' }
  ]
};
