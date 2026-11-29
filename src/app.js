/** Airkind orchestrator: state, loading and rendering. Importing this module has no side effects; call `init()`. */
import { REFRESH_MS, SCALES } from './constants.js';
import { airURL, fetchJSON, reverseURL, roundedCoordinates, weatherURL } from './api.js';
import {
  analyseHours,
  categoryIndex,
  currentValue,
  defaultScale,
  formatModelTime,
  hourLabel,
  isValidAirPayload,
  placeLabel,
  routineIdeas,
  sanitizePlace,
  upcomingHours
} from './logic.js';
import { $, $$ } from './dom.js';
import { store } from './store.js';
import { initControls } from './controls.js';
import { requestLocation } from './location.js';
import { initPanel } from './panel.js';
import { initSearch } from './search.js';
import { buildSkyline } from './skyline.js';
import { initTheme } from './theme.js';
import { renderFailure, renderHero } from './views/hero.js';
import { renderRoutine } from './views/plan.js';
import { renderPollutants } from './views/pollutants.js';
import { initRibbonReadout, renderPeaks, renderRibbon } from './views/ribbon.js';
import { setBanner, setLiveStatus, setLoading } from './views/status.js';
import { renderWeather } from './views/weather.js';

const savedScale = store.get('scale');
const state = {
  scale: savedScale === 'india' || savedScale === 'us' ? savedScale : null,
  place: null,
  data: null,
  context: null
};
let panel = null;
let lastPlaceKey = null;
let lastScaleKey = null;

/** Paint everything from `state.data`. Throws if the air data has no usable reading. */
function render() {
  const { air, weather, place } = state.data;
  const current = air.current || {};
  const value = currentValue(current, state.scale);
  if (!Number.isFinite(value)) throw new Error('The air-quality service did not return current air data.');

  const scale = SCALES[state.scale];
  const level = categoryIndex(state.scale, value);
  const category = scale.cats[level];
  const label = placeLabel(place);
  const isNewPlace = $('#sky').dataset.state !== 'ready' || lastPlaceKey !== label;
  const animateData = isNewPlace || lastScaleKey !== state.scale;
  lastPlaceKey = label;
  lastScaleKey = state.scale;

  renderHero({ label, value, scaleKey: state.scale, scaleLabel: scale.label, scaleNote: scale.note, level, category });
  setLiveStatus('Live model');
  $('#location-banner').classList.remove('has-error');
  $('#locate-button').dataset.hasLocation = 'true';
  $('#location-action').textContent = 'Refresh location';
  setBanner(`Showing model estimates for ${label}. Check local alerts for official, street-level guidance.`);

  const modelTime = formatModelTime(current.time, air.utc_offset_seconds, air.timezone);
  $('#data-updated').textContent =
    `${scale.label}, model estimate${modelTime ? `, updated ${modelTime}` : ''}. Not a local sensor reading.`;

  const hours = upcomingHours(air.hourly || {}, current.time, state.scale);
  const insight = analyseHours(hours);
  $('#outlook-lede').textContent =
    insight && !insight.steady
      ? `The cleanest hour is around ${hourLabel(insight.best.time)}, the best time to open windows.`
      : 'The air stays about the same through the day.';
  renderRibbon(hours, insight, state.scale);
  renderPeaks(insight);
  renderPollutants(current);
  renderWeather(weather);
  renderRoutine(routineIdeas(level, insight), level);

  state.context = { level, insight, label, scale: state.scale, value, categoryName: category.name, current, weather };
  panel?.update();
  if (isNewPlace) window.AirkindMotion?.heroIn();
  window.AirkindMotion?.dataIn(animateData);
}

/** Load air, weather and (for device location) a place name, then render. */
async function loadPlace(place, { quiet = false } = {}) {
  state.place = place;
  if (!quiet) {
    setLoading(true);
    setBanner(`Loading air and weather for ${placeLabel(place)}…`);
    if (!state.data) $('#top-city').textContent = `Reading the air in ${placeLabel(place)}…`;
  }
  try {
    const { latitude, longitude } = roundedCoordinates(place);
    const jobs = [fetchJSON(airURL(latitude, longitude)), fetchJSON(weatherURL(latitude, longitude))];
    if (place.needsName) jobs.push(fetchJSON(reverseURL(latitude, longitude)));
    const [air, weather, name] = await Promise.allSettled(jobs);
    if (air.status === 'rejected') throw air.reason;
    if (!isValidAirPayload(air.value)) throw new Error('The air-quality service returned unexpected data.');
    if (!state.scale) state.scale = defaultScale(air.value.timezone);
    state.data = {
      air: air.value,
      weather: weather.status === 'fulfilled' ? weather.value : null,
      place: name?.status === 'fulfilled' ? { ...place, label: placeLabel(name.value) } : place
    };
    render();
  } catch (error) {
    if (quiet && state.data) {
      setBanner('Could not refresh just now. Showing the last reading.', 'error');
    } else {
      setLiveStatus('Unavailable', 'error');
      setBanner('Could not load air data. Check your connection and try again.', 'error');
      renderFailure(error);
    }
  } finally {
    setLoading(false);
  }
}

function onLocationError(message) {
  setLoading(false);
  setLiveStatus('Location needed', 'error');
  setBanner(message, 'error');
}

function onScaleChange(scale) {
  if (scale !== 'india' && scale !== 'us') return;
  state.scale = scale;
  store.set('scale', scale);
  if (state.data) render();
  else
    $$('.scale-option').forEach((option) =>
      option.setAttribute('aria-pressed', String(option.dataset.scale === scale))
    );
}

/**
 * Wire the page and start. Returns handles for tests and cleanup.
 * @returns {{ refresh: () => Promise<void>|undefined, dispose: () => void }}
 */
export function init() {
  initTheme();
  initControls({ onScaleChange });
  initRibbonReadout();
  buildSkyline($('#skyline'));
  panel = initPanel({ getContext: () => state.context });
  const search = initSearch({ onSelect: loadPlace });

  $$('.pick').forEach((button) =>
    button.addEventListener('click', () => search.searchPlaces(button.dataset.city, true))
  );
  $('#locate-button').addEventListener('click', () =>
    requestLocation({
      onStart: () => {
        setLoading(true);
        setBanner('Waiting for your browser to share your location…');
      },
      onPlace: loadPlace,
      onError: onLocationError
    })
  );
  $$('.scale-option').forEach((button) =>
    button.setAttribute('aria-pressed', String(button.dataset.scale === state.scale))
  );

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      ([entry]) => {
        $('#mini').classList.toggle('show', !entry.isIntersecting && Boolean(state.data));
      },
      { threshold: 0 }
    ).observe($('#sky'));
  }

  const savedPlace = sanitizePlace(store.get('place'));
  if (savedPlace) loadPlace(savedPlace);
  else if (navigator.permissions?.query) {
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((permission) => {
        if (permission.state === 'granted') $('#locate-button').click();
      })
      .catch(() => {});
  }

  const refresh = () => (state.place ? loadPlace(state.place, { quiet: true }) : undefined);
  const timer = setInterval(() => {
    if (!document.hidden) refresh();
  }, REFRESH_MS);
  return {
    refresh,
    dispose: () => {
      clearInterval(timer);
      search.dispose();
    }
  };
}
