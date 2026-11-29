import test from 'node:test';
import assert from 'node:assert/strict';
import { setupDom } from './helpers/dom.js';
import { buildSkyline } from '../src/skyline.js';

function build() {
  const window = setupDom();
  const container = window.document.createElement('div');
  buildSkyline(container);
  return container;
}

test('draws three layers: far, mid and near', () => {
  const layers = [...build().querySelectorAll('svg')].map((svg) => svg.getAttribute('class'));
  assert.deepEqual(layers, ['sl far', 'sl mid', 'sl near']);
});

test('only the mid and near layers have lit windows', () => {
  const container = build();
  assert.equal(container.querySelector('.far .lights'), null);
  for (const layer of ['.mid', '.near']) {
    const lights = container.querySelector(`${layer} .lights`);
    assert.ok(lights, layer);
    assert.ok(lights.querySelector('path').getAttribute('d').startsWith('M'));
  }
});

test('is deterministic: the same city every load', () => {
  assert.equal(build().innerHTML, build().innerHTML);
});

test('some windows flicker (they are separate rects)', () => {
  assert.ok(build().querySelectorAll('rect.tw').length > 0);
});
