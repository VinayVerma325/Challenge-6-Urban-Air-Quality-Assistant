import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LIFESTYLE, LIFESTYLE_FIELDS, buildPlan, sanitizeLifestyle } from '../src/lifestyle.js';

const insight = { best: { time: '2026-11-28T07:00' }, worst: { time: '2026-11-27T21:00' }, steady: false };
const steady = { ...insight, steady: true };
const base = { ...DEFAULT_LIFESTYLE };
const ids = (plan) => plan.map((item) => item.id);

test('every field offers options and the default is one of them', () => {
  for (const field of LIFESTYLE_FIELDS) {
    assert.ok(field.options.length >= 2, field.key);
    if (field.type === 'single')
      assert.ok(
        field.options.some(([value]) => value === DEFAULT_LIFESTYLE[field.key]),
        field.key
      );
  }
});

test('sanitizeLifestyle keeps valid choices and drops everything else', () => {
  const clean = sanitizeLifestyle({
    household: ['children', 'elderly', 'children', 'alien', 5],
    commute: 'car',
    cooking: 'bogus',
    heating: 'angithi',
    equipment: 'purifier',
    budget: 'high',
    extra: 'x'
  });
  assert.deepEqual(clean, {
    household: ['children', 'elderly'],
    commute: 'car',
    cooking: 'lpg',
    heating: 'angithi',
    equipment: 'purifier',
    budget: 'high'
  });
});

test('sanitizeLifestyle falls back to defaults for junk input', () => {
  for (const junk of [null, undefined, 'x', 5, [], { household: 'children' }])
    assert.deepEqual(sanitizeLifestyle(junk), DEFAULT_LIFESTYLE);
});

test('a clean-air day suggests opening the windows', () => {
  const plan = buildPlan({ level: 0, insight, lifestyle: base });
  assert.equal(plan[0].id, 'clear-air');
  assert.doesNotMatch(plan.map((item) => item.action).join(' '), /N95/);
});

test('sensitive households are protected first, with named groups and hours', () => {
  const plan = buildPlan({
    level: 3,
    insight,
    lifestyle: { ...base, household: ['children', 'elderly', 'respiratory'] }
  });
  assert.equal(plan[0].id, 'sensitive');
  assert.match(plan[0].action, /children, older family members and anyone with asthma/);
  assert.match(plan[0].action, /9 PM/);
  assert.match(plan[0].action, /7 AM/);
});

test('sensitive advice still works when the day is steady', () => {
  const plan = buildPlan({ level: 3, insight: steady, lifestyle: { ...base, household: ['pregnancy'] } });
  assert.match(plan[0].action, /anyone who is pregnant indoors as much as you can/);
  assert.equal(ids(plan).includes('ventilate'), false);
});

test('each commute gets its own protection when the air is poor', () => {
  const expectations = {
    bike: /under your helmet/,
    walk: /lanes away from main roads/,
    bus: /at the stop/,
    car: /recirculate/,
    metro: /walk to the station/,
    wfh: /from home/
  };
  for (const [commute, pattern] of Object.entries(expectations)) {
    const plan = buildPlan({ level: 3, insight, lifestyle: { ...base, commute } });
    assert.match(plan.map((item) => item.action).join(' '), pattern, commute);
  }
});

test('commute swap is offered to drivers and riders only', () => {
  assert.ok(ids(buildPlan({ level: 2, insight, lifestyle: { ...base, commute: 'car' } })).includes('swap'));
  assert.equal(ids(buildPlan({ level: 2, insight, lifestyle: { ...base, commute: 'metro' } })).includes('swap'), false);
});

test('indoor air advice depends on equipment and budget', () => {
  const at = (equipment, budget) => ids(buildPlan({ level: 4, insight, lifestyle: { ...base, equipment, budget } }));
  assert.ok(at('purifier', 'low').includes('purifier'));
  assert.ok(at('ac', 'low').includes('ac'));
  assert.ok(at('none', 'low').includes('diy-filter'));
  assert.ok(at('none', 'high').includes('purifier-buy'));
});

test('chulha and angithi get source-removal and carbon monoxide warnings', () => {
  const plan = buildPlan({ level: 1, insight, lifestyle: { ...base, cooking: 'chulha', heating: 'angithi' } });
  assert.ok(ids(plan).includes('cooking-source'));
  assert.ok(ids(plan).includes('heating'));
  assert.match(plan.find((item) => item.id === 'heating').impact, /carbon monoxide/);
});

test('every step explains why it helps, and the plan is capped at six', () => {
  const crowded = buildPlan({
    level: 5,
    insight,
    lifestyle: {
      household: ['children'],
      commute: 'bike',
      cooking: 'chulha',
      heating: 'angithi',
      equipment: 'none',
      budget: 'low'
    }
  });
  assert.equal(crowded.length, 6);
  for (const item of crowded) {
    assert.ok(item.action.length > 10, item.id);
    assert.ok(item.impact.length > 20, item.id);
  }
});

test('plans only quote well-known figures, never invented readings', () => {
  const plan = buildPlan({
    level: 5,
    insight,
    lifestyle: {
      household: ['children'],
      commute: 'bike',
      cooking: 'chulha',
      heating: 'angithi',
      equipment: 'none',
      budget: 'high'
    }
  });
  const text = plan.map((item) => `${item.action} ${item.impact}`).join(' ');
  assert.doesNotMatch(text, /µg|ug\/m|AQI \d/);
  const percents = text.match(/\d+%/g) ?? [];
  assert.ok(percents.every((value) => value === '95%'));
});
