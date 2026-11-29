import { SCALES } from '../constants.js';
import { categoryIndex, hourLabel } from '../logic.js';
import { $ } from '../dom.js';

let readoutDefault = null;

function setReadout(when, value, name) {
  const readout = $('#ribbon-readout');
  readout.replaceChildren();
  const strong = document.createElement('b');
  strong.textContent = value;
  readout.append(strong, `${when}, ${name}`);
}

/** Hover or touch an hour to read it out; leaving goes back to "Now". */
export function initRibbonReadout() {
  const ribbon = $('#ribbon');
  ribbon.addEventListener('pointerover', (event) => {
    const bar = event.target.closest('i');
    if (bar) setReadout(bar.dataset.when, bar.dataset.value, bar.dataset.name);
  });
  ribbon.addEventListener('pointerleave', () => {
    if (readoutDefault) setReadout(...readoutDefault);
  });
}

function addRow(body, hour, categoryName) {
  const row = body.insertRow();
  row.insertCell().textContent = hourLabel(hour.time);
  row.insertCell().textContent = String(hour.value);
  row.insertCell().textContent = categoryName;
}

/**
 * Draw one bar per hour, the axis labels, and a visually hidden table with the same data
 * so screen-reader users get the numbers, not just colours.
 */
export function renderRibbon(hours, insight, scaleKey) {
  const ribbon = $('#ribbon');
  const axis = $('#ribbon-axis');
  const tableBody = $('#ribbon-table-body');
  ribbon.replaceChildren();
  axis.replaceChildren();
  tableBody.replaceChildren();
  if (!hours.length) return;
  const cats = SCALES[scaleKey].cats;
  const top = Math.max(150, ...hours.map((hour) => hour.value));
  hours.forEach((hour, index) => {
    const category = cats[categoryIndex(scaleKey, hour.value)];
    const bar = document.createElement('i');
    bar.style.setProperty('--v', `${Math.max(4, (hour.value / top) * 100)}%`);
    bar.style.setProperty('--c', `var(--${category.tone})`);
    bar.style.setProperty('--i', index);
    bar.dataset.when = hourLabel(hour.time);
    bar.dataset.value = hour.value;
    bar.dataset.name = category.name;
    if (insight && !insight.steady && hour === insight.best) bar.classList.add('best');
    ribbon.append(bar);
    addRow(tableBody, hour, category.name);
  });
  const first = hours[0];
  readoutDefault = ['Now', first.value, cats[categoryIndex(scaleKey, first.value)].name];
  setReadout(...readoutDefault);
  [0, 6, 12, 18, 23].forEach((index) => {
    const label = document.createElement('span');
    label.textContent = index === 0 ? 'Now' : hourLabel(hours[Math.min(index, hours.length - 1)].time);
    axis.append(label);
  });
}

/** "Cleanest hour" and "Highest hour" figures under the ribbon. */
export function renderPeaks(insight) {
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
  if (insight.steady) {
    add('Through the day', 'Steady', 'little change expected');
    return;
  }
  add('Cleanest hour', hourLabel(insight.best.time), `level ${insight.best.value}`);
  add('Highest hour', hourLabel(insight.worst.time), `level ${insight.worst.value}`);
}
