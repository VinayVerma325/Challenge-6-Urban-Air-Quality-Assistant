import { POLLUTANT_NAMES, WHO } from '../constants.js';
import { multipleTone } from '../logic.js';
import { $ } from '../dom.js';

/** Pollutant rows: value, a bar against the WHO guideline, and how many times over it is. */
export function renderPollutants(current) {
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
    note.textContent =
      multiple <= 1
        ? 'Within the WHO guideline'
        : `${multiple >= 10 ? Math.round(multiple) : multiple.toFixed(1)}× the WHO guideline`;
    item.append(top, bar, note);
    list.append(item);
  });
}
