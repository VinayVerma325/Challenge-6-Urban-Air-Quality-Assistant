/**
 * localStorage wrapper that never throws. Values are stored as JSON under an `airkind.` prefix.
 * Reads always return something safe to validate (null when missing or corrupt).
 */
const PREFIX = 'airkind.';

export const store = {
  /** @param {string} key @returns {unknown} */
  get(key) {
    try {
      return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null');
    } catch {
      return null;
    }
  },
  /** @param {string} key @param {unknown} value */
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* storage unavailable: the app still works, it just forgets */
    }
  }
};
