const AIR_API = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const WEATHER_API = 'https://api.open-meteo.com/v1/forecast';
const GEO_API = 'https://geocoding-api.open-meteo.com/v1/search';
const PLACE_API = 'https://api.bigdatacloud.net/data/reverse-geocode-client';
const REFRESH_MS = 30 * 60 * 1000;

const $ = (selector) => document.querySelector(selector);
const locateButton = $('#locate-button');
const locationAction = $('#location-action');
const locationMessage = $('#location-message');
const placeForm = $('#place-form');
const placeInput = $('#place-input');
const placeList = $('#place-list');
const routineItems = [...document.querySelectorAll('.routine-text')];
const routineChecks = [...document.querySelectorAll('.routine-check')];

/* ---------- Scales ---------- */
const SCALES = {
  us: {
    label: 'US AQI',
    note: 'US AQI as calculated by the air-quality model.',
    cats: [
      { max: 50, name: 'Good', note: 'Air quality is satisfactory on the US AQI scale.', tone: 'good' },
      { max: 100, name: 'Moderate', note: 'Air is generally acceptable; some people may be more sensitive.', tone: 'moderate' },
      { max: 150, name: 'Sensitive groups', note: 'Sensitive groups may want to take extra care outdoors.', tone: 'sensitive' },
      { max: 200, name: 'Unhealthy', note: 'Consider a gentler outdoor plan and follow local advice.', tone: 'unhealthy' },
      { max: 300, name: 'Very unhealthy', note: 'Reduce prolonged outdoor exertion and follow local guidance.', tone: 'very-unhealthy' },
      { max: Infinity, name: 'Hazardous', note: 'Avoid prolonged outdoor exertion and follow local guidance.', tone: 'hazardous' }
    ]
  },
  india: {
    label: 'India AQI (PM2.5)',
    note: 'Estimated from current PM2.5 using CPCB breakpoints. The official index uses 24-hour averages, so it can differ.',
    cats: [
      { max: 50, name: 'Good', note: 'Minimal impact on health.', tone: 'good' },
      { max: 100, name: 'Satisfactory', note: 'May cause minor breathing discomfort to very sensitive people.', tone: 'moderate' },
      { max: 200, name: 'Moderate', note: 'May cause discomfort to people with lung or heart disease, children and older adults.', tone: 'sensitive' },
      { max: 300, name: 'Poor', note: 'May cause breathing discomfort to most people on prolonged exposure.', tone: 'unhealthy' },
      { max: 400, name: 'Very poor', note: 'May cause respiratory illness on prolonged exposure.', tone: 'very-unhealthy' },
      { max: Infinity, name: 'Severe', note: 'Can affect healthy people and seriously affect those with existing conditions.', tone: 'hazardous' }
    ]
  }
};
const TONE_COLOR = { good: '#d5eb9d', moderate: '#ecdc86', sensitive: '#ffc788', unhealthy: '#ffa889', 'very-unhealthy': '#ff9179', hazardous: '#ff8fa1' };
// PM2.5 (µg/m³) to index breakpoints: [concLow, concHigh, indexLow, indexHigh]
const PM25_BREAKPOINTS = [[0, 30, 0, 50], [30, 60, 50, 100], [60, 90, 100, 200], [90, 120, 200, 300], [120, 250, 300, 400], [250, 380, 400, 500]];
const POLLUTANTS = [
  ['pm2_5', 'PM2.5'], ['pm10', 'PM10'], ['nitrogen_dioxide', 'NO₂'],
  ['ozone', 'O₃'], ['sulphur_dioxide', 'SO₂'], ['carbon_monoxide', 'CO']
];

const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(`airkind.${key}`)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(`airkind.${key}`, JSON.stringify(value)); } catch { /* storage unavailable */ } }
};
const state = { scale: store.get('scale'), place: null, data: null };

