'use strict';
const $=id=>document.getElementById(id);
const t=new Tracker();
const countdown=new Finish();
let base=null, interval, saved=false, lastOrigin;
const roles=['C','T','X','S','F','B',''];
let cfg={bottom:true},index=0,own=false,expanded=false,tool=0,plans=[];
// The player selects a battlefield; bottom only describes where bars appear in it.
let arena='home';
function capture(){
  if(window.Hud && window.Hud.setScouting)window.Hud.setScouting(arena==='away'&&!t.locked);
}
function keep(snapshot){
  try{localStorage.setItem('s19last',JSON.stringify(snapshot));return true}
  catch(e){return false}
}
function enter(next){
  if(next==='home'&&expanded){
    expanded=false;window.Hud.expand(false);
  }
  arena=next;clearRound();capture();paint();
}
function returnHome(){
  const plan=plans[index];
  if(!plan||(!t.locked&&(t.empty||t.streak<2)))return enter('home');
  arena='return';own=true;
  if(!t.locked)t.toggle();
  capture();
  saved=keep({cells:t.current.slice(),cfg:{...cfg},mode:plan.mode});
  paint();
}
function paint(){
  const visiting=arena==='away', home=arena==='home', timed=!!countdown.snapshot;
  $('extra').hidden=!expanded;
  $('expand').setAttribute('aria-expanded',String(expanded));
  $('lock').hidden=false;
  $('lock').disabled=false;
  $('calibrate').hidden=!visiting||timed;
  $('finish').hidden=!visiting&&!timed;
  $('expand').hidden=home&&!base;
  $('lock').textContent=visiting?'回我方':'已到对手家';
  $('expand').textContent=expanded?'收起':visiting?'标记':home?'看原位':'看图';
  $('tools').hidden=!visiting||timed;
  if(countdown.snapshot)return paintFinish();
  $('finish').disabled=false;
  $('finish').textContent='3秒回位';
  $('expand').disabled=false;
  $('calibrate').disabled=false;
  $('moves').className='row';
  $('calibrate').textContent=t.locked?'重读':'校准';
  $('read').style.color='';
  if(home){
    plans=[];
    $('headline').innerHTML='<strong>我方战场</strong><span>侦察暂停</span>';
    $('moves').textContent='先在游戏点对手头像';
    $('read').textContent=base?'原位已确认 · 切好再点下方按钮':'可看整队建议 · 单步需确认原位';
    if(expanded&&base){
      $('small').innerHTML='<div class="grid own">'+board(allies({units:base}),true)+'</div>';
      $('hint').textContent='已确认的我方原位 · 首排靠前';
    }else $('extra').hidden=true;
    return;
  }
  const a=t.current;
  const result=Twin.solve(a,cfg);
  plans=result?result.plans:[];
  if(index>=plans.length)index=0;
  const p=plans[index];
  const n=a.filter(Boolean).length;
  $('headline').innerHTML=p?
    '<strong>'+p.call+'</strong><span>'+(p.risk?'高风险 · ':index?'备选 · ':'')+p.title+'</span>':
    '<strong>'+(n?'请标主 C':'等待棋盘')+'</strong><span>'+(cfg.bottom?'对手在下':'对手在上')+'</span>';
  $('moves').innerHTML=p?['yas','yone',p.mode==='bait'?'tf':'garen'].map(k=>'<b>'+Twin.units[k]+' '+Twin.pos(p.units[k])+'</b>').join(''):'<span>'+(n?'标记 → 点选敌方主 C':t.message)+'</span>';
  $('read').style.color=t.notice&&!t.locked&&p?'#ffce7c':'';
  $('read').textContent=(p?result.label+(p.hard?' 有控':p.blocked?' 拥挤':''):n?'缺少后排目标':'可手动标记')+
    ' · '+(t.locked?'锁定':t.notice&&p?t.notice:(cfg.bottom?'下半':'上半'))+' · '+n+'格';
  if(!visiting){
    $('headline').innerHTML='<strong>'+p.call+'</strong><span>回我方 · '+(p.risk?'高风险':'已锁定')+'</span>';
    $('read').textContent=result.label+' · '+(saved?'手动切回自己家':'未存档，手动回家');
  }else if(!n){
    $('headline').innerHTML='<strong>侦察对手</strong><span>'+(cfg.bottom?'下半场':'上半场')+'</span>';
    $('read').textContent='等血条稳定 · 也可手动标主 C';
  }
  if(!expanded)return;
  if(!p)own=false;
  $('view').textContent=cfg.bottom?'敌在下':'敌在上';
  $('switch').disabled=!p;$('switch').textContent=own?'看对手':'看推荐';
  $('role').textContent=tool===6?'擦除':'标'+Twin.enemy[roles[tool]];
  $('role').disabled=own;
  $('next').disabled=plans.length<2;
  const display=own?allies(p):Twin.rot(a,cfg.bottom);
  $('small').innerHTML='<div class="grid '+(own?'own':'enemy')+'">'+board(display,own,!own)+'</div>';
  $('hint').textContent=own?'己方上方为第 1 排 · 左 A 至右 G':'点格锁定 · 换家前先点「回我方」';
}
function clearRound(){
  clearInterval(interval);countdown.reset(t);index=0;tool=0;own=false;
}
function paintFinish(){
  const seconds=countdown.seconds(performance.now()), step=countdown.step;
  const changed=step.kind==='move'||step.kind==='swap';
  $('headline').innerHTML=seconds?'<strong>'+seconds+' 秒 · 手动回己方</strong><span>已锁定</span>':
    '<strong>倒计时结束</strong><span>'+(saved?'可复盘':'保存失败')+'</span>';
  $('moves').className='row quick';
  $('moves').textContent=seconds?step.label:changed?'实际换好了吗？':'保留原位';
  $('read').textContent=seconds?(step.kind==='hold'?step.reason:'按己方视角 · 仅手动调整'):
    changed?'点「已换」才更新我方原位':'下一轮请重新侦察';
  $('read').style.color='#ffce7c';
  $('lock').textContent=changed?'没换':'继续';
  $('lock').disabled=false;
  $('finish').textContent=seconds?'计时中':changed?'已换':'保持';
  $('finish').disabled=!!seconds||!changed;
  $('calibrate').disabled=true;
  $('expand').textContent=expanded?'收起':'看图';
  $('extra').hidden=!expanded;
  if(expanded){
    $('small').innerHTML='<div class="grid own">'+board(allies(step),true)+'</div>';
    $('hint').textContent='建议落位 · 首排靠前 · 左 A 至右 G';
  }
  if(!seconds)clearInterval(interval);
}
window.setConfig=next=>{
  const {base:confirmed,baseRevision,...options}=next;
  // Native recalibration and orientation changes resend the startup payload.
  // Preserve the more recent in-window confirmation until main sends a new origin.
  const origin=JSON.stringify([baseRevision,confirmed]);
  const restart=origin!==lastOrigin;
  if(restart){base=confirmed||null;lastOrigin=origin}
  cfg={...cfg,...options};
  enter(!restart&&arena==='away'?'away':'home');
};
window.pushFrame=raw=>{
  if(arena==='away'&&t.frame(raw,cfg.bottom)){index=0;paint()}
};
$('finish').onclick=()=>{
  if(countdown.snapshot){
    if(countdown.seconds(performance.now())>0||countdown.step.kind==='hold')return;
    base={...countdown.step.units};
    enter('home');
    try{localStorage.setItem('s19base',JSON.stringify(base))}
    catch(e){$('read').textContent='仅本次更新，回首页请核对原位'}
    return;
  }
  if(arena!=='away')return;
  if(!base){$('read').textContent='先确认我方原位，或点「回我方」';return}
  if(!countdown.start(t,base,cfg,performance.now())){
    $('read').textContent='先确认敌方目标和己方名单';return;
  }
  arena='return';capture();
  saved=keep(countdown.snapshot);
  own=true;
  interval=setInterval(paintFinish,120);
  paint();
};
$('lock').onclick=()=>{
  if(countdown.snapshot)enter('home');
  else if(arena==='away')returnHome();
  else enter('away');
};
$('expand').onclick=()=>{expanded=!expanded;own=arena!=='away';window.Hud.expand(expanded);paint()};
$('view').onclick=()=>{window.Hud.setBottom(!cfg.bottom)};
$('switch').onclick=()=>{own=!own;paint()};
$('calibrate').onclick=()=>{if(t.locked)enter('away');else window.Hud.calibrate()};
$('next').onclick=()=>{index=(index+1)%plans.length;paint()};
$('role').onclick=()=>{tool=(tool+1)%roles.length;paint()};
$('small').onclick=e=>{
  const b=e.target.closest('button[data-cell]');if(!b||own||arena!=='away')return;
  const i=+b.dataset.cell;t.edit(cfg.bottom?27-i:i,roles[tool]);index=0;capture();paint();
};
paint();
