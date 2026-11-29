import { $, $$ } from './dom.js';
import { initChecklist } from './views/plan.js';

/** Static page controls: AQI scale, privacy note, plan checklist, impact selector and the date. */
export function initControls({ onScaleChange }) {
  $$('.scale-option').forEach((button) => button.addEventListener('click', () => onScaleChange(button.dataset.scale)));

  const help = $('#location-help');
  const info = $('#location-info');
  help.addEventListener('click', () => {
    const isOpen = help.getAttribute('aria-expanded') === 'true';
    help.setAttribute('aria-expanded', String(!isOpen));
    info.hidden = isOpen;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      info.hidden = true;
      help.setAttribute('aria-expanded', 'false');
    }
  });

  initChecklist();

  $$('.impact-option').forEach((button) =>
    button.addEventListener('click', () => {
      $$('.impact-option').forEach((option) => {
        option.classList.remove('selected');
        option.setAttribute('aria-pressed', 'false');
      });
      button.classList.add('selected');
      button.setAttribute('aria-pressed', 'true');
      $('#impact-value').textContent = button.dataset.impact;
      $('#impact-description').textContent = button.dataset.copy;
    })
  );

  const today = new Date();
  const date = $('#today-date');
  date.textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(
    today
  );
  date.setAttribute('datetime', today.toISOString().slice(0, 10));
}