function indiaIndex(pm25) {
  if (!Number.isFinite(pm25)) return NaN;
  const value = Math.max(0, pm25);
  for (const [cLow, cHigh, iLow, iHigh] of PM25_BREAKPOINTS) {
    if (value <= cHigh) return Math.round(iLow + (iHigh - iLow) * (value - cLow) / (cHigh - cLow));
  }
  return 500;
}
const currentValue = (current) => state.scale === 'india' ? indiaIndex(current.pm2_5) : Math.round(current.us_aqi ?? NaN);
const categoryIndex = (scale, value) => Math.max(0, SCALES[scale].cats.findIndex((category) => value <= category.max));
function hourlySeries(hourly) {
  return state.scale === 'india' ? (hourly.pm2_5 || []).map(indiaIndex) : (hourly.us_aqi || []);
}
function hourLabel(time) {
  const hour = Number(time.slice(11, 13));
  return `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;
}

/* ---------- UI helpers ---------- */
function setBanner(message, status = '') {
  locationMessage.textContent = message;
  const banner = $('#location-banner');
  banner.classList.toggle('has-error', status === 'error');
}

function setLoading(isLoading) {
  locateButton.disabled = isLoading;
  locateButton.classList.toggle('is-loading', isLoading);
  const pill = $('#data-live-pill');
  pill.classList.toggle('loading', isLoading);
  if (isLoading) {
    pill.classList.remove('error');
    pill.querySelector('span').textContent = 'Loading';
    locationAction.textContent = 'Locating…';
  } else {
    locationAction.textContent = locateButton.dataset.hasLocation === 'true' ? 'Refresh location' : 'Use my location';
  }
}

function placeLabel(place) {
  if (!place) return 'Your area';
  if (place.label) return place.label;
  const name = place.city || place.locality || place.localityInfo?.administrative?.[0]?.name || place.principalSubdivision || 'Your area';
  return place.countryName && name !== place.countryName ? `${name}, ${place.countryName}` : name;
}

function formatModelTime(time, offsetSeconds, timezone) {
  if (!time) return '';
  const [datePart, timePart] = time.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  const utc = Date.UTC(year, month - 1, day, hour, minute) - (offsetSeconds || 0) * 1000;
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: timezone || undefined }).format(new Date(utc));
}

/* ---------- Hourly ribbon + insights ---------- */
function upcomingHours(hourly, currentTime) {
  const times = hourly.time || [];
  const values = hourlySeries(hourly);
  const start = Math.max(0, times.findIndex((time) => time >= currentTime));
  const hours = [];
  for (let i = start; i < Math.min(start + 24, values.length); i += 1) {
    if (Number.isFinite(values[i])) hours.push({ time: times[i], value: Math.round(values[i]) });
  }
  return hours;
}

function analyseHours(hours) {
  if (hours.length < 4) return null;
  const best = hours.reduce((a, b) => (b.value < a.value ? b : a));
  const worst = hours.reduce((a, b) => (b.value > a.value ? b : a));
  const steady = worst.value - best.value < Math.max(10, worst.value * .12);
  return { best, worst, steady };
}

let ribbonDefault = null;
function setReadout(when, value, name) {
  const readout = $('#ribbon-readout');
  readout.replaceChildren();
  const strong = document.createElement('b');
  strong.textContent = value;
  readout.append(strong, `${when}, ${name}`);
}
$('#ribbon').addEventListener('pointerover', (event) => {
  const bar = event.target.closest('i');
  if (bar) setReadout(bar.dataset.when, bar.dataset.value, bar.dataset.name);
});
$('#ribbon').addEventListener('pointerleave', () => { if (ribbonDefault) setReadout(...ribbonDefault); });

function renderRibbon(hours, insight) {
  const ribbon = $('#ribbon');
  const axis = $('#ribbon-axis');
  ribbon.replaceChildren();
  axis.replaceChildren();
  if (!hours.length) return;
  const top = Math.max(150, ...hours.map((hour) => hour.value));
  hours.forEach((hour, index) => {
    const bar = document.createElement('i');
    const category = SCALES[state.scale].cats[categoryIndex(state.scale, hour.value)];
    bar.style.setProperty('--v', `${Math.max(4, hour.value / top * 100)}%`);
    bar.style.setProperty('--c', `var(--${category.tone})`);
    bar.style.setProperty('--i', index);
    bar.dataset.when = hourLabel(hour.time);
    bar.dataset.value = hour.value;
    bar.dataset.name = category.name;
    if (insight && !insight.steady && hour === insight.best) bar.classList.add('best');
    ribbon.append(bar);
  });
  const first = hours[0];
  ribbonDefault = ['Now', first.value, SCALES[state.scale].cats[categoryIndex(state.scale, first.value)].name];
  setReadout(...ribbonDefault);
  [0, 6, 12, 18, 23].forEach((index) => {
    const label = document.createElement('span');
    const hour = hours[Math.min(index, hours.length - 1)];
    label.textContent = index === 0 ? 'Now' : hourLabel(hour.time);
    axis.append(label);
  });
}

function renderPeaks(insight) {
  const list = $('#chart-insights');
  list.replaceChildren();
  const add = (term, value, detail) => {
    const group = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = term;
    dd.append(value);
    if (detail) {
      const small = document.createElement('small');
      small.textContent = ` ${detail}`;
      dd.append(small);
    }
    group.append(dt, dd);
    list.append(group);
  };
  if (!insight) return;
  if (insight.steady) { add('Through the day', 'Steady', 'little change expected'); return; }
  add('Cleanest hour', hourLabel(insight.best.time), `level ${insight.best.value}`);
  add('Highest hour', hourLabel(insight.worst.time), `level ${insight.worst.value}`);
}

/* ---------- Pollutants vs WHO guidelines + weather ---------- */
const WHO = { pm2_5: 15, pm10: 45, nitrogen_dioxide: 25, sulphur_dioxide: 40, ozone: 100, carbon_monoxide: 4000 };
const POLLUTANT_NAMES = {
  pm2_5: ['Fine particles', 'PM2.5'], pm10: ['Coarse particles', 'PM10'], nitrogen_dioxide: ['Nitrogen dioxide', 'NO2'],
  ozone: ['Ozone', 'O3'], sulphur_dioxide: ['Sulphur dioxide', 'SO2'], carbon_monoxide: ['Carbon monoxide', 'CO']
};
function multipleTone(multiple) {
  return multiple <= 1 ? 'good' : multiple <= 2 ? 'moderate' : multiple <= 3.5 ? 'sensitive' : multiple <= 6 ? 'unhealthy' : 'very-unhealthy';
}

function renderPollutants(current) {
  const list = $('#pollutant-list');
  list.replaceChildren();
  Object.keys(POLLUTANT_NAMES).forEach((key) => {
    const value = current[key];
    if (!Number.isFinite(value)) return;
    const multiple = value / WHO[key];
    const item = document.createElement('li');
    const top = document.createElement('div');
    top.className = 'p-top';
    const name = document.createElement('span');
    name.className = 'p-name';
    name.append(POLLUTANT_NAMES[key][0]);
    const code = document.createElement('small');
    code.textContent = POLLUTANT_NAMES[key][1];
    name.append(code);
    const amount = document.createElement('span');
    amount.className = 'p-val';
    const bold = document.createElement('b');
    bold.textContent = Math.round(value);
    amount.append(bold, ' µg/m³');
    top.append(name, amount);
    const bar = document.createElement('div');
    bar.className = 'p-bar';
    const fill = document.createElement('i');
    fill.style.setProperty('--w', `${Math.min(multiple / 8, 1) * 100}%`);
    fill.style.setProperty('--c', `var(--${multipleTone(multiple)})`);
    const tick = document.createElement('s');
    tick.style.setProperty('--g', `${100 / 8}%`);
    bar.append(fill, tick);
    const note = document.createElement('p');
    note.className = 'p-note';
    note.textContent = multiple <= 1 ? 'Within the WHO guideline' : `${multiple >= 10 ? Math.round(multiple) : multiple.toFixed(1)}× the WHO guideline`;
    item.append(top, bar, note);
    list.append(item);
  });
}

function renderWeather(weather) {
  const current = weather?.current;
  if (!current) {
    ['#wx-temp', '#wx-humidity', '#wx-wind'].forEach((id) => { $(id).textContent = '—'; });
    $('#wx-note').textContent = 'Weather is unavailable right now. Air data is still current.';
    return;
  }
  const units = weather.current_units || {};
  $('#wx-temp').textContent = `${Math.round(current.temperature_2m)}${units.temperature_2m || '°C'}`;
  $('#wx-humidity').textContent = `${Math.round(current.relative_humidity_2m)}%`;
  $('#wx-wind').textContent = `${Math.round(current.wind_speed_10m)} ${units.wind_speed_10m || 'km/h'}`;
  const wind = current.wind_speed_10m;
  $('#wx-note').textContent = wind < 6
    ? 'Light winds: pollution tends to build up near the ground.'
    : wind >= 18 ? 'Breezy: wind helps spread pollution out.' : 'Moderate winds: some mixing of the air.';
}

/* ---------- Copy driven by live data ---------- */
const VERDICTS = [
  'The air is clean. Open the windows and get outside.',
  'Good enough for most people. Very sensitive lungs may notice it.',
  'Go easy outdoors today, especially with children or older family at home.',
  'Skip hard exercise outside. If you have to go out, wear a mask that seals.',
  'Keep outings short. Close the windows and run a purifier if you have one.',
  'Stay indoors if you can. This air affects everyone.'
];

function routineIdeas(level, insight) {
  const bestHour = insight && !insight.steady ? hourLabel(insight.best.time) : null;
  const commute = level >= 3
    ? 'Take the metro or a bus for at least one trip. On a two-wheeler, wear a fitted N95.'
    : 'Try transit or a shared ride for one trip, and walk the short ones.';
  const home = level >= 2
    ? bestHour ? `Open windows around ${bestHour}, when the air is cleanest today. Keep them shut at other times.` : 'Keep windows shut, run a purifier if you have one, and skip candles and incense.'
    : 'Let fresh air in, and skip indoor smoke from candles and incense.';
  const outside = level >= 4
    ? 'Move exercise indoors and keep outings short. If you must go out, a fitted N95 or FFP2 helps.'
    : level === 3 ? 'Skip hard outdoor exercise. If you go out, a fitted N95 or FFP2 helps.'
    : level === 2 ? `Keep outdoor effort light${bestHour ? `; ${bestHour} looks best` : ''}, especially for children and older adults.`
    : 'A good day for a walk. Check local advice before longer plans.';
  return [commute, home, outside];
}

let shownValue = 0;
function countTo(element, target) {
  if (window.AirkindMotion) { window.AirkindMotion.countTo(element, target); return; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { element.textContent = target; shownValue = target; return; }
  const from = shownValue;
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min((now - start) / 800, 1);
    element.textContent = Math.round(from + (target - from) * (1 - Math.pow(1 - progress, 3)));
    if (progress < 1) requestAnimationFrame(step); else shownValue = target;
  };
  requestAnimationFrame(step);
}

/* ---------- Main render ---------- */
let lastPlaceKey = null;
let lastScaleKey = null;
function render() {
  const data = state.data;
  if (!data) return;
  const { air, weather, place } = data;
  const current = air.current || {};
  const value = currentValue(current);
  if (!Number.isFinite(value)) throw new Error('The air-quality service did not return current air data.');

  const scale = SCALES[state.scale];
  const level = categoryIndex(state.scale, value);
  const category = scale.cats[level];
  const label = placeLabel(place);

  const sky = $('#sky');
  const isNewPlace = sky.dataset.state !== 'ready' || lastPlaceKey !== label;
  const animateData = isNewPlace || lastScaleKey !== state.scale;
  lastPlaceKey = label;
  lastScaleKey = state.scale;
  sky.dataset.tone = category.tone;
  sky.dataset.state = 'ready';
  sky.style.setProperty('--h', Math.min(value / 400, 1).toFixed(3));
  $('#top-city').textContent = label;
  countTo($('#aqi-value'), value);
  $('#air-status').textContent = category.name;
  $('#aqi-unit').textContent = state.scale === 'india' ? 'India AQI' : 'US AQI';
  $('#aqi-value').setAttribute('aria-label', `${scale.label} ${value}, ${category.name}`);
  $('#verdict').textContent = VERDICTS[level];
  $('#air-status-note').textContent = category.note;
  $('#scale-note').textContent = scale.note;
  document.querySelectorAll('.scale-option').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.scale === state.scale)));
  document.title = `${label} air quality ${value}: Airkind`;
  $('#mini-city').textContent = label.split(',')[0];
  $('#mini-aqi').textContent = value;
  $('#mini-status').textContent = category.name;
  $('#mini').style.setProperty('--tc', `var(--${category.tone})`);

  $('#data-live-pill span').textContent = 'Live model';
  $('#data-live-pill').classList.remove('loading', 'error');
  $('#location-banner').classList.remove('has-error');
  locateButton.dataset.hasLocation = 'true';
  locationAction.textContent = 'Refresh location';
  setBanner(`Showing model estimates for ${label}. Check local alerts for official, street-level guidance.`, 'success');

  const modelTime = formatModelTime(current.time, air.utc_offset_seconds, air.timezone);
  $('#data-updated').textContent = `${scale.label}, model estimate${modelTime ? `, updated ${modelTime}` : ''}. Not a local sensor reading.`;

  const hours = upcomingHours(air.hourly || {}, current.time);
  const insight = analyseHours(hours);
  $('#outlook-lede').textContent = insight && !insight.steady
    ? `The cleanest hour is around ${hourLabel(insight.best.time)}, the best time to open windows.`
    : 'The air stays about the same through the day.';
  renderRibbon(hours, insight);
  renderPeaks(insight);
  renderPollutants(current);
  renderWeather(weather);

  const ideas = routineIdeas(level, insight);
  routineItems.forEach((item, index) => { item.textContent = ideas[index]; });
  $('.plan-subtitle').textContent = level >= 2 ? 'Low-emission, air-aware ideas for today.' : 'Easy ways to keep a lighter routine going.';
  if (isNewPlace) window.AirkindMotion?.heroIn();
  window.AirkindMotion?.dataIn(animateData);
}

/* ---------- Data loading ---------- */
async function fetchJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed (${response.status}).`);
  return response.json();
}

