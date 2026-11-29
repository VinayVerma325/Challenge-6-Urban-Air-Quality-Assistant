import { aiEndpoint, askAirkind, buildContext } from './ai.js';
import { $, $$ } from './dom.js';
import { LIFESTYLE_FIELDS, buildPlan, sanitizeLifestyle } from './lifestyle.js';
import { store } from './store.js';

const SUGGESTIONS = [
  'Is it safe for a morning walk?',
  'Which room should I keep cleanest?',
  'Do I really need an N95?'
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * "Make it yours": household and routine chips, the tailored plan with the reason for each step,
 * and, when an AI endpoint is configured, an "Ask Airkind" box.
 * @param {{getContext: () => (null | {level: number, insight: object|null, label: string, scale: string, value: number, categoryName: string, current: Record<string, number>, weather: object|null})}} options
 */
export function initPanel({ getContext }) {
  let lifestyle = sanitizeLifestyle(store.get('lifestyle'));

  function renderFields() {
    const host = $('#lifestyle-fields');
    host.replaceChildren();
    LIFESTYLE_FIELDS.forEach((field) => {
      const set = el('fieldset', 'field');
      set.append(el('legend', '', field.label));
      const chips = el('div', 'chips');
      field.options.forEach(([value, label]) => {
        const wrap = el('label', 'chip');
        const input = el('input');
        input.type = field.type === 'multi' ? 'checkbox' : 'radio';
        input.name = `ls-${field.key}`;
        input.value = value;
        input.checked = field.type === 'multi' ? lifestyle.household.includes(value) : lifestyle[field.key] === value;
        input.addEventListener('change', onChange);
        wrap.append(input, el('span', '', label));
        chips.append(wrap);
      });
      set.append(chips);
      host.append(set);
    });
  }

  function onChange() {
    lifestyle = sanitizeLifestyle({
      household: $$('input[name="ls-household"]:checked').map((input) => input.value),
      ...Object.fromEntries(
        LIFESTYLE_FIELDS.filter((field) => field.type === 'single').map((field) => [
          field.key,
          $(`input[name="ls-${field.key}"]:checked`)?.value
        ])
      )
    });
    store.set('lifestyle', lifestyle);
    renderPlan();
  }

  function renderPlan() {
    const host = $('#tailored');
    host.replaceChildren();
    const context = getContext();
    if (!context) {
      host.append(el('p', 'fine', 'Pick a city above to see your tailored plan.'));
      return;
    }
    const items = buildPlan({ level: context.level, insight: context.insight, lifestyle });
    const list = el('ol', 'tailored-list');
    items.forEach((item) => {
      const row = el('li');
      row.append(el('strong', 'action', item.action));
      const why = el('p', 'impact');
      why.append(el('span', 'impact-label', 'Why it helps: '), item.impact);
      row.append(why);
      list.append(row);
    });
    host.append(list);
  }

  function showAnswer(text, isError = false) {
    const box = $('#ask-answer');
    box.replaceChildren();
    box.classList.toggle('error', isError);
    text
      .split(/\n+/)
      .filter(Boolean)
      .forEach((line) => box.append(el('p', '', line)));
  }

  function setupAi() {
    const endpoint = aiEndpoint();
    if (!endpoint) return;
    $('#ai-panel').hidden = false;
    const input = $('#ask-input');
    const button = $('#ask-button');
    const chips = $('#ask-suggestions');
    SUGGESTIONS.forEach((question) => {
      const chip = el('button', 'ask-chip', question);
      chip.type = 'button';
      chip.addEventListener('click', () => {
        input.value = question;
        input.focus();
      });
      chips.append(chip);
    });
    $('#ask-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const context = getContext();
      if (!context) {
        showAnswer('Pick a city first, so the answer can use today’s air.', true);
        return;
      }
      button.disabled = true;
      showAnswer('Thinking…');
      try {
        const answer = await askAirkind({ endpoint, question: input.value, lifestyle, context: buildContext(context) });
        showAnswer(answer);
      } catch (error) {
        showAnswer(error instanceof Error ? error.message : 'Something went wrong.', true);
      } finally {
        button.disabled = false;
      }
    });
  }

  renderFields();
  renderPlan();
  setupAi();
  return { update: renderPlan, lifestyle: () => lifestyle };
}
