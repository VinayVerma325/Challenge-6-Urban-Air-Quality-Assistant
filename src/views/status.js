import { $ } from '../dom.js';

/** The notice bar under the hero. */
export function setBanner(message, status = '') {
  $('#location-message').textContent = message;
  $('#location-banner').classList.toggle('has-error', status === 'error');
}

/** The small "Live model / Loading / Unavailable" pill. */
export function setLiveStatus(text, mode = '') {
  const pill = $('#data-live-pill');
  pill.classList.toggle('loading', mode === 'loading');
  pill.classList.toggle('error', mode === 'error');
  pill.querySelector('span').textContent = text;
}

/** Busy state of the location button. */
export function setLoading(isLoading) {
  const button = $('#locate-button');
  const action = $('#location-action');
  button.disabled = isLoading;
  button.classList.toggle('is-loading', isLoading);
  $('#data-live-pill').classList.toggle('loading', isLoading);
  if (isLoading) {
    setLiveStatus('Loading', 'loading');
    action.textContent = 'Locating…';
  } else {
    action.textContent = button.dataset.hasLocation === 'true' ? 'Refresh location' : 'Use my location';
  }
}