function showFailure(error) {
  $('#sky').dataset.state = 'ready';
  $('#data-live-pill').classList.add('error');
  $('#data-live-pill span').textContent = 'Unavailable';
  setBanner('Could not load air data. Check your connection and try again.', 'error');
  $('#air-status').textContent = 'Data unavailable';
  $('#verdict').textContent = error.message || 'The air-data service could not be reached.';
  $('#ribbon').replaceChildren();
  $('#ribbon-axis').replaceChildren();
}

async function loadPlace(place, { quiet = false } = {}) {
  state.place = place;
  if (!quiet) {
    setLoading(true);
    setBanner(`Loading air and weather for ${placeLabel(place)}…`);
    if (!state.data) $('#top-city').textContent = `Reading the air in ${placeLabel(place)}…`;
  }
  try {
    const latitude = Number(Number(place.latitude).toFixed(2));
    const longitude = Number(Number(place.longitude).toFixed(2));
    const airURL = new URL(AIR_API);
    airURL.search = new URLSearchParams({
      latitude, longitude, timezone: 'auto', forecast_hours: '26', hourly: 'us_aqi,pm2_5',
      current: 'us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide'
    });
    const weatherURL = new URL(WEATHER_API);
    weatherURL.search = new URLSearchParams({ latitude, longitude, timezone: 'auto', current: 'temperature_2m,relative_humidity_2m,wind_speed_10m' });
    const jobs = [fetchJSON(airURL), fetchJSON(weatherURL)];
    if (place.needsName) {
      const nameURL = new URL(PLACE_API);
      nameURL.search = new URLSearchParams({ latitude, longitude, localityLanguage: 'en' });
      jobs.push(fetchJSON(nameURL));
    }
    const [air, weather, name] = await Promise.allSettled(jobs);
    if (air.status === 'rejected') throw air.reason;
    if (!state.scale) state.scale = air.value.timezone === 'Asia/Kolkata' ? 'india' : 'us';
    state.data = {
      air: air.value,
      weather: weather.status === 'fulfilled' ? weather.value : null,
      place: name?.status === 'fulfilled' ? { ...place, label: placeLabel(name.value) } : place
    };
    render();
  } catch (error) {
    if (quiet && state.data) setBanner('Could not refresh just now. Showing the last reading.', 'error');
    else showFailure(error);
  } finally {
    setLoading(false);
  }
}

