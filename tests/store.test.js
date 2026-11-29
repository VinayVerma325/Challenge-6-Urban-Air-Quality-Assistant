import test from 'node:test';
import assert from 'node:assert/strict';
import { store } from '../src/store.js';
import { setupDom } from './helpers/dom.js';

test('values round-trip as JSON under an airkind. prefix', () => {
  const window = setupDom();
  store.set('theme', 'dark');
  store.set('lifestyle', { commute: 'car' });
  assert.equal(window.localStorage.getItem('airkind.theme'), '"dark"');
  assert.equal(store.get('theme'), 'dark');
  assert.deepEqual(store.get('lifestyle'), { commute: 'car' });
});

test('missing and corrupt values read as null', () => {
  const window = setupDom();
  assert.equal(store.get('nothing'), null);
  window.localStorage.setItem('airkind.broken', '{oops');
  assert.equal(store.get('broken'), null);
});

test('a storage that throws never breaks the app', () => {
  setupDom();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('quota');
      }
    }
  });
  assert.equal(store.get('x'), null);
  assert.doesNotThrow(() => store.set('x', 1));
});
