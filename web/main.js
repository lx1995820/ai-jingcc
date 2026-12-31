'use strict';
const $=id=>document.getElementById(id);
const {sample,solve,pos,rot,mirror,units,enemy,marked,scan}=Twin;
const native=window.Native;
const defaults={level:8,risk:'auto',flex:'ahri',bottom:true,color:0,switches:false};
let cfg={...defaults}, scene=0, cells=sample(), active=0, origin='示例', running=!!(native&&native.isRunning());
let result,plan,editor=null,role='C',draft,modal='',pic='',timer;
const labels=['右角空档','双 C 分边','控制封边','前排铺满'];
const styleNames={safe:'保守',auto:'均衡',bold:'激进'};
try{
  const saved=JSON.parse(localStorage.getItem('s19v1'));
  if(saved){
    cfg={...defaults,...saved.cfg};
    cells=saved.cells;origin=saved.origin;scene=saved.scene;
  }
}catch(e){}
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
  $('origin').textContent=origin+' · '+cells.filter(Boolean).length+' 人';
  $('level').textContent=cfg.level+' 人 · '+styleNames[cfg.risk];
  $('enemy').innerHTML=board(cells,false,true);
  $('ours').innerHTML=board(allies(plan),true);
  $('tip').innerHTML=plan?
    '<h1>'+plan.call+'<span>'+(active?'备选 · ':'' )+plan.title+'</span></h1>'+coords(plan)+
    '<div class="note">'+plan.read+(plan.risk?' <b style="color:#ffbd88">高风险</b>':!result.mark?'请标主 C':'')+'</div>':
    '<h1>先标一个敌方主 C</h1><div class="note">点上半场任意格，补充主坦和控制可改善建议。</div>';
  $('detail').textContent=plan?plan.reason:'等待对手站位';
  $('modes').innerHTML=result?buttons(result.plans.map(x=>x.title+(x.risk?' !':'')),'mode',active):'';
  $('scenes').innerHTML=buttons(labels,'scene',scene);
  $('go').className=running?'running':'';
  $('go').innerHTML=icon(running?'stop':'scan')+(running?'停止屏幕分析':native?'开启实时分析':'预览实时浮窗');
  save();
}
function show(id,title,html){
  modal=id;$('title').textContent=title;$('body').innerHTML=html;$('shade').hidden=false;
  document.body.style.overflow='hidden';$('sheet').scrollTop=0;
}
function closeSheet(){
  if(!modal) return false;
  $('shade').hidden=true;document.body.style.overflow='';modal='';pic='';$('body').innerHTML='';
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
    '<h4>05　悬浮窗怎么用</h4><p>开启后只共享目标画面，横屏侦察。点「校准」拖动标线贴合血条中心。点「标记」在缩略棋盘上标主 C，手动标记即锁定。也可以直接点「锁定」保留本轮，回到自己棋盘按建议摆放。再看下一家时点「继续」。</p>'+
    '<div class="notice">仅供复盘及规则允许的场景。实时分析可能违反游戏规则。画面只在本机处理，不上传、不保存，不会自动操作。</div>'+
    '<p>来源参考 S19 棋子与编舞机制、公开对局截图。采用本地视觉与规则评分，未获得 AlphaJCC 模型或程序。仅估算占位，无法识别具体英雄、星级或装备。</p>'+action('close','回到棋盘'));
}
function live(){
  if(running){native.stopCapture();return}
  if(native){native.startCapture(JSON.stringify(cfg));return}
  const p=plan||solve(sample(),cfg).plans[0];
  show('demo','安卓浮窗预览','<p>浏览器中使用当前棋盘演示。安装安卓版并授权共享画面后，可在同一台手机实时查看建议。</p>'+
    '<div id="demo"><div class="line"><b class="em">'+p.call+'</b>'+p.title+'</div>'+coords(p)+'<div class="grid own">'+board(allies(p),true)+'</div></div>'+
    '<p>拖动标题调整位置。先校准血条，再点标记确认主 C，回到己方前锁定建议。</p>'+action('guide','阅读打法'));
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
  guide,why,live,settings,setup:settings,edit:()=>edit(),close:closeSheet,
  pic:()=>$('file').click(),
  apply(){cfg=draft;active=0;closeSheet();paint();if(running)native.updateConfig(JSON.stringify(cfg));toast('设置已保存')},
  clear(){editor.raw.fill('');drawEditor()},
  flip(){editor.raw=editor.raw.map((_,i)=>editor.raw[mirror(i)]);drawEditor()},
  commit(){
    if(!editor.raw.some(Boolean))return toast('请至少标一个目标');
    cells=rot(editor.raw,editor.bottom);origin=pic?'截图':'手动';scene=-1;active=0;closeSheet();paint();
  },
  mirror(){cells=cells.map((_,i)=>cells[mirror(i)]);active=0;scene=-1;origin='镜像';paint()}
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(d.action) return actions[d.action]();
  if(d.mode!=null){active=+d.mode;paint()}
  if(d.scene!=null){scene=+d.scene;cells=sample(scene);origin='示例';active=0;paint()}
  if(d.role!=null){role=roles[+d.role];drawEditor()}
  if(d.view!=null&&editor.bottom!==!!+d.view){
    if(pic) return readPic(!!+d.view);
    editor.bottom=!!+d.view;drawEditor();
  }
  if(d.cell!=null){
    const i=+d.cell;
    if(b.closest('#enemy')){
      cells=marked(cells,i,'C');origin='手动';active=0;scene=-1;paint();
    }else{
      editor.raw=marked(editor.raw,i,editor.raw[i]===role?'':role);
      drawEditor();
    }
  }
});
const wide=matchMedia('(min-width:720px), (max-height:540px) and (min-width:610px)');
function layout(){(wide.matches?$('desk'):document.body).appendChild(document.querySelector('footer'))}
wide.addListener(layout);layout();paint();
