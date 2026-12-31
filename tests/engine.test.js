'use strict';

// Run from the project root with node --test tests/engine.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../web/engine.js');

const blank = () => Array(28).fill('');
const flip = i => Math.floor(i / 7) * 7 + 6 - i % 7;
const reversed = a => a.map((_, i) => a[flip(i)]);
const bold = {level: 9, flex: 'tf', risk: 'bold'};

test('battle coordinates, horizontal reflection and odd-row hex neighbours', () => {
  assert.deepEqual([0, 6, 21, 27].map(E.pos), ['A1', 'G1', 'A4', 'G4']);
  for (let i = 0; i < 28; i++) {
    assert.equal(E.mirror(i), flip(i));
    assert.equal(E.mirror(E.mirror(i)), i);
    assert.equal(E.row(i) * 7 + E.col(i), i);
  }
  const cells = Array.from({length: 56}, (_, i) => i);
  assert.deepEqual(cells.filter(i => E.dist(i, 10) === 1), [3, 4, 9, 11, 17, 18]);
  assert.deepEqual(cells.filter(i => E.dist(i, 31) === 1), [23, 24, 30, 32, 37, 38]);
  for (const a of cells) for (const b of cells) {
    assert.equal(E.dist(a,b), E.dist(b,a));
    assert.equal(E.dist(a,b) === 0, a === b);
  }
});

test('scouting rotates the lower board once before assigning frontline roles', () => {
  const numbered = Object.freeze(Array.from({length: 28}, (_, i) => i));
  assert.deepEqual(E.rot(numbered, true), [...numbered].reverse());
  assert.deepEqual(E.rot(E.rot(numbered, true), true), numbered);
  assert.deepEqual(E.rot(numbered, false), numbered);
  for (let i = 0; i < 28; i++) {
    const raw = Object.freeze(numbered.map(j => Number(i === j)));
    for (const bottom of [false, true]) {
      const expected = blank(), j = bottom ? 27 - i : i;
      expected[j] = j < 14 ? 'B' : 'F';
      assert.deepEqual(E.scan(raw, bottom), expected);
    }
  }
});

test('moving a unique carry mark restores the previous occupant and keeps input immutable', () => {
  const board = Object.freeze(Object.assign(blank(), {0:'C', 25:'S', 18:'F', 6:'B'}));
  const marked = E.marked(Object.freeze(E.marked(board, 18, 'C')), 6, 'S');
  assert.deepEqual(marked, Object.assign(blank(), {0:'B', 25:'F', 18:'C', 6:'S'}));
  assert.equal(E.solve(marked).target.i, 18);
});

test('no backline or explicit target returns no plan; inferred targets never allow solo or bait', () => {
  assert.equal(E.solve(blank(), bold), null);
  assert.equal(E.solve(Object.assign(blank(), {15:'X', 22:'F', 23:'T'}), bold), null);
  for (let n = 0; n < 4; n++) {
    const raw = E.sample(n).map(v => Number(!!v));
    for (const bottom of [false, true]) {
      const result = E.solve(E.scan(raw, bottom), bold);
      assert.ok(result.target && !result.mark);
      assert.ok(result.plans.length > 0);
      for (const plan of result.plans) {
        assert.ok(!plan.risk && !['solo', 'bait'].includes(plan.mode));
        assert.match(plan.warning, /推测|确认|标记|主\s*C/);
      }
    }
  }
});

test('manual frontliners cannot become carry guesses, even in a corner', () => {
  const board = Object.assign(blank(), {0:'F', 21:'T', 23:'X'});
  assert.equal(E.solve(board, bold)?.target.i, undefined);
  board[6] = 'B';
  assert.equal(E.solve(board, bold).target.i, 6);
});

test('unmarked opposite corners show both candidates and assign the open wing to Yasuo', () => {
  for (const [blocker, side, aim, other] of [[21, 'right', 'G1', 'A1'], [27, 'left', 'A1', 'G1']]) {
    const board = Object.assign(blank(), {0:'B', 6:'B', [blocker]:'F'});
    const result = E.solve(board, bold);
    const lead = result.plans[0];
    assert.equal(lead.mode, 'split');
    assert.equal(lead.side, side);
    assert.match(lead.reason, new RegExp('亚索[^，。]*'+aim+'，永恩[^。]*'+other));
    for (const plan of result.plans) {
      assert.match(plan.read, /A1.*G1/);
      assert.ok(!plan.risk);
    }
    const manual = E.solve(E.marked(board, 0, 'C'));
    assert.match(manual.plans[0].read, /主 C 在 A1/);
    assert.doesNotMatch(manual.plans[0].read, /待定/);
  }
});

test('rear control cannot supply the two frontliners required for a solo lead', () => {
  assert.notEqual(E.solve(Object.assign(blank(), {0:'C', 2:'X', 3:'X'}), bold).plans[0].mode, 'solo');
  assert.equal(E.solve(E.sample(0), bold).plans[0].mode, 'solo');
});

