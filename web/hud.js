'use strict';
const $=id=>document.getElementById(id);
const t=new Tracker();
const roles=['C','T','X','S','F','B',''];
let cfg={bottom:true},index=0,own=false,expanded=false,tool=0,plans=[];
function paint(){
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
  $('read').textContent=(t.locked?'锁定':t.notice&&p?t.notice:(cfg.bottom?'下半':'上半'))+' · '+n+' 人 · '+
    (p?(result.mark?'主 C ':'推测 ')+Twin.pos(result.target.i)+(p.hard?' 有控':p.blocked?' 拥挤':''):n?'缺少后排目标':'可手动标记');
  $('lock').disabled=!n;$('lock').textContent=t.locked?'继续':'锁定';
  $('expand').textContent=expanded?'收起':'标记';
  $('extra').hidden=!expanded;
  if(!expanded)return;
  if(!p)own=false;
  $('view').textContent=cfg.bottom?'敌在下':'敌在上';
  $('switch').disabled=!p;$('switch').textContent=own?'看对手':'看己方';
  $('role').textContent=tool===6?'擦除':'标'+Twin.enemy[roles[tool]];
  $('role').disabled=own;
  $('next').disabled=plans.length<2;
  const display=own?allies(p):Twin.rot(a,cfg.bottom);
  $('small').innerHTML='<div class="grid '+(own?'own':'enemy')+'">'+board(display,own,!own)+'</div>';
  $('hint').textContent=own?'己方上方为第 1 排 · 左 A 至右 G':'点格锁定 · 点「标」换角色 · 继续重读';
}
window.setConfig=next=>{
  cfg={...cfg,...next};index=0;t.reset();paint();
};
window.pushFrame=raw=>{
  if(t.frame(raw,cfg.bottom)){index=0;paint()}
};
$('lock').onclick=()=>{t.toggle();if(!t.locked){index=0;tool=0}paint()};
$('expand').onclick=()=>{expanded=!expanded;own=false;window.Hud.expand(expanded);paint()};
$('view').onclick=()=>{window.Hud.setBottom(!cfg.bottom)};
$('switch').onclick=()=>{own=!own;paint()};
$('calibrate').onclick=()=>{window.Hud.calibrate()};
$('next').onclick=()=>{index=(index+1)%plans.length;paint()};
$('role').onclick=()=>{tool=(tool+1)%roles.length;paint()};
$('small').onclick=e=>{
  const b=e.target.closest('button[data-cell]');if(!b||own)return;
  const i=+b.dataset.cell;t.edit(cfg.bottom?27-i:i,roles[tool]);index=0;paint();
};
paint();
