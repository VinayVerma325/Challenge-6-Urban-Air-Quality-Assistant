import { $ } from '../dom.js';

/** Temperature, humidity and wind, with a plain note on what the wind means for pollution. */
export function renderWeather(weather) {
  const current = weather?.current;
  if (!current) {
    ['#wx-temp', '#wx-humidity', '#wx-wind'].forEach((id) => {
      $(id).textContent = '—';
    });
    $('#wx-note').textContent = 'Weather is unavailable right now. Air data is still current.';
    return;
  }
  const units = weather.current_units || {};
  $('#wx-temp').textContent = `${Math.round(current.temperature_2m)}${units.temperature_2m || '°C'}`;
  $('#wx-humidity').textContent = `${Math.round(current.relative_humidity_2m)}%`;
  $('#wx-wind').textContent = `${Math.round(current.wind_speed_10m)} ${units.wind_speed_10m || 'km/h'}`;
  const wind = current.wind_speed_10m;
  $('#wx-note').textContent =
    wind < 6
      ? 'Light winds: pollution tends to build up near the ground.'
      : wind >= 18
        ? 'Breezy: wind helps spread pollution out.'
        : 'Moderate winds: some mixing of the air.';
}
