import { VERDICTS } from '../constants.js';
import { $, $$ } from '../dom.js';

let shownValue = 0;

/** Count the big reading to its new value (GSAP when loaded, a small fallback otherwise). */
export function countTo(element, target) {
  if (window.AirkindMotion) {
    window.AirkindMotion.countTo(element, target);
    return;
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    element.textContent = target;
    shownValue = target;
    return;
  }
  const from = shownValue;
  let start = null;
  const step = (now) => {
    start ??= now;
    const progress = Math.min((now - start) / 800, 1);
    element.textContent = Math.round(from + (target - from) * (1 - (1 - progress) ** 3));
    if (progress < 1) requestAnimationFrame(step);
    else shownValue = target;
  };
  requestAnimationFrame(step);
}

/**
 * Paint the hero from a reading: sky tone and haze, the number, the verdict and the sticky mini bar.
 * @param {{label: string, value: number, scaleKey: string, scaleLabel: string, scaleNote: string, level: number, category: {name: string, note: string, tone: string}}} reading
 */
export function renderHero({ label, value, scaleKey, scaleLabel, scaleNote, level, category }) {
  const sky = $('#sky');
  sky.dataset.tone = category.tone;
  sky.dataset.state = 'ready';
  sky.style.setProperty('--h', Math.min(value / 400, 1).toFixed(3));
  $('#top-city').textContent = label;
  countTo($('#aqi-value'), value);
  $('#aqi-value').setAttribute('aria-label', `${scaleLabel} ${value}, ${category.name}`);
  $('#air-status').textContent = category.name;
  $('#aqi-unit').textContent = scaleKey === 'india' ? 'India AQI' : 'US AQI';
  $('#verdict').textContent = VERDICTS[level];
  $('#air-status-note').textContent = category.note;
  $('#scale-note').textContent = scaleNote;
  $$('.scale-option').forEach((button) =>
    button.setAttribute('aria-pressed', String(button.dataset.scale === scaleKey))
  );
  document.title = `${label} air quality ${value}: Airkind`;
  $('#mini-city').textContent = label.split(',')[0];
  $('#mini-aqi').textContent = value;
  $('#mini-status').textContent = category.name;
  $('#mini').style.setProperty('--tc', `var(--${category.tone})`);
}

/** What the hero shows when the air data cannot be loaded. */
export function renderFailure(error) {
  $('#sky').dataset.state = 'ready';
  $('#air-status').textContent = 'Data unavailable';
  $('#verdict').textContent = error.message || 'The air-data service could not be reached.';
  $('#ribbon').replaceChildren();
  $('#ribbon-axis').replaceChildren();
  $('#ribbon-table-body').replaceChildren();
}
