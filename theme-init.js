/* Runs before first paint so the page never flashes the wrong theme. */
(() => {
  let theme = null;
  try {
    theme = JSON.parse(localStorage.getItem('airkind.theme'));
  } catch {
    /* storage unavailable or corrupt: fall back to the system setting */
  }
  if (theme !== 'light' && theme !== 'dark') {
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.dataset.theme = theme;
})();
