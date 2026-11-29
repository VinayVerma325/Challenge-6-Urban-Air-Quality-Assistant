import test from 'node:test';
import assert from 'node:assert/strict';
import { locationErrorMessage, requestLocation } from '../src/location.js';
import { setupDom } from './helpers/dom.js';

test('each geolocation error code gets its own advice', () => {
  assert.match(locationErrorMessage({ code: 1 }), /Location access is off/);
  assert.match(locationErrorMessage({ code: 2 }), /could not find a location/);
  assert.match(locationErrorMessage({ code: 3 }), /took too long/);
  assert.match(locationErrorMessage({ code: 99 }), /could not be read/);
  assert.match(locationErrorMessage(undefined), /could not be read/);
});

test('requestLocation reports a browser without geolocation', () => {
  setupDom({ geolocation: undefined });
  let message = '';
  requestLocation({
    onStart() {
      throw new Error('should not start');
    },
    onPlace() {},
    onError: (text) => {
      message = text;
    }
  });
  assert.match(message, /does not support location/);
});

test('requestLocation hands raw coordinates to the caller and flags that a name is needed', () => {
  setupDom({ geolocation: { getCurrentPosition: (ok) => ok({ coords: { latitude: 28.3712, longitude: 79.4187 } }) } });
  let started = false;
  let place;
  requestLocation({
    onStart: () => {
      started = true;
    },
    onPlace: (value) => {
      place = value;
    },
    onError() {}
  });
  assert.equal(started, true);
  assert.deepEqual(place, { latitude: 28.3712, longitude: 79.4187, needsName: true });
});

test('requestLocation turns a denied permission into a message', () => {
  setupDom({ geolocation: { getCurrentPosition: (ok, fail) => fail({ code: 1 }) } });
  let message = '';
  requestLocation({
    onStart() {},
    onPlace() {},
    onError: (text) => {
      message = text;
    }
  });
  assert.match(message, /Location access is off/);
});
