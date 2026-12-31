(function(root){
  'use strict';
  const node=typeof module!=='undefined';
  const Twin=node?require('./engine.js'):root.Twin;
  const Step=node?require('./step.js'):root.Step;
  const options={level:[8,9],flex:['ahri','tf'],risk:['safe','auto','bold'],switches:[true,false],bottom:[true,false],color:[0,1,2]};
  const roles=['',...Object.keys(Twin.enemy)];
  const fields={outcome:['胜','负','未记'],first:['前排','主 C','其他','没看清'],factor:['控制','星装差','来不及换','不明']};
  const plain=o=>!!o && typeof o==='object' && Object.getPrototypeOf(o)===Object.prototype;
  const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  function findPlan({cells,cfg,mode}){
    const result=Twin.solve(cells,cfg);
    return result && result.plans.find(p=>p.mode===mode);
  }
  function valid(value){
    if(!plain(value) || !Object.keys(value).every(k=>['cells','cfg','mode','own'].includes(k)))return false;
    const {cells,cfg}=value;
    if(!Array.isArray(cells)||cells.length!==28||!Array.from(cells).every(role=>roles.includes(role)))return false;
    if(['C','S'].some(role=>cells.indexOf(role)!==cells.lastIndexOf(role)))return false;
    if(!plain(cfg)||!Object.keys(cfg).every(k=>has(options,k)&&options[k].includes(cfg[k])))return false;
    const p=findPlan(value);
    if(!p || !has(value,'own'))return !!p;
    return plain(value.own) && Step.valid(value.own,p);
  }
  function advice({outcome,first,factor}){
    if(factor==='控制')return '先标出控制位。下次让盖伦或蕾欧娜先接，观察亚索能否在被控前出手。';
    if(factor==='星装差')return '先找星级和装备相近的对局，再比较同一侧的两种摆法。';
    if(factor==='来不及换')return '提前摆好双核。临场只留一步，观察亚索换到空侧后先打到谁。';
    if(first==='没看清')return '看回放时先暂停在亚索第一次普攻，记下目标和挡路的棋子。';
    if(first==='前排')return '试让盖伦先接，亚索贴空侧。如果仍先打前排，留意第二个目标有没有变化。';
    if(first==='主 C')return outcome==='胜'?'同侧再试一次，观察永恩能否及时跟进，别只看输赢。':'已碰到主 C。下次保持亚索位置，观察永恩能否及时跟进。';
    return '标记实际的第一目标，下次只挪亚索一格，对照第一击的落点。';
  }
  const key='s19.review.v1';
  const allowed=r=>plain(r)&&Object.keys(r).length===5&&Number.isSafeInteger(r.at)&&r.at>=0&&r.at<=8640000000000000&&
    Object.keys(fields).every(k=>fields[k].includes(r[k]))&&valid(r.snapshot);
  class Journal {
    constructor(storage){
      this.storage=storage;
      const rows=JSON.parse(storage.getItem(key)||'[]');
      if(!Array.isArray(rows))throw new Error('invalid journal');
      this.rows=rows.slice(0,20).filter(allowed);
    }
    write(rows){
      this.storage.setItem(key,JSON.stringify(rows));
      this.rows=rows;
    }
    add(snapshot,{outcome,first,factor},at=Date.now()){
      const entry={snapshot,outcome,first,factor,at};
      if(!allowed(entry))throw new Error('invalid review');
      this.write([entry,...this.rows.slice(0,19)]);
    }
    remove(index){this.write(this.rows.filter((_,i)=>i!==index))}
    clear(){this.write([])}
  }
  function coordinates(snapshot){
    const units=snapshot.own || findPlan(snapshot).units;
    return ['yas','yone','garen'].map(k=>Twin.units[k]+' '+Twin.pos(units[k])).join('　');
  }
  const title=s=>Twin.modes[s.mode][0]+(s.own?' · 一步调整':'');
  function group(key,labels,selected){
    return '<div class="seg">'+labels.map((text,i)=>'<button data-review="'+key+'" data-value="'+i+
      '" aria-pressed="'+(selected===text)+'" class="'+(selected===text?'active':'')+'">'+text+'</button>').join('')+'</div>';
  }
  function historyRow(row,i,pending){
    const date=new Date(row.at);
    const when=(date.getMonth()+1)+'/'+date.getDate()+' '+date.toTimeString().slice(0,5);
    return '<article><div class="rv-meta"><b>'+title(row.snapshot)+'</b><time>'+when+'</time></div>'+
      '<p>'+coordinates(row.snapshot)+'</p><p>'+row.outcome+' · 首击 '+row.first+' · 干扰 '+row.factor+'</p>'+
      '<p>'+advice(row)+'</p><div class="rv-actions">'+
      '<button data-review="load" data-value="'+i+'">回看棋盘</button>'+
      '<button data-review="remove" data-value="'+i+'">'+(pending===i?'确认删除':'删除')+'</button></div></article>';
  }
  function open(current,last,show,onLoad){
    const snapshots=[current,last].map(s=>valid(s)?s:null);
    const names=['当前棋盘','上次浮窗'];
    let source=snapshots[0]?0:1, pending=null, journal, saved=false, status='';
    const blank={outcome:'未记',first:'没看清',factor:'不明'};
    let form={...blank};
    try{journal=new Journal(localStorage)}catch(e){status='无法读取本机记录，本次仅预览。'}
    show('review','站位复盘','<div id="rv"></div>');
    const panel=document.getElementById('rv');
    function render(){
      const snapshot=snapshots[source];
      const rows=journal?journal.rows:[];
      const picker=snapshots.every(Boolean)?group('source',names,names[source]):'';
      const dirty=Object.keys(fields).some(k=>form[k]!==blank[k]);
      panel.innerHTML=(snapshot?picker+
        '<div class="rv-pick"><b>'+names[source]+' · '+title(snapshot)+'</b><p>'+coordinates(snapshot)+'</p></div>'+
        '<h3>本轮结果</h3>'+group('outcome',fields.outcome,form.outcome)+
        '<h3>亚索第一击打到谁？</h3>'+group('first',fields.first,form.first)+
        '<h3>主要干扰</h3>'+group('factor',fields.factor,form.factor)+
        '<div class="rv-tip"><b>下一局对照</b><p>'+advice(form)+'</p></div>'+
        '<button class="cta" data-review="save" '+(!journal||saved||!dirty?'disabled':'')+'>'+
          (saved?'已记下本轮':'记录本轮')+'</button>':
        '<p>请先在棋盘标记敌方主 C，或选用一个练习局面。</p>')+
        '<div role="status">'+status+'</div>'+
        '<div class="rv-meta"><h3>最近复盘 · '+rows.length+'</h3>'+
        (rows.length?'<button data-review="clear">'+(pending==='all'?'确认清空':'清空')+'</button>':'')+'</div>'+
        '<p>本机保留最近 20 条，不存截图。坐标是建议位置，实际操作和战果由你核对。</p>'+
        rows.map((row,i)=>historyRow(row,i,pending)).join('');
    }
    panel.onclick=e=>{
      const button=e.target.closest('button[data-review]');
      if(!button||button.disabled)return;
      const key=button.dataset.review, i=Number(button.dataset.value);
      const confirm=pending;
      pending=null;
      if(journal)status='';
      if(key==='load')return onLoad(journal.rows[i].snapshot);
      if(key==='source' && i!==source){source=i;form={...blank};saved=false}
      if(has(fields,key) && form[key]!==fields[key][i]){
        form[key]=fields[key][i];saved=false;
      }
      try{
        if(key==='save'){journal.add(snapshots[source],form);saved=true}
        if(key==='remove'){
          if(confirm===i){journal.remove(i);saved=false}
          else pending=i;
        }
        if(key==='clear'){
          if(confirm==='all'){journal.clear();saved=false}
          else pending='all';
        }
      }catch(err){status='未保存更改，请检查本机存储空间和权限。'}
      render();
    };
    render();
  }
  const api={valid,advice,Journal,open};
  if(node)module.exports=api;
  else root.Review=api;
})(this);
