import { $, $$ } from '../dom.js';

/** Fill the three "plan for today" rows (commute, at home, outside). */
export function renderRoutine(ideas, level) {
  $$('.routine-text').forEach((item, index) => {
    item.textContent = ideas[index];
  });
  $('.plan-subtitle').textContent =
    level >= 2 ? 'Low-emission, air-aware ideas for today.' : 'Easy ways to keep a lighter routine going.';
}

/** Tick-off counter and reset for the plan. */
export function initChecklist() {
  const checks = $$('.routine-check');
  const progress = $('#plan-progress');
  checks.forEach((input) =>
    input.addEventListener('change', () => {
      const selected = checks.filter((check) => check.checked).length;
      progress.textContent = `${selected} of 3 ideas picked`;
    })
  );
  $('#reset-plan').addEventListener('click', () => {
    checks.forEach((input) => {
      input.checked = false;
    });
    progress.textContent = '0 of 3 ideas picked';
  });
}
