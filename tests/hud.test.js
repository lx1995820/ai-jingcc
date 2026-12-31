const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
function simulate(){
  const elements={},data=new Map();
  const get=id=>elements[id]||(elements[id]={style:{},setAttribute(){}});
  let now=0, tick;
  const win={
    document:{getElementById:get},
    localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},
    performance:{now:()=>now},setInterval:fn=>(tick=fn,1),clearInterval:()=>{tick=null},
    Hud:{expand(){}}
  };
  win.window=win;
  vm.createContext(win);
  const src=f=>fs.readFileSync(path.join(__dirname,'../web',f),'utf8');
  for(const [,f] of src('hud.html').matchAll(/<script src="(\w+.js)"/g))vm.runInContext(src(f),win);
  const frame=Object.assign(Array(28).fill(0),{0:1,23:1,24:1});
  win.setConfig({bottom:false,level:8,baseRevision:10,base:{garen:3,yas:20,yone:19,leo:9,ks:8,vie:11,kayn:14,ahri:22}});
  win.pushFrame(frame);win.pushFrame(frame);
  return {get,win,data,advance:ms=>{now+=ms;if(tick)tick()}};
}
test('HUD switches to a single confirmed move, freezes input and keeps only a local board snapshot',()=>{
  const {get,win,data,advance}=simulate();
  get('expand').onclick();
  get('small').onclick({target:{closest:()=>({dataset:{cell:'0'}})}});
  assert.equal(get('finish').disabled,false);
  get('finish').onclick();
  assert.match(get('headline').innerHTML,/3.*回/);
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
  assert.match(get('headline').innerHTML,/等待棋盘/);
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
  get('finish').onclick();
  assert.match(get('read').textContent,/我方原位/);
});
test('changing the scouting half after accepting a move must not restore an older origin',()=>{
  const {get,win,advance}=simulate();
  const mark=i=>get('small').onclick({target:{closest:()=>({dataset:{cell:String(i)}})}});
  mark(0);get('finish').onclick();advance(3100);get('finish').onclick();
  win.setConfig({bottom:true,level:8,baseRevision:10,base:{garen:3,yas:20,yone:19,leo:9,ks:8,vie:11,kayn:14,ahri:22}});
  const frame=Object.assign(Array(28).fill(0),{27:1,4:1,3:1});
  win.pushFrame(frame);win.pushFrame(frame);mark(27);
  get('finish').onclick();
  assert.equal(get('moves').textContent,'先不动');
});
