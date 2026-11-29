import { geocodeURL, fetchJSON } from './api.js';
import { cleanQuery, isUsableResult } from './logic.js';
import { $ } from './dom.js';
import { store } from './store.js';

const DEBOUNCE_MS = 250;

/**
 * City search with suggestions (Open-Meteo Geocoding): debounce, keyboard navigation, safe rendering.
 * @param {{onSelect: (place: {latitude: number, longitude: number, label: string}) => void}} options
 */
export function initSearch({ onSelect }) {
  const form = $('#place-form');
  const input = $('#place-input');
  const list = $('#place-list');
  let timer;
  let sequence = 0;
  let results = [];

  function close() {
    list.hidden = true;
    list.replaceChildren();
    input.setAttribute('aria-expanded', 'false');
  }

  function showMessage(text) {
    list.replaceChildren();
    const item = document.createElement('li');
    item.className = 'place-status';
    item.textContent = text;
    list.append(item);
    list.hidden = false;
  }

  function choose(result) {
    const place = {
      latitude: result.latitude,
      longitude: result.longitude,
      label: `${result.name}, ${result.admin1 || result.country || 'Earth'}`.replace(/, Earth$/, '')
    };
    store.set('place', place);
    input.value = '';
    close();
    onSelect(place);
  }

  function show(found) {
    results = found;
    if (!found.length) {
      showMessage('No places found. Try a nearby city or another spelling.');
      return;
    }
    list.replaceChildren();
    found.forEach((result, index) => {
      const item = document.createElement('li');
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', 'false');
      item.tabIndex = -1;
      item.dataset.index = String(index);
      const name = document.createElement('strong');
      name.textContent = result.name;
      const detail = document.createElement('small');
      detail.textContent = [result.admin1, result.country].filter(Boolean).join(', ');
      item.append(name, detail);
      item.addEventListener('click', () => choose(result));
      list.append(item);
    });
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  async function searchPlaces(query, pickFirst = false) {
    sequence += 1;
    const mine = sequence;
    try {
      const json = await fetchJSON(geocodeURL(cleanQuery(query)));
      if (mine !== sequence) return;
      const found = Array.isArray(json?.results) ? json.results.filter(isUsableResult) : [];
      if (pickFirst && found.length) choose(found[0]);
      else show(found);
    } catch {
      if (mine === sequence) showMessage('City search is unavailable. Check your connection and try again.');
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    const query = cleanQuery(input.value);
    if (query.length < 2) {
      sequence += 1;
      close();
      return;
    }
    timer = setTimeout(() => searchPlaces(query), DEBOUNCE_MS);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const query = cleanQuery(input.value);
    if (query.length < 2) return;
    if (!list.hidden && results[0]) choose(results[0]);
    else searchPlaces(query, true);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      list.querySelector('[data-index]')?.focus();
    }
    if (event.key === 'Escape') close();
  });
  list.addEventListener('keydown', (event) => {
    const items = [...list.querySelectorAll('[data-index]')];
    const at = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[Math.min(at + 1, items.length - 1)]?.focus();
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (at <= 0) input.focus();
      else items[at - 1].focus();
    }
    if (event.key === 'Enter' && at >= 0) {
      event.preventDefault();
      items[at].click();
    }
    if (event.key === 'Escape') {
      close();
      input.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (!form.contains(event.target)) close();
  });

  return { searchPlaces, dispose: () => clearTimeout(timer) };
}
