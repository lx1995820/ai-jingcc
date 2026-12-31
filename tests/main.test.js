const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
function page(){
  const data=new Map(), elements={},listeners={};
  const get=id=>elements[id]||(elements[id]={style:{},focus(){},appendChild(){},querySelector(){return get('cell')},setAttribute(){}});
  const win={document:{getElementById:get,body:get('bodyEl'),querySelectorAll:()=>[],querySelector:()=>get('foot'),
    addEventListener:(id,fn)=>listeners[id]=fn},
    addEventListener:(id,fn)=>listeners[id]=fn,
    matchMedia:()=>({addListener(){}}),localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},
    setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},performance:{now:()=>0},
    Native:{isRunning:()=>false,startCapture:json=>data.set('live',JSON.parse(json))}};
  win.window=win;
  vm.createContext(win);
  const src=f=>fs.readFileSync(path.join(__dirname,'../web',f),'utf8');
  for(const [,f] of src('index.html').matchAll(/<script src="(\w+.js)"/g))vm.runInContext(src(f),win);
  const click=dataset=>listeners.click({target:{closest:()=>({dataset,closest:selector=>selector==='#baseGrid'})}});
  return {get,data,click,act:action=>click({action})};
}
test('main only supplies manually confirmed units to the capture session; occupied cells swap',()=>{
  const {act,click,data}=page();
  act('live');
  assert.ok(!data.get('live').base);
  act('baseline');
  click({cell:'20'});click({cell:'19'});
  act('confirmBase');act('live');
  assert.equal(data.get('live').base.yas,19);
  assert.equal(data.get('live').base.yone,20);
  act('baseline');act('forgetBase');act('live');
  assert.ok(!data.get('live').base);
});
test('the timed exercise is isolated from the actual board and capture origin',()=>{
  const {get,data,act}=page();
  const initial=data.get('s19v1');
  act('practice');
  assert.match(get('body').innerHTML,/G3→B3/);
  act('close');act('live');
  assert.equal(data.get('s19v1'),initial);
  assert.ok(!data.get('live').base);
});
