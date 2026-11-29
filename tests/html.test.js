import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const { document } = new JSDOM(html).window;
const all = (selector) => [...document.querySelectorAll(selector)];

test('the page declares its language, title and viewport', () => {
  assert.equal(document.documentElement.lang, 'en');
  assert.ok(document.title.length > 10);
  assert.match(document.querySelector('meta[name="viewport"]').content, /width=device-width/);
  assert.doesNotMatch(document.querySelector('meta[name="viewport"]').content, /user-scalable=no|maximum-scale/);
});

test('landmarks: skip link, one h1, a main region, a header and a footer', () => {
  const skip = document.querySelector('a.skip-link');
  assert.equal(skip.getAttribute('href'), '#main');
  assert.ok(document.querySelector('main#main'));
  assert.equal(all('h1').length, 1);
  assert.ok(document.querySelector('header'));
  assert.ok(document.querySelector('footer'));
  assert.ok(document.querySelector('[role="search"]'));
});

test('ids are unique and every reference points at a real element', () => {
  const ids = all('[id]').map((node) => node.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate ids');
  for (const node of all('[aria-controls],[aria-labelledby],[aria-describedby],label[for]')) {
    const refs = (
      node.getAttribute('aria-controls') ??
      node.getAttribute('aria-labelledby') ??
      node.getAttribute('aria-describedby') ??
      node.getAttribute('for')
    ).split(' ');
    for (const ref of refs)
      assert.ok(document.getElementById(ref), `${node.tagName}#${node.id} references missing #${ref}`);
  }
});

test('every form control has an accessible name', () => {
  for (const control of all('input, select, textarea')) {
    if (control.closest('.chip')) continue; // chips are labelled by their wrapping label, built at run time
    const named =
      control.getAttribute('aria-label') ||
      control.closest('label') ||
      (control.id && document.querySelector(`label[for="${control.id}"]`));
    assert.ok(named, `${control.outerHTML.slice(0, 80)} has no label`);
  }
  for (const button of all('button')) {
    assert.ok(
      button.textContent.trim() || button.getAttribute('aria-label'),
      `${button.outerHTML.slice(0, 80)} has no name`
    );
  }
});

test('visible text is part of the accessible name of the location button', () => {
  assert.equal(document.querySelector('#locate-button').hasAttribute('aria-label'), false);
});

test('heading levels never skip', () => {
  let previous = 0;
  for (const heading of all('h1,h2,h3,h4')) {
    const level = Number(heading.tagName[1]);
    assert.ok(level <= previous + 1, `${heading.textContent.trim()} jumps from h${previous} to h${level}`);
    previous = level;
  }
});

test('the hourly chart has a table alternative for screen readers', () => {
  const table = document.querySelector('table.sr-only');
  assert.ok(table.querySelector('caption'));
  assert.equal(table.querySelectorAll('th[scope="col"]').length, 3);
});

test('decorative SVG is hidden from assistive technology', () => {
  for (const svg of all('svg')) assert.equal(svg.getAttribute('aria-hidden'), 'true', svg.outerHTML.slice(0, 60));
});

test('no inline scripts, handlers or styles (so the CSP can stay strict)', () => {
  for (const script of all('script')) assert.ok(script.src || script.getAttribute('src'), 'inline script found');
  assert.equal(all('[style]').length, 0, 'inline style attributes');
  for (const node of all('*'))
    for (const attribute of node.attributes)
      assert.doesNotMatch(attribute.name, /^on/i, `${node.tagName} ${attribute.name}`);
});

test('the Content Security Policy is strict and lists only the APIs the app calls', () => {
  const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
  assert.match(policy, /default-src 'none'/);
  assert.match(policy, /script-src 'self'(;|$)/);
  assert.match(policy, /base-uri 'none'/);
  assert.match(policy, /form-action 'none'/);
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval|\*\s*;|http:/);
  const connect = policy.match(/connect-src ([^;]+)/)[1].split(' ');
  assert.deepEqual(
    connect.sort(),
    [
      'https://*.workers.dev',
      'https://air-quality-api.open-meteo.com',
      'https://api.bigdatacloud.net',
      'https://api.open-meteo.com',
      'https://geocoding-api.open-meteo.com'
    ].sort()
  );
});

test('vendored scripts are pinned with subresource integrity', () => {
  const vendor = all('script[src^="vendor/"]');
  assert.equal(vendor.length, 3);
  for (const script of vendor) assert.match(script.getAttribute('integrity'), /^sha384-[A-Za-z0-9+/=]+$/);
});

test('external links cannot reach back to this page', () => {
  for (const link of all('a[href^="http"]')) {
    assert.match(link.getAttribute('rel') ?? '', /noreferrer/);
    assert.match(link.getAttribute('rel') ?? '', /noopener|noreferrer/);
  }
});

test('the AI box is hidden until an endpoint is configured', () => {
  assert.equal(document.querySelector('meta[name="airkind-ai-endpoint"]').content, '');
  assert.ok(document.querySelector('#ai-panel').hidden);
});
