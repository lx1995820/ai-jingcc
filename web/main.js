'use strict';
const $=id=>document.getElementById(id);
const {sample,solve,pos,rot,mirror,units,enemy,marked,scan}=Twin;
const native=window.Native;
const defaults={level:8,risk:'auto',flex:'ahri',bottom:true,color:0,switches:false};
let cfg={...defaults}, scene=0, cells=sample(), active=0, origin='示例', running=!!(native&&native.isRunning());
let result,plan,editor=null,role='C',draft,modal='',pic='',timer;
let base=null, baseDraft, selected=-1, rehearsal, previousFocus, replay=null;
function stored(key){
  try{return JSON.parse(localStorage.getItem(key))}catch(e){return null}
}
function liveConfig(){return JSON.stringify({...cfg,base,baseRevision:Date.now()})}
function syncConfig(){if(running)native.updateConfig(liveConfig())}
const labels=['右角空档','双 C 分边','控制封边','前排铺满'];
const styleNames={safe:'保守',auto:'均衡',bold:'激进'};
try{
  const saved=JSON.parse(localStorage.getItem('s19v1'));
  if(saved){
    cfg={...defaults,...saved.cfg};
    cells=saved.cells;origin=saved.origin;scene=saved.scene;
  }
}catch(e){}
// A saved layout is a template, not a fresh confirmation on launch.
window.addEventListener('storage',e=>{
  if(e.key!=='s19base'||!running)return;
  const next=stored('s19base');
  base=Step.valid(next,solve(sample(),cfg).plans[0])?next:null;
  paint();
});
function save(){
  try{localStorage.setItem('s19v1',JSON.stringify({cfg,cells,origin,scene}));}catch(e){}
}
function toast(t){
  clearTimeout(timer);$('toast').textContent=t;$('toast').hidden=false;
  timer=setTimeout(()=>$('toast').hidden=true,2800);
}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
document.querySelectorAll('.axis').forEach(el=>el.innerHTML=[...'ABCDEFG'].map(c=>'<span>'+c+'</span>').join(''));
const keys=['yas','yone','garen'];
const coords=p=>'<div class="coords">'+keys.map(k=>'<strong class="'+k+'">'+units[k]+' <b>'+pos(p.units[k])+'</b></strong>').join('')+'</div>';
const buttons=(ary,key,index)=>ary.map((t,i)=>'<button data-'+key+'="'+i+'" class="'+(i===index?'active':'')+'">'+t+'</button>').join('');
function paint(){
  result=solve(cells,cfg);
  plan=result&&result.plans[active];
  $('origin').textContent=origin+' · '+cells.filter(Boolean).length+' 格';
  $('level').textContent=cfg.level+' 人 · '+styleNames[cfg.risk];
  $('enemy').innerHTML=board(cells,false,true);
  if(base&&!Step.valid(base,plan||solve(sample(),cfg).plans[0]))base=null;
  const step=Step.suggest(base,result);
  $('single').innerHTML=base?'<strong>'+step.label+'</strong>　'+step.reason:
    '看整队推荐无需录入。使用 3 秒回位前请确认我方原位。';
  $('ours').innerHTML=board(allies(replay?{units:replay}:plan),true);
  $('tip').innerHTML=replay?'<h1>一步回看<span>当时建议</span></h1>'+coords({units:replay})+
    '<div class="note">点下方方案可切回整队推荐。回看不会更新我方原位。</div>':plan?
    '<h1>'+plan.call+'<span>'+(active?'备选 · ':'' )+plan.title+'</span></h1>'+coords(plan)+
    '<div class="note">'+plan.read+(plan.risk?' <b style="color:#ffbd88">高风险</b>':!result.mark?'请标主 C':'')+'</div>':
    '<h1>先标一个敌方主 C</h1><div class="note">点上半场任意格，补充主坦和控制可改善建议。</div>';
  $('detail').textContent=replay?'复盘图为当时的一步建议，请对照实际落位和首击目标。':plan?plan.reason:'等待对手站位';
  $('modes').innerHTML=result?buttons(result.plans.map(x=>x.title+(x.risk?' !':'')),'mode',replay?-1:active):'';
  $('scenes').innerHTML=buttons(labels,'scene',scene);
  $('go').className=running?'running':'';
  $('go').innerHTML=icon(running?'stop':'scan')+(running?'停止屏幕分析':native?'开启实时分析':'预览实时浮窗');
  save();
}
function show(id,title,html){
  clearInterval(rehearsal);
  if(!modal)previousFocus=document.activeElement;
  modal=id;$('title').textContent=title;$('body').innerHTML=html;$('shade').hidden=false;
  document.querySelectorAll('body>header,main,footer').forEach(el=>el.inert=true);
  $('sheet').focus();
  document.body.style.overflow='hidden';$('sheet').scrollTop=0;
}
function closeSheet(){
  if(!modal) return false;
  clearInterval(rehearsal);
  document.querySelectorAll('body>header,main,footer').forEach(el=>el.inert=false);
  $('shade').hidden=true;document.body.style.overflow='';modal='';pic='';$('body').innerHTML='';
  if(previousFocus&&previousFocus.isConnected)previousFocus.focus();
  return true;
}
window.handleBack=closeSheet;
window.onCaptureState=(v,m)=>{running=v;paint();toast(m)};
const action=(k,t,cl='cta')=>'<button data-action="'+k+'" class="'+cl+'">'+t+'</button>';
const roles=['C','T','X','S','F','B',''];
function edit(initial=cells,bottom=false,info=''){
  editor={raw:rot(initial,bottom),bottom};
  role='C';
  show('edit','标记对手', (pic?'<img class="pic" alt="复盘截图" src="'+pic+'">':'')+
    '<div class="seg" id="view"></div><p id="orientation"></p>'+
    '<div class="grid enemy" id="draft"></div><div class="choices" id="tools"></div>'+
    '<div class="line">'+action('clear','清空','')+action('flip','左右换边','')+action('pic','导入截图','')+'</div>'+
    '<p id="notice">'+(info||'先选标签，再点棋盘。再点一次可移除。')+'</p>'+action('commit','查看我方站位'));
  drawEditor();
}
function drawEditor(){
  $('view').innerHTML=buttons(['对手在上','对手在下'],'view',editor.bottom?1:0);
  $('orientation').textContent=editor.bottom?'按画面原样点。应用后自动转 180°，近处为后排。':'按交战方向点，最上方是敌方后排。';
  $('draft').innerHTML=board(editor.raw,false,true);
  $('tools').innerHTML=buttons(roles.map(k=>enemy[k]||'擦除'),'role',roles.indexOf(role));
}
function settings(){
  draft={...cfg};
  const choices={level:['8 人','9 人 · 补豹女'],flex:['阿狸','卡牌'],risk:['保守','均衡','激进'],switches:['按当前站位','防临场换边'],bottom:['对手在上','对手在下'],color:['自动','红血条','绿血条']};
  const titles={level:'人口',flex:'功能位',risk:'推荐偏好',switches:'对手习惯',bottom:'实时侦察视角',color:'血条颜色'};
  show('settings','对局设置',Object.keys(choices).map(k=>'<h3>'+titles[k]+'</h3><div class="seg" id="'+k+'Opts"></div>'+
    (k==='risk'?'<p>激进允许亚索单顶和卡牌单顶。需先手动标出主 C，并自行确认保命装。</p>':'')+
    (k==='bottom'?'<p>对手在下时旋转 180°，所有建议均按回到自己棋盘后的方向显示。</p>':'')).join('')+
    action('apply','保存设置'));
  const opts={level:[8,9],flex:['ahri','tf'],risk:['safe','auto','bold'],switches:[false,true],bottom:[false,true],color:[0,1,2]};
  for(const k in opts) {
    const box=$(k+'Opts');
    const paintOpts=()=>box.innerHTML=buttons(choices[k],'value',opts[k].indexOf(draft[k]));
    paintOpts();
    box.onclick=e=>{const b=e.target.closest('button');if(b){draft[k]=opts[k][+b.dataset.value];paintOpts()}};
  }
}
function why(){
  if(!result) return edit();
  if(replay)return show('why','回看一步建议',coords({units:replay})+
    '<p>这里保留的是当时的拟摆位置。请结合首击目标和实际战果复盘。若想比较整队调整，请返回后选择对位方案。</p>'+action('review','查看复盘'));
  const flipped=solve(cells.map((_,i)=>cells[mirror(i)]),cfg).plans[0];
  show('why','为什么这样站','<h3>'+plan.call+' · '+plan.title+'</h3><p>'+plan.read+plan.reason+'</p>'+coords(plan)+
    '<h3>首轮接战</h3><p>按开战前静态距离，敌方前两排及标记威胁中，约有 '+plan.first+' 名棋子离亚索不比离盖伦远。'+
    (plan.first>=2?'注意多路集火，可比较双坦方案。':'注意两侧是否有控制补位。')+'</p>'+
    '<h3>编舞师开局收益</h3><p>'+keys.map(k=>units[k]+' · '+(plan.units[k]<14?'护盾':'增伤')).join('　')+'</p>'+
    '<h3>如果对手整队左右换边</h3><p>'+flipped.call+' · '+flipped.title+'。按下方坐标调整，若只移动了主 C，请在棋盘重新点选目标。</p>'+coords(flipped)+
    '<h3>怎么取舍</h3><p>本局比较 '+result.plans.length*8+' 种摆法，按目标距离、侧翼拥挤度、前排接战和控制标记排序。权重是经验值，不代表胜率。没有模拟技能释放、装备、仇恨和真实寻路。</p>'+
    '<div class="notice">'+plan.warning+'</div>'+action('close','知道了'));
}
function guide(){
  show('guide','编舞双核打法',
    '<h4>01　先看对方主 C，再看谁挡路</h4><p>以回到自己棋盘的方向为准。点敌方棋盘可标主 C，点「标记」补主坦和控制。A 到 G 从左往右，己方 1 排在最前，4 排在最底。日女是蕾欧娜，奎桑是奎桑提，佛爷是佛耶戈。</p>'+
    '<h4>02　亚索找直线，永恩找邻位</h4><p>亚索向前突刺，第三次施法击飞当前目标。永恩连击目标及附近至多两人，最后重击主目标。优先找同侧缺口，让永恩在内侧收割。两人都可能先打前排。</p>'+
    '<h4>03　第二排还是第三排</h4><p>编舞启动时前两排吃盾，后两排获得增伤。看到控制封边就让坦克先接，双核错列。对手前排少，试盖伦单顶拉人。前排铺满，再考虑沉底等对手先走。</p>'+
    '<h4>04　特殊摆法</h4><p>复盘里出现过亚索单顶。只在侧翼空、亚索能扛第一波时考虑。卡牌单顶是实验性诱饵，需在设置里选择卡牌和激进。没有标主 C 时，两种高风险方案都不参与。</p>'+
    '<h4>05　去对手家，再回我方</h4><p>开启后默认暂停侦察。先手动点对手头像，等切场完成，再点浮窗「已到对手家」。等血条稳定，点「标记」选主 C，选错或对方换边可点「重读」。点「回我方」锁住整队推荐，再手动切回自己的棋盘。</p>'+
    '<p>「敌在下 / 上」只选当前画面中血条所在的半场，不会切换战场。位置偏了就点「校准」对准血条中心。暂停侦察仍在共享屏幕，不用时请停止共享。</p>'+
    '<h4>06　最后三秒</h4><p>提前在首页点「我方原位」，核对每颗棋子后确认。标好主 C 后，看到剩 3 秒再点浮窗「3秒回位」。浮窗会冻结对手、切到己方建议。手动切回自己棋盘并拖动，计时结束后按实际选「已换」或「没换」。本地计时不读取游戏时钟。换阵、换局后重新确认原位。</p>'+
    '<h4>07　站位复盘</h4><p>停止共享后点「复盘 → 上次浮窗」。亚索第一刀打前排，接着看第二个目标：是被卡住了，还是跟着位移接近后排？本机只保留最近一次回位的格子与建议和最近 20 条手记。</p>'+
    '<div class="notice">仅供复盘及规则允许的场景。实时分析可能违反游戏规则。画面只在本机处理，不上传、不保存，不会自动操作。</div>'+
    '<p>来源参考 S19 棋子与编舞机制、公开对局截图。采用本地视觉与规则评分，未获得 AlphaJCC 模型或程序。仅估算占位，无法识别具体英雄、星级或装备。</p>'+action('close','回到棋盘'));
}
function live(){
  if(running){native.stopCapture();return}
  if(native){native.startCapture(liveConfig());return}
  const p=plan||solve(sample(),cfg).plans[0];
  show('demo','安卓浮窗预览','<p>浏览器中使用当前棋盘演示。安装安卓版并授权共享画面后，可在同一台手机实时查看建议。</p>'+
    '<div id="demo"><div class="line"><b class="em">'+p.call+'</b>'+p.title+'</div>'+coords(p)+'<div class="grid own">'+board(allies(p),true)+'</div></div>'+
    '<p>安卓上手动切到对手家，点「已到对手家」开始侦察，点「回我方」保留推荐。若已确认我方原位，可改点「3秒回位」看一步建议。</p>'+action('practice','练习 3 秒回位')+action('guide','阅读打法'));
}
function template(){return plan||solve(sample(),cfg).plans[0]}
function baseline(){
  const old=base||stored('s19base'), p=template();
  const reuse=Step.valid(old,p);
  baseDraft={...(reuse?old:p.units)};selected=-1;
  show('baseline','我方原位','<p>'+(reuse?'已载入上次站位，请重新核对。':'从推荐阵型起步，请按自己的棋盘改。')+
    '第一排靠前，左 A 至右 G。点棋子，再点空格移动或点队友交换。</p>'+
    '<div id="baseGrid" class="grid own"></div><p role="status" id="baseInfo"></p>'+
    '<div class="line">'+action('usePlan','用当前推荐','secondary')+action('forgetBase','清除原位','secondary')+'</div>'+
    action('confirmBase','确认这是我的实际站位')+
    '<p>仅作手动回位参考。换阵或换局后，请重新核对。应用不会读取我方棋子身份。</p>');
  drawBase();
}
function drawBase(){
  const a=allies({units:baseDraft});
  $('baseGrid').innerHTML=board(a,true,true,selected);
  $('baseInfo').textContent=selected<0?keys.map(k=>units[k]+' '+pos(baseDraft[k])).join('　'):
    '已选 '+units[a[selected]]+' '+pos(selected)+'，请选择落点';
}
function moveBase(i){
  const a=allies({units:baseDraft});
  if(selected<0){
    if(!a[i])return;
    selected=i;
  }else{
    if(a[i])baseDraft[a[i]]=selected;
    baseDraft[a[selected]]=i;selected=-1;
  }
  drawBase();
  $('baseGrid').querySelector('[data-cell="'+i+'"]').focus();
}
function setBase(value){
  base=value;
  let message=base?'原位已确认，请在浮窗手动标主 C':'已清除我方原位';
  try{
    if(base)localStorage.setItem('s19base',JSON.stringify(base));
    else localStorage.removeItem('s19base');
  }catch(e){message='本次有效，无法更新本机记录'}
  closeSheet();paint();syncConfig();toast(message);
}
function review(){
  const current=plan?{cells:cells.slice(),cfg:{...cfg},mode:plan.mode}:null;
  if(replay&&current)current.own={...replay};
  Review.open(current,stored('s19last'),show,s=>{
    if(!Review.valid(s))return;
    if(running)return toast('请先停止实时分析，再加载历史棋盘');
    cells=s.cells.slice();cfg={...defaults,...s.cfg};
    active=solve(cells,cfg).plans.findIndex(p=>p.mode===s.mode);
    replay=s.own||null;base=null;origin='复盘';scene=-1;
    closeSheet();paint();
  });
}
function practice(){
  // A fixed, isolated drill. Never changes the confirmed live board.
  const enemy=Object.assign(Array(28).fill(''),{0:'C',23:'F',24:'F'});
  const initial=solve(sample()).plans[0], t=new Tracker(), run=new Finish();
  t.current=enemy;t.toggle();
  const solution=Step.suggest(initial.units,solve(enemy));
  show('practice','3 秒回位练习',
    '<p>敌方主 C 在 A1。亚索现在在 G3，凯隐占着 A3。开始后，在己方棋盘点一下亚索该去的空格。</p>'+
    '<div class="line"><h3 id="clock">准备</h3><span>己方 · 第一排靠前</span></div>'+
    '<div class="grid own" id="drill">'+board(allies(initial),true,true)+'</div>'+
    '<button class="cta" id="startDrill">开始 3 秒练习</button>'+
    '<div id="drillResult" class="stepCard" role="status" hidden><strong>'+solution.label+'</strong>'+
    '<p>A3 已有人，B3 同排且空着。保留前排和永恩原位，再观察亚索首击目标。</p></div>');
  const start=$('startDrill');
  const end=title=>{
    clearInterval(rehearsal);$('clock').textContent=title;
    $('drill').innerHTML=board(allies(solution),true,false,solution.units.yas);
    $('drillResult').hidden=false;start.textContent='再练一次';start.onclick=practice;
  };
  start.onclick=()=>{
    if(!run.start(t,initial.units,{},performance.now()))return;
    start.textContent='看答案';start.onclick=()=>end('参考落点');
    const tick=()=>{
      const seconds=run.seconds(performance.now());
      if(seconds)$('clock').textContent=seconds+' 秒 · 点落位';
      else end('时间到');
    };
    rehearsal=setInterval(tick,100);tick();
  };
  $('drill').onclick=e=>{
    const b=e.target.closest('[data-cell]');
    if(!b||!run.snapshot||!$('drillResult').hidden)return;
    if(!run.seconds(performance.now()))return end('时间到');
    end(+b.dataset.cell===solution.units.yas?'命中 B3':'再看一次空格');
  };
}
function imageImport(file){
  if(!file) return;
  const url=URL.createObjectURL(file), img=new Image();
  img.onload=()=>{
    URL.revokeObjectURL(url);
    if(img.width<=img.height){toast('请选择横屏棋盘截图');return}
    const canvas=document.createElement('canvas');
    canvas.width=Math.min(img.width,1024);canvas.height=Math.round(img.height*canvas.width/img.width);
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    pic=canvas.toDataURL('image/jpeg',.96);
    readPic(cfg.bottom);
  };
  img.onerror=()=>{URL.revokeObjectURL(url);toast('无法读取图片')};
  img.src=url;
}
function readPic(bottom){
  let raw=[];
  if(native) try{raw=JSON.parse(native.detect(pic,bottom,cfg.color))}catch(e){}
  const count=raw.filter(Boolean).length;
  edit(count?scan(raw,bottom):Array(28).fill(''),bottom,count?'发现 '+count+' 个疑似单位。请标出主 C，检查遗漏。':native?'未检出稳定血条，请切换半场或手动标记。':'浏览器模式请参照截图点选，安卓端可检测血条。');
}
$('file').onchange=e=>{imageImport(e.target.files[0]);e.target.value=''};
$('shade').onclick=e=>{if(e.target===$('shade'))closeSheet()};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
const actions={
  baseline,review,practice,
  usePlan(){baseDraft={...template().units};selected=-1;drawBase()},
  confirmBase(){if(Step.valid(baseDraft,template()))setBase({...baseDraft})},
  forgetBase(){setBase(null)},
  guide,why,live,settings,setup:settings,edit:()=>edit(),close:closeSheet,
  pic:()=>$('file').click(),
  apply(){cfg=draft;replay=null;active=0;closeSheet();paint();syncConfig();toast('设置已保存')},
  clear(){editor.raw.fill('');drawEditor()},
  flip(){editor.raw=editor.raw.map((_,i)=>editor.raw[mirror(i)]);drawEditor()},
  commit(){
    if(!editor.raw.some(Boolean))return toast('请至少标一个目标');
    replay=null;cells=rot(editor.raw,editor.bottom);origin=pic?'截图':'手动';scene=-1;active=0;closeSheet();paint();
  },
  mirror(){replay=null;cells=cells.map((_,i)=>cells[mirror(i)]);active=0;scene=-1;origin='镜像';paint()}
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(d.action) return actions[d.action]();
  if(d.mode!=null){replay=null;active=+d.mode;paint()}
  if(d.scene!=null){replay=null;scene=+d.scene;cells=sample(scene);origin='示例';active=0;paint()}
  if(d.role!=null){role=roles[+d.role];drawEditor()}
  if(d.view!=null&&editor.bottom!==!!+d.view){
    if(pic) return readPic(!!+d.view);
    editor.bottom=!!+d.view;drawEditor();
  }
  if(d.cell!=null){
    const i=+d.cell;
    if(modal==='practice')return;
    if(b.closest('#baseGrid'))return moveBase(i);
    if(b.closest('#enemy')){
      replay=null;cells=marked(cells,i,'C');origin='手动';active=0;scene=-1;paint();
    }else{
      editor.raw=marked(editor.raw,i,editor.raw[i]===role?'':role);
      drawEditor();
    }
  }
});
const wide=matchMedia('(min-width:720px), (max-height:540px) and (min-width:610px)');
function layout(){(wide.matches?$('desk'):document.body).appendChild(document.querySelector('footer'))}
wide.addListener(layout);layout();paint();
