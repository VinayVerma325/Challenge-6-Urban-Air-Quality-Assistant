import { $ } from './dom.js';
import { store } from './store.js';

/** Light/dark theme. Follows the system until the visitor picks one, then remembers it. */
export function initTheme() {
  const root = document.documentElement;
  const button = $('#theme-toggle');

  function apply(theme) {
    root.dataset.theme = theme;
    button.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    button.setAttribute('aria-pressed', String(theme === 'dark'));
    document
      .querySelector('meta[name="theme-color"]')
      .setAttribute('content', theme === 'dark' ? '#0d181d' : '#1b3b47');
  }

  apply(root.dataset.theme === 'dark' ? 'dark' : 'light');
  button.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.classList.add('theme-anim');
    apply(next);
    store.set('theme', next);
    window.AirkindMotion?.themeChange(button);
    setTimeout(() => root.classList.remove('theme-anim'), 900);
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (event) => {
    if (!store.get('theme')) apply(event.matches ? 'dark' : 'light');
  });
}
