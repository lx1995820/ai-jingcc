const test=require('node:test');
const assert=require('node:assert/strict');
const Tracker=require('../web/tracker.js');
const E=require('../web/engine.js');
const right=E.sample(0).map(t=>Number(!!t));
const left=right.map((_,i)=>right[E.mirror(i)]);
const empty=Array(28).fill(0);
test('two stable frames, mirror alert, no manual mark carried across opponents',()=>{
  const t=new Tracker();
  assert.equal(t.frame(right,false),false);
  assert.equal(t.frame(right,false),true);
  assert.equal(t.notice,'');
  assert.equal(t.frame(left,false),false);
  assert.equal(t.frame(left,false),true);
  assert.equal(t.notice,'疑似换边');
  t.edit(0,'C');
  t.frame(right,false);t.frame(right,false);
  assert.equal(t.current[0],'C');
  t.toggle();
  t.frame(right,false);t.frame(right,false);
  assert.equal(t.current.includes('C'),false);
});
test('lower scouting board rotates once, rejects empty and unstable input',()=>{
  const t=new Tracker();
  const raw=right.slice().reverse();
  t.frame(raw,true); t.frame(raw,true);
  assert.deepEqual(t.current,E.scan(right,false));
  t.frame(empty,true);t.frame(empty,true);
  assert.ok(t.current.some(Boolean));
  t.frame(empty,true);
  assert.ok(!t.current.some(Boolean));
  t.frame(raw,true);t.frame(raw,true);
  assert.ok(t.current.some(Boolean));
  for(let n=0;n<6;n++)t.frame(n%2?raw:left,true);
  assert.ok(!t.current.some(Boolean));
});
test('both corners stay occupied: a moving escort is not a carry swap',()=>{
  const t=new Tracker();
  for(const escort of [7,13]){
    const raw=Object.assign(Array(28).fill(0),{0:1,6:1,[escort]:1,24:1,25:1});
    t.frame(raw,false);t.frame(raw,false);
  }
  assert.equal(t.current[13],'B');
  assert.equal(t.notice,'');
});
test('explicit lock ignores screen changes and unlock resets stale boards',()=>{
  const t=new Tracker();
  t.frame(left,false);t.frame(left,false);t.toggle();
  for(let n=0;n<10;n++)t.frame(empty,false);
  assert.deepEqual(t.current,E.scan(left,false));
  t.toggle();assert.equal(t.locked,false);
  assert.deepEqual(t.current,Array(28).fill(''));
});