/* ---------- Device location ---------- */
function locationError(error) {
  setLoading(false);
  $('#data-live-pill').classList.add('error');
  $('#data-live-pill span').textContent = 'Location needed';
  let message = 'Location could not be read. Search for a city instead, or check your browser settings.';
  if (error?.code === 1) message = 'Location access is off. Search for a city, or allow location in your browser and tap Locate.';
  if (error?.code === 2) message = 'Your device could not find a location. Search for a city instead.';
  if (error?.code === 3) message = 'Location lookup took too long. Try again, or search for a city.';
  setBanner(message, 'error');
}

function requestLocation() {
  if (!navigator.geolocation) {
    setBanner('This browser does not support location. Search for a city instead.', 'error');
    return;
  }
  setLoading(true);
  setBanner('Waiting for your browser to share your location…');
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => loadPlace({ latitude: coords.latitude, longitude: coords.longitude, needsName: true }),
    locationError,
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }
  );
}

/* ---------- City search (Open-Meteo Geocoding) ---------- */
let searchTimer;
let searchSequence = 0;
let results = [];

function closeList() {
  placeList.hidden = true;
  placeList.replaceChildren();
  placeInput.setAttribute('aria-expanded', 'false');
}

function showMessage(text) {
  placeList.replaceChildren();
  const item = document.createElement('li');
  item.className = 'place-status';
  item.textContent = text;
  placeList.append(item);
  placeList.hidden = false;
}

