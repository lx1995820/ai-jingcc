const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
function simulate(startScouting=true){
  const elements={},data=new Map();
  const capture=[];
  const get=id=>elements[id]||(elements[id]={style:{},setAttribute(k,v){this[k]=v}});
  let now=0, tick;
  const win={
    document:{getElementById:get},
    localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},
    performance:{now:()=>now},setInterval:fn=>(tick=fn,1),clearInterval:()=>{tick=null},
    Hud:{expand(){},setScouting:on=>capture.push(on)}
  };
  win.window=win;
  vm.createContext(win);
  const src=f=>fs.readFileSync(path.join(__dirname,'../web',f),'utf8');
  for(const [,f] of src('hud.html').matchAll(/<script src="(\w+.js)"/g))vm.runInContext(src(f),win);
  const frame=Object.assign(Array(28).fill(0),{0:1,23:1,24:1});
  win.setConfig({bottom:false,level:8,baseRevision:10,base:{garen:3,yas:20,yone:19,leo:9,ks:8,vie:11,kayn:14,ahri:22}});
  if(startScouting)get('lock').onclick();
  win.pushFrame(frame);win.pushFrame(frame);
  return {get,win,data,capture,frame,advance:ms=>{now+=ms;if(tick)tick()}};
}
test('home ignores stable board frames until user confirms the opponent arena',()=>{
  const {get,win,capture,frame}=simulate(false);
  assert.match(get('lock').textContent,/已到对手家/);
  assert.equal(capture.at(-1),false);
  assert.doesNotMatch(get('read').textContent,/A1/);
  get('lock').onclick();
  assert.equal(capture.at(-1),true);
  win.pushFrame(frame);
  assert.doesNotMatch(get('read').textContent,/A1/);
  win.pushFrame(frame);
  assert.match(get('read').textContent,/A1/);
});
test('normal return works without a baseline, retains the enemy and drops old marks on next visit',()=>{
  const {get,win,capture,frame,data}=simulate(false);
  win.setConfig({bottom:false});
  get('lock').onclick();
  win.pushFrame(frame);win.pushFrame(frame);
  get('expand').onclick();
  get('small').onclick({target:{closest:()=>({dataset:{cell:'0'}})}});
  assert.equal(capture.at(-1),false);
  assert.match(get('lock').textContent,/回我方/);
  get('lock').onclick();
  const saved=JSON.parse(data.get('s19last'));
  assert.equal(saved.cells[0],'C');
  assert.ok(!saved.own);
  const moves=get('moves').innerHTML;
  assert.match(moves,/亚索/);
  assert.match(get('small').innerHTML,/亚索/);
  for(let i=0;i<8;i++)win.pushFrame(frame.slice().reverse());
  assert.equal(get('moves').innerHTML,moves);
  assert.match(get('read').textContent,/A1/);
  get('lock').onclick();
  assert.doesNotMatch(get('read').textContent,/A1/);
  win.pushFrame(frame);win.pushFrame(frame);
  assert.match(get('read').textContent,/推测/);
});
test('do not freeze a stale board if a different frame just appeared',()=>{
  const {get,win,frame,data,capture}=simulate();
  win.pushFrame(frame.slice().reverse());
  get('lock').onclick();
  assert.equal(data.has('s19last'),false);
  assert.equal(capture.at(-1),false);
});
test('an empty return collapses the expanded board even when no origin was confirmed',()=>{
  const {get,win}=simulate(false);
  win.setConfig({bottom:true});
  get('lock').onclick();get('expand').onclick();
  assert.equal(get('expand')['aria-expanded'],'true');
  get('lock').onclick();
  assert.equal(get('expand')['aria-expanded'],'false');
  assert.equal(get('extra').hidden,true);
  assert.equal(get('expand').hidden,true);
});
test('re-read clears the old target and resumes detection in the same arena',()=>{
  const {get,win,capture,frame}=simulate();
  get('expand').onclick();
  get('small').onclick({target:{closest:()=>({dataset:{cell:'0'}})}});
  assert.equal(capture.at(-1),false);
  assert.equal(get('calibrate').textContent,'重读');
  get('calibrate').onclick();
  assert.equal(capture.at(-1),true);
  assert.doesNotMatch(get('read').textContent,/A1/);
  const opposite=frame.map((v,i)=>frame[7*Math.floor(i/7)+6-i%7]);
  win.pushFrame(opposite);win.pushFrame(opposite);
  assert.match(get('read').textContent,/G1/);
});
test('HUD switches to a single confirmed move, freezes input and keeps only a local board snapshot',()=>{
  const {get,win,data,advance}=simulate();
  get('expand').onclick();
  get('small').onclick({target:{closest:()=>({dataset:{cell:'0'}})}});
  assert.equal(get('finish').disabled,false);
  get('finish').onclick();
  assert.match(get('headline').innerHTML,/3.*回/);
  assert.equal(get('tools').hidden,true);
  assert.equal(get('calibrate').hidden,true);
  assert.match(get('moves').textContent,/G3→B3/);
  assert.equal(get('finish').disabled,true);
  const snapshot=JSON.parse(data.get('s19last'));
  assert.deepEqual(Object.keys(snapshot).sort(),['cells','cfg','mode','own']);
  assert.equal(snapshot.own.yas,15);
  assert.equal('base' in snapshot.cfg,false);
  assert.equal('baseRevision' in snapshot.cfg,false);
  for(let i=0;i<5;i++)win.pushFrame(Array(28).fill(0));
  advance(3200);
  assert.match(get('headline').innerHTML,/结束/);
  assert.doesNotMatch(get('moves').textContent,/→/);
  get('lock').onclick();
  assert.equal(get('finish').textContent,'3秒回位');
  assert.match(get('headline').innerHTML,/我方/);
  for(let i=0;i<4;i++)win.pushFrame(Object.assign(Array(28).fill(0),{6:1,22:1,23:1}));
  assert.doesNotMatch(get('read').textContent,/G1/);
});
test('double tap cannot accept a proposed move; only confirmation updates the next origin',()=>{
  const {get,data,advance}=simulate();
  get('small').onclick({target:{closest:()=>({dataset:{cell:'0'}})}});
  get('finish').onclick();get('finish').onclick();
  assert.equal(data.has('s19base'),false);
  advance(3100);
  assert.equal(get('finish').disabled,false);
  get('finish').onclick();
  assert.equal(JSON.parse(data.get('s19base')).yas,15);
  assert.equal(get('finish').textContent,'3秒回位');
});
test('no baseline: explain the prerequisite instead of pretending to know ally positions',()=>{
  const {get,win}=simulate();
  win.setConfig({bottom:true});
  get('lock').onclick();
  get('finish').onclick();
  assert.match(get('read').textContent,/我方原位/);
});
test('changing the scouting half after accepting a move must not restore an older origin',()=>{
  const {get,win,advance}=simulate();
  const mark=i=>get('small').onclick({target:{closest:()=>({dataset:{cell:String(i)}})}});
  mark(0);get('finish').onclick();advance(3100);get('finish').onclick();
  win.setConfig({bottom:true,level:8,baseRevision:10,base:{garen:3,yas:20,yone:19,leo:9,ks:8,vie:11,kayn:14,ahri:22}});
  get('lock').onclick();
  const frame=Object.assign(Array(28).fill(0),{27:1,4:1,3:1});
  win.pushFrame(frame);win.pushFrame(frame);mark(27);
  get('finish').onclick();
  assert.equal(get('moves').textContent,'先不动');
});
