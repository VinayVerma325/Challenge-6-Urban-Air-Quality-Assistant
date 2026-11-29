import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

/** Build a DOM from index.html and expose the globals the app expects. */
export function setupDom({ geolocation, reducedMotion = true } = {}) {
  const dom = new JSDOM(html, { url: 'http://localhost/', pretendToBeVisual: true });
  const { window } = dom;
  const define = (name, value) =>
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  define('window', window);
  define('document', window.document);
  define('localStorage', window.localStorage);
  define('requestAnimationFrame', window.requestAnimationFrame.bind(window));
  define('matchMedia', (query) => ({
    matches: reducedMotion && query.includes('reduce'),
    media: query,
    addEventListener() {},
    removeEventListener() {}
  }));
  define('navigator', { geolocation });
  window.document.documentElement.dataset.theme = 'light';
  return window;
}

/** Route mocked network calls by host. `handlers` maps a host to a function returning a payload. */
export function mockFetch(handlers) {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    const target = new URL(String(url));
    calls.push({ url: target, options });
    const handler = handlers[target.host];
    if (!handler) return { ok: false, status: 404, json: async () => ({}) };
    const result = await handler(target);
    if (result instanceof Error) throw result;
    if (typeof result === 'number') return { ok: false, status: result, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => result };
  };
  return calls;
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function waitFor(check, timeout = 2000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return;
    await sleep(15);
  }
  throw new Error('waitFor timed out');
}