function chooseResult(result) {
  const region = [result.admin1, result.country].filter(Boolean).join(', ');
  const place = {
    latitude: result.latitude,
    longitude: result.longitude,
    label: region ? `${result.name}, ${result.admin1 || result.country}` : result.name
  };
  store.set('place', place);
  placeInput.value = '';
  closeList();
  loadPlace(place);
}

function showResults(found) {
  results = found;
  if (!found.length) { showMessage('No places found. Try a nearby city or another spelling.'); return; }
  placeList.replaceChildren();
  found.forEach((result, index) => {
    const item = document.createElement('li');
    item.setAttribute('role', 'option');
    item.tabIndex = -1;
    item.dataset.index = index;
    const name = document.createElement('strong');
    name.textContent = result.name;
    const detail = document.createElement('small');
    detail.textContent = [result.admin1, result.country].filter(Boolean).join(', ');
    item.append(name, detail);
    item.addEventListener('click', () => chooseResult(result));
    placeList.append(item);
  });
  placeList.hidden = false;
  placeInput.setAttribute('aria-expanded', 'true');
}

async function searchPlaces(query, pickFirst = false) {
  const sequence = ++searchSequence;
  try {
    const url = new URL(GEO_API);
    url.search = new URLSearchParams({ name: query, count: '6', language: 'en', format: 'json' });
    const json = await fetchJSON(url);
    if (sequence !== searchSequence) return;
    const found = json.results || [];
    if (pickFirst && found.length) chooseResult(found[0]);
    else showResults(found);
  } catch {
    if (sequence === searchSequence) showMessage('City search is unavailable. Check your connection and try again.');
  }
}

placeInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  const query = placeInput.value.trim();
  if (query.length < 2) { searchSequence += 1; closeList(); return; }
  searchTimer = setTimeout(() => searchPlaces(query), 250);
});
placeForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const query = placeInput.value.trim();
  if (query.length < 2) return;
  const first = results[0];
  if (!placeList.hidden && first) chooseResult(first);
  else searchPlaces(query, true);
});
placeInput.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown') { event.preventDefault(); placeList.querySelector('[data-index]')?.focus(); }
  if (event.key === 'Escape') closeList();
});
placeList.addEventListener('keydown', (event) => {
  const items = [...placeList.querySelectorAll('[data-index]')];
  const at = items.indexOf(document.activeElement);
  if (event.key === 'ArrowDown') { event.preventDefault(); items[Math.min(at + 1, items.length - 1)]?.focus(); }
  if (event.key === 'ArrowUp') { event.preventDefault(); if (at <= 0) placeInput.focus(); else items[at - 1].focus(); }
  if (event.key === 'Enter' && at >= 0) { event.preventDefault(); items[at].click(); }
  if (event.key === 'Escape') { closeList(); placeInput.focus(); }
});
document.addEventListener('click', (event) => { if (!placeForm.contains(event.target)) closeList(); });

/* ---------- Other controls ---------- */
locateButton.addEventListener('click', requestLocation);

