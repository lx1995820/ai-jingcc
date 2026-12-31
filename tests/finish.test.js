'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../web/engine');
const Tracker=require('../web/tracker');
const Finish=require('../web/finish');
const base={garen:3,yas:20,yone:19,leo:9,ks:8,vie:11,kayn:14,ahri:22};
const raw=Object.assign(Array(28).fill(0),{0:1,23:1,24:1});
function scout(){
  const t=new Tracker();
  t.frame(raw,false);t.frame(raw,false);
  return t;
}
test('3s freezes the marked enemy on switching home and never restarts on tick or tap',()=>{
  const t=scout(), run=new Finish();
  t.edit(0,'C');
  const cfg={level:8,bottom:false};
  assert.equal(run.start(t,base,cfg,1000),true);
  assert.equal(run.step.label,'亚索 G3→B3');
  assert.equal(run.snapshot.own.yas,15);
  assert.equal(run.snapshot.cells[0],'C');
  assert.equal(run.seconds(1000),3);
  assert.equal(run.seconds(2000),2);
  assert.equal(run.start(t,base,cfg,2300),false);
  assert.equal(run.seconds(3999),1);
  assert.equal(run.seconds(4000),0);
  for(let i=0;i<6;i++)t.frame(raw.slice().reverse(),false);
  assert.equal(t.current[0],'C');
  assert.equal(run.seconds(9000),0);
  run.reset(t);
  assert.equal(t.locked,false);
  assert.equal(t.current.some(Boolean),false);
  assert.equal(run.snapshot,null);
});
test('no position, stale frame or missing target cannot start a countdown',()=>{
  for(const b of [null,{}, {...base,yas:19}]){
    const t=scout();
    assert.equal(new Finish().start(t,b,{},0),false);
    assert.equal(t.locked,false);
  }
  const t=scout();
  t.frame(Array(28).fill(0),false);
  assert.equal(new Finish().start(t,base,{},0),false);
  assert.equal(new Finish().start(new Tracker(),base,{},0),false);
});
test('without a manual carry the locked preview gives no move and saves no guessed change',()=>{
  const t=scout(), run=new Finish();
  assert.equal(run.start(t,base,{},0),true);
  assert.ok(t.locked);
  assert.equal(run.step.kind,'hold');
  assert.deepEqual(run.snapshot.own,base);
});
