import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { resolvePath } from '../scripts/serve.js';

const root = resolve('/srv/airkind');

test('serves index.html for the root path', () => {
  assert.equal(resolvePath(root, '/'), resolve(root, 'index.html'));
});

test('serves normal files and ignores query strings', () => {
  assert.equal(resolvePath(root, '/src/app.js?v=2'), resolve(root, 'src/app.js'));
});

test('blocks path traversal in every encoding', () => {
  for (const path of ['/../secret', '/..%2fsecret', '/%2e%2e/secret', '/src/../../etc/passwd', '/..\\secret']) {
    assert.equal(resolvePath(root, path), null, path);
  }
});

test('blocks dotfiles, NUL bytes and broken encodings', () => {
  for (const path of ['/.git/config', '/.env', '/src/.hidden', '/a%00b', '/%E0%A4%A']) {
    assert.equal(resolvePath(root, path), null, path);
  }
});

test('the server serves files with security headers and refuses unsafe requests', async (t) => {
  const { createServer } = await import('../scripts/serve.js');
  const server = createServer(resolve('.'));
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(page.headers.get('referrer-policy'), 'no-referrer');
  assert.match(await page.text(), /Airkind/);

  const script = await fetch(`${base}/src/logic.js`);
  assert.match(script.headers.get('content-type'), /javascript/);

  assert.equal((await fetch(`${base}/missing.html`)).status, 404);
  assert.equal((await fetch(`${base}/.gitignore`)).status, 403);
  assert.equal((await fetch(`${base}/..%2fpackage.json`)).status, 403);
  assert.equal((await fetch(base, { method: 'POST' })).status, 405);
  assert.equal((await fetch(base, { method: 'HEAD' })).status, 200);
});