document.querySelectorAll('.scale-option').forEach((button) => button.addEventListener('click', () => {
  state.scale = button.dataset.scale;
  store.set('scale', state.scale);
  if (state.data) render();
  else document.querySelectorAll('.scale-option').forEach((option) => option.setAttribute('aria-pressed', String(option === button)));
}));

$('#location-help').addEventListener('click', () => {
  const button = $('#location-help');
  const isOpen = button.getAttribute('aria-expanded') === 'true';
  button.setAttribute('aria-expanded', String(!isOpen));
  $('#location-info').hidden = isOpen;
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    $('#location-info').hidden = true;
    $('#location-help').setAttribute('aria-expanded', 'false');
  }
});

routineChecks.forEach((input) => input.addEventListener('change', () => {
  const selected = routineChecks.filter((check) => check.checked).length;
  $('#plan-progress').textContent = `${selected} of 3 idea${selected === 1 ? '' : 's'} picked`;
}));
$('#reset-plan').addEventListener('click', () => {
  routineChecks.forEach((input) => { input.checked = false; });
  $('#plan-progress').textContent = '0 of 3 ideas picked';
});

document.querySelectorAll('.impact-option').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.impact-option').forEach((option) => {
      option.classList.remove('selected');
      option.setAttribute('aria-pressed', 'false');
    });
    button.classList.add('selected');
    button.setAttribute('aria-pressed', 'true');
    $('#impact-value').textContent = button.dataset.impact;
    $('#impact-description').textContent = button.dataset.copy;
  });
});

$('#today-date').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date()).toUpperCase();

/* ---------- Start up ---------- */
document.querySelectorAll('.scale-option').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.scale === state.scale)));
const savedPlace = store.get('place');
if (savedPlace && Number.isFinite(savedPlace.latitude)) {
  loadPlace(savedPlace);
} else if (navigator.permissions?.query) {
  navigator.permissions.query({ name: 'geolocation' }).then((permission) => {
    if (permission.state === 'granted') requestLocation();
  }).catch(() => {});
}
setInterval(() => { if (state.place && !document.hidden) loadPlace(state.place, { quiet: true }); }, REFRESH_MS);

