'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../web/engine');
const Step = require('../web/step');

const right = Object.freeze({garen:3, yas:20, yone:19, leo:9, ks:8, vie:11, kayn:14, ahri:22});
const left = Object.freeze({garen:3, yas:14, yone:15, leo:11, ks:12, vie:9, kayn:20, ahri:26});
const board = data => Object.assign(Array(28).fill(''), data);
const open = board({0:'C', 23:'F', 24:'F'});
const result = E.solve(open);

test('one-step requires a confirmed complete legal lineup and a usable opponent', () => {
  const plan = result.plans[0];
  assert.equal(Step.valid(right, plan), true);
  const {ahri,...rest} = right;
  for (const invalid of [null, {}, rest, {...rest,tf:ahri}, {...right,nid:27},
    ...[-1,28,1.5,NaN,'14',null,19].map(yas=>({...right,yas}))]) {
    assert.equal(Step.valid(invalid, plan), false);
    assert.equal(Step.suggest(invalid, result).kind, 'unavailable');
  }
  assert.equal(Step.suggest(right, null).kind, 'unavailable');
  assert.equal(Step.suggest(right, E.solve(open,{level:9})).kind, 'unavailable');
  assert.equal(Step.suggest(right, E.solve(open,{flex:'tf'})).kind, 'unavailable');
});

test('an occupied corner uses a free neighbouring cell without displacing a teammate', () => {
  const original = JSON.stringify(result);
  const move = Step.suggest(right, result);
  assert.equal(move.kind, 'move');
  assert.deepEqual(move.units, {...right,yas:15});
  assert.match(move.label, /G3.*B3/);
  assert.match(move.reason, /A1/);
  assert.equal(JSON.stringify(result), original);
  const mirror = Step.suggest(left, E.solve(board({6:'C', 25:'F', 24:'F'})));
  assert.equal(mirror.kind, 'move');
  assert.deepEqual(mirror.units, {...left,yas:19});
  assert.match(mirror.label, /A3.*F3/);
});

test('a single swap keeps Yone on the other wing against split targets', () => {
  const base = Object.freeze({...right,yone:14,kayn:18});
  const split = E.solve(board({0:'C', 6:'S', 23:'F', 24:'F'}));
  const move = Step.suggest(base, split);
  assert.equal(move.kind, 'swap');
  assert.deepEqual(move.units, {...base,yas:14,yone:20});
  assert.match(move.label, /亚索.*永恩/);
  const nearby = Step.suggest({...base,yone:15},split);
  assert.deepEqual(nearby.units, {...base,yas:15,yone:20});
  const stacked = {...base,yone:21};
  assert.equal(Step.suggest(stacked, split).kind,'hold');
});

test('no pursuit on guesses, contradictory marks, blocked routes or risky leads', () => {
  for (const estimate of [
    E.solve(board({0:'B', 23:'F', 24:'F'})),
    E.solve(board({0:'C', 6:'C', 24:'F'})),
    E.solve(board({3:'C', 23:'F', 24:'F'})),
    E.solve(board({0:'C', 21:'X', 24:'F'})),
    E.solve(board({0:'C', 21:'T', 24:'F'})),
    E.solve(E.sample(3)), E.solve(open,{risk:'bold'})
  ]) {
    const stay = Step.suggest(right, estimate);
    assert.equal(stay.kind, 'hold');
    assert.deepEqual(stay.units, right);
    assert.ok(stay.reason);
  }
});

test('no low-value shuffle, no frontline gamble, no displacing non-carries', () => {
  for (const base of [left, {...right,yas:15}, {...right,yas:6}, {...right,ahri:15},
    {...right,garen:25,leo:26,ks:27}]) {
    const stay = Step.suggest(base, result);
    assert.equal(stay.kind,'hold');
    assert.deepEqual(stay.units, base);
  }
});

test('the real tanks can be too far away even when a full regroup would be safe', () => {
  const distant = {...right,garen:6,yas:13,leo:20,ks:18};
  const enemy = E.solve(board({0:'C',15:'F',16:'F',23:'F'}));
  // From A2, Yasuo would be closer than every tank to B3 and C3.
  const stay = Step.suggest(distant,enemy);
  assert.equal(stay.kind,'hold');
  assert.deepEqual(stay.units,distant);
});
