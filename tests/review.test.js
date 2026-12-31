'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Review=require('../web/review.js');

const sample={
  cells:Object.assign(Array(28).fill(''),{6:'C',21:'T',23:'F'}),
  cfg:{bottom:true,level:8,flex:'ahri',risk:'auto',color:0,switches:false},
  mode:'pull'
};
const observation={outcome:'负',first:'前排',factor:'不明'};

test('only playable, image-free board snapshots can be restored',()=>{
  assert.equal(Review.valid(sample),true);
  assert.equal(Review.valid({...sample,cfg:{risk:'bold',flex:'tf'},mode:'bait'}),true);
  assert.equal(Review.valid(null),false);
  assert.equal(Review.valid({}),false);
  for(const invalid of [{mode:'solo'},{mode:'constructor'},{mode:'bait'},
    {cells:sample.cells.slice(1)},{cells:Array(28)},{cells:Array(28).fill('')},
    {cells:['<img>',...sample.cells.slice(1)]},{cells:['C',...sample.cells.slice(1)]},
    {cfg:null},{cfg:{level:'9'}},{cfg:{color:8}},{cfg:{risk:'danger'}},{cfg:{bottom:1}},
    {cfg:{photo:'data:image/jpeg'}},{photo:'data:image/jpeg'}]){
    assert.equal(Review.valid({...sample,...invalid}),false);
  }
});

test('one-step changes must preserve legal cells and the exact selected roster',()=>{
  const own={yas:0,yone:7,garen:12,leo:4,ks:6,vie:21,kayn:22,ahri:27};
  assert.equal(Review.valid({...sample,own}),true);
  for(const invalid of [null,{...own,yas:1.5},{...own,yas:7},{...own,yas:-1},{...own,yas:28},{...own,nid:8},
    {yas:0,yone:7,garen:12,leo:4,ks:6,vie:21,kayn:22,tf:27}]){
    assert.equal(Review.valid({...sample,own:invalid}),false);
  }
});

test('review distinguishes wrong opening target from timing, control and equipment',()=>{
  assert.match(Review.advice(observation),/盖伦/);
  assert.match(Review.advice({...observation,first:'主 C'}),/永恩/);
  assert.match(Review.advice({...observation,first:'没看清'}),/回放|录像/);
  assert.match(Review.advice({...observation,factor:'控制'}),/控/);
  assert.match(Review.advice({...observation,factor:'星装差'}),/星级/);
  assert.match(Review.advice({...observation,factor:'来不及换'}),/一步|一手/);
});

test('only the newest 20 rounds survive reload, delete affects just one round',()=>{
  const data=new Map();
  const storage={getItem:key=>data.get(key),setItem:(key,s)=>data.set(key,s)};
  const log=new Review.Journal(storage);
  for(let i=0;i<22;i++)log.add(sample,observation,100+i);
  const loaded=new Review.Journal(storage);
  assert.equal(loaded.rows.length,20);
  assert.equal(loaded.rows[0].at,121);
  assert.equal(loaded.rows[19].at,102);
  assert.deepEqual(loaded.rows[0].snapshot,sample);
  loaded.remove(1);
  const shorter=new Review.Journal(storage);
  assert.equal(shorter.rows.length,19);
  assert.equal(shorter.rows[1].at,119);
  shorter.clear();
  assert.deepEqual(new Review.Journal(storage).rows,[]);
});

test('malformed records cannot inject text, and failed writes preserve the prior list',()=>{
  const entry={at:200,snapshot:sample,...observation};
  const storage={getItem:()=>JSON.stringify([null,{...entry,outcome:'<img>'},{...entry,first:'constructor'},entry]),
    setItem(){throw new Error('quota')}};
  const log=new Review.Journal(storage);
  assert.deepEqual(log.rows,[entry]);
  assert.throws(()=>log.add(sample,observation),/quota/);
  assert.throws(()=>log.remove(0),/quota/);
  assert.deepEqual(log.rows,[entry]);
});

test('review sheet switches to the saved overlay and reopens exactly its selected plan',t=>{
  const data=new Map(),panel={};
  const overlay={...sample,cells:Object.assign([...sample.cells],{1:'S'}),mode:'guard',
    own:{yas:0,yone:7,garen:12,leo:4,ks:6,vie:21,kayn:22,ahri:27}};
  const saved=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)
  }});
  global.document={getElementById:()=>panel};
  t.after(()=>{
    delete global.document;
    if(saved)Object.defineProperty(globalThis,'localStorage',saved);
    else delete global.localStorage;
  });
  let loaded;
  const show=(_,__,html)=>{panel.innerHTML=html};
  const click=(review,value)=>panel.onclick({target:{closest:()=>({dataset:{review,value}})}});
  Review.open(sample,overlay,show,s=>{loaded=s});
  assert.match(panel.innerHTML,/当前棋盘/);
  click('source','1');
  assert.match(panel.innerHTML,/双坦护航/);
  assert.match(panel.innerHTML,/亚索 A1/);
  click('first','0');
  click('save');
  Review.open(null,null,show,s=>{loaded=s});
  assert.match(panel.innerHTML,/双坦护航/);
  click('load','0');
  assert.deepEqual(loaded,overlay);
  click('remove','0');
  assert.match(panel.innerHTML,/确认删除/);
  assert.equal(new Review.Journal(localStorage).rows.length,1);
  click('remove','0');
  assert.equal(new Review.Journal(localStorage).rows.length,0);
  localStorage.setItem=()=>{throw new Error('quota')};
  Review.open(sample,null,show,()=>{});
  click('outcome','1');
  click('save');
  assert.match(panel.innerHTML,/未保存|保存失败/);
  localStorage.getItem=()=>{throw new Error('denied')};
  Review.open(sample,null,show,()=>{});
  assert.match(panel.innerHTML,/无法读取/);
});