/* ---------- Skyline, quick picks, sticky reading ---------- */
function buildSkyline() {
  const NS = 'http://www.w3.org/2000/svg';
  const make = (seed) => { let s = seed; return () => (s = (s * 48271) % 2147483647) / 2147483647; };
  const rand = make(20261128);
  const windowRand = make(7771);
  const n = (value) => value.toFixed(1);
  [['far', 46, 118, 34, 72, .1], ['mid', 34, 96, 28, 60, .13], ['near', 18, 66, 24, 52, .16]].forEach(([name, minH, maxH, minW, maxW, domeChance]) => {
    let x = -30;
    let d = 'M-30 200';
    const buildings = [];
    while (x < 1630) {
      const width = minW + rand() * (maxW - minW);
      const y = 200 - (minH + rand() * (maxH - minH));
      d += ` L${n(x)} ${n(y)}`;
      const dome = rand() < domeChance;
      if (dome) {
        d += ` Q${n(x + width / 2)} ${n(y - width * .95)} ${n(x + width)} ${n(y)}`;
      } else {
        if (rand() < .28) {
          const mid = x + width / 2;
          d += ` L${n(mid - 2)} ${n(y)} L${n(mid - 2)} ${n(y - 16)} L${n(mid + 2)} ${n(y - 16)} L${n(mid + 2)} ${n(y)}`;
        }
        d += ` L${n(x + width)} ${n(y)}`;
      }
      buildings.push({ x, y, width });
      x += width;
    }
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 1600 200');
    svg.setAttribute('preserveAspectRatio', 'xMidYMax slice');
    svg.setAttribute('class', `sl ${name}`);
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', `${d} L1630 200 Z`);
    svg.append(path);
    if (name !== 'far') {
      const lights = document.createElementNS(NS, 'g');
      lights.setAttribute('class', 'lights');
      let lit = '';
      buildings.forEach((building) => {
        const columns = Math.floor((building.width - 8) / 9);
        const rows = Math.min(5, Math.floor((200 - building.y - 14) / 10));
        for (let row = 0; row < rows; row += 1) {
          for (let column = 0; column < columns; column += 1) {
            if (windowRand() > .34) continue;
            const wx = building.x + 5 + column * 9;
            const wy = building.y + 8 + row * 10;
            if (windowRand() < .07) {
              const rect = document.createElementNS(NS, 'rect');
              rect.setAttribute('class', 'tw');
              rect.setAttribute('x', n(wx)); rect.setAttribute('y', n(wy));
              rect.setAttribute('width', '3.2'); rect.setAttribute('height', '4.4');
              lights.append(rect);
            } else {
              lit += `M${n(wx)} ${n(wy)}h3.2v4.4h-3.2z`;
            }
          }
        }
      });
      const litPath = document.createElementNS(NS, 'path');
      litPath.setAttribute('d', lit);
      lights.append(litPath);
      svg.append(lights);
    }
    $('#skyline').append(svg);
  });
}
buildSkyline();

/* ---------- Theme ---------- */
const root = document.documentElement;
const themeButton = $('#theme-toggle');
function applyTheme(theme) {
  root.dataset.theme = theme;
  themeButton.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  themeButton.setAttribute('aria-pressed', String(theme === 'dark'));
  document.querySelector('meta[name="theme-color"]').setAttribute('content', theme === 'dark' ? '#0d181d' : '#1b3b47');
}
applyTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');
themeButton.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.classList.add('theme-anim');
  applyTheme(next);
  store.set('theme', next);
  window.AirkindMotion?.themeChange(themeButton);
  setTimeout(() => root.classList.remove('theme-anim'), 900);
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (event) => {
  if (!store.get('theme')) applyTheme(event.matches ? 'dark' : 'light');
});

document.querySelectorAll('.pick').forEach((button) => button.addEventListener('click', () => searchPlaces(button.dataset.city, true)));

if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    $('#mini').classList.toggle('show', !entry.isIntersecting && Boolean(state.data));
  }, { threshold: 0 }).observe($('#sky'));
}