test('practice boards exercise an open wing, split carries, hard CC and a frontline wall', () => {
  const expected = [['pull', 'right'], ['split', 'left'], ['guard', 'right'], ['deep', 'left']];
  expected.forEach(([mode, side], i) => {
    const result = E.solve(E.sample(i));
    assert.equal(result.plans[0].mode, mode);
    assert.equal(result.plans[0].side, side);
  });
  assert.equal(E.solve(E.sample(0), {switches:true}).plans[0].mode, 'split');
  assert.equal(E.solve(E.sample(3), {risk:'safe'}).plans[0].mode, 'guard');
});

function checkFormation(plan, cfg) {
  const u = plan.units, entries = Object.values(u);
  const roster = ['yas', 'yone', 'garen', 'leo', 'ks', 'vie', 'kayn', cfg.flex];
  if (cfg.level === 9) roster.push('nid');
  assert.deepEqual(Object.keys(u).sort(), roster.sort());
  assert.equal(new Set(entries).size, cfg.level);
  assert.ok(entries.every(i => Number.isInteger(i) && i >= 0 && i < 28));
  const first = Object.keys(u).filter(id => E.row(u[id]) === 0);
  switch (plan.mode) {
    case 'pull': assert.deepEqual(first, ['garen']); break;
    case 'guard':
      assert.ok(first.includes('garen') && first.includes('leo'));
      assert.equal(E.row(u.yas), 1);
      assert.equal(E.row(u.yone), 1);
      break;
    case 'deep':
      assert.equal(first.length, 0);
      assert.equal(E.row(u.yas), 3);
      assert.equal(E.row(u.yone), 3);
      break;
    case 'split': assert.ok(Math.abs(E.col(u.yas) - E.col(u.yone)) >= 4); break;
    case 'solo': assert.deepEqual(first, ['yas']); break;
    case 'bait': assert.deepEqual(first, ['tf']); break;
    default: assert.fail('Unexpected mode ' + plan.mode);
  }
}

test('all modes keep the selected 8/9 units, legal cells and risk restrictions', () => {
  for (const level of [8, 9]) for (const flex of ['ahri', 'tf']) {
    for (const risk of ['safe', 'normal', 'bold']) for (const switches of [false, true]) {
      const cfg = Object.freeze({level, flex, risk, switches});
      const modes = ['pull', 'guard', 'deep', 'split'];
      if (risk === 'bold') modes.push('solo');
      if (risk === 'bold' && flex === 'tf') modes.push('bait');
      for (let n = 0; n < 4; n++) {
        const {plans} = E.solve(Object.freeze(E.sample(n)), cfg);
        assert.deepEqual(plans.map(p => p.mode).sort(), modes.sort());
        let previous = Infinity;
        for (const plan of plans) {
          assert.ok(Number.isFinite(plan.score) && plan.score <= previous);
          assert.equal(plan.risk, ['solo', 'bait'].includes(plan.mode));
          previous = plan.score;
          checkFormation(plan, cfg);
        }
      }
    }
  }
});

function checkSymmetry(board, cfg) {
  const a = E.solve(board, cfg), b = E.solve(reversed(board), cfg);
  assert.equal(b.target.i, flip(a.target.i));
  assert.equal(b.split, a.split);
  assert.deepEqual(a.plans.map(p => p.mode), b.plans.map(p => p.mode));
  a.plans.forEach((plan, n) => {
    const other = b.plans[n];
    const msg = plan.mode + ' ' + board.map(v => v || '.').join('');
    assert.ok(Math.abs(plan.score - other.score) < 1e-8, msg);
    assert.notEqual(plan.side, other.side, msg);
    for (const [id, i] of Object.entries(plan.units)) {
      assert.equal(other.units[id], flip(i), msg + ' ' + id);
    }
    checkFormation(plan, cfg);
  });
}

test('mirrored scouting flips every candidate without re-ranking, including off-centre ties', () => {
  checkSymmetry(Object.assign(blank(), {1:'B', 2:'C', 6:'S', 21:'X', 23:'T', 24:'X', 26:'F'}), bold);
  // Central carry and symmetrical frontline, but a backliner distinguishes the two views.
  checkSymmetry(Object.assign(blank(), {0:'B', 3:'C', 23:'F', 24:'T', 25:'F'}), bold);
});

test('seeded asymmetric boards preserve scores and reflect every piece', () => {
  // Park-Miller generator keeps any failure reproducible without third-party packages.
  let seed = 54321;
  const draw = n => (seed = seed * 16807 % 2147483647) % n;
  for (let i = 0; i < 250; i++) {
    const board = blank();
    for (let k = 0; k < 5; k++) board[14 + draw(14)] = 'FFTX'[draw(4)];
    board[draw(7)] = 'B';
    board[draw(7)] = 'S';
    board[[0,1,2,4,5,6,7,8,9,11,12,13][draw(12)]] = 'C';
    checkSymmetry(board, {level: i % 2 ? 8 : 9, risk: 'bold', flex: i % 3 ? 'tf' : 'ahri'});
  }
});
