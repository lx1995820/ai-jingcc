/* All indices are in battle view. Opponent 0 is far left, player 0 is front left. */
(function (root) {
  'use strict';
  const col = i => i % 7, row = i => Math.floor(i / 7);
  const cell = (c,r) => 7*r+c;
  const mirror = i => cell(6-col(i),row(i));
  const pos = i => 'ABCDEFG'[col(i)] + (row(i)+1);
  const rot = (a,bottom) => bottom ? a.slice().reverse() : a.slice();
  const enemy = {C:'主C', S:'副C', T:'主坦', X:'控制', F:'前排', B:'后排', U:'单位'};
  const units = {yas:'亚索',yone:'永恩',garen:'盖伦',leo:'蕾欧娜',ks:'奎桑提',vie:'佛耶戈',kayn:'凯隐',ahri:'阿狸',tf:'卡牌',nid:'奈德丽'};
  // Offset columns on alternating rows correspond to a pointy-top hex grid.
  function dist(i,j) {
    let x=col(i)-Math.floor(row(i)/2)-col(j)+Math.floor(row(j)/2), z=row(i)-row(j);
    return Math.max(Math.abs(x),Math.abs(z),Math.abs(x+z));
  }
  function parse(board) {
    const all=[];
    board.forEach((e,i)=>{ if(e) all.push({e,i,c:col(i),r:row(i)}); });
    const front=all.filter(t=>t.r>=2);
    const threats=all.filter(t=>t.r>=2||t.e==='T'||t.e==='X');
    const back=all.filter(t=>t.e==='B'||t.e==='S'||(t.r<2&&t.e==='U'));
    const mark=all.find(t=>t.e==='C');
    // With no labelled carry, compare both possible backline wings. This is a guess.
    function likelihood(t) {
      const cover=all.filter(q=>q!==t && dist(t.i,q.i)<=1).length;
      return (t.e==='S'?2:0)+(3-t.r)*1.5+cover*.65+Math.abs(t.c-3)*.20;
    }
    const possible=back.slice().sort((a,b)=>likelihood(b)-likelihood(a));
    const target=mark||possible[0];
    const opposite=possible.find(t=>target && Math.abs(t.c-target.c)>=4 &&
      (t.e==='S'||(!mark && likelihood(t)>=likelihood(target)-1)));
    const wings=opposite?[target,opposite].sort((a,b)=>a.c-b.c):[];
    const label=wings.length&&!mark?'主C待定 '+wings.map(t=>pos(t.i)).join('/'):
      target?(mark?'主 C 在 ':'推测目标在 ')+pos(target.i):'';
    return {all,front,threats,back,mark,target,split:!!opposite,wings,label};
  }
  const modes={
    pull:['盖伦单顶','盖伦先接战，蕾欧娜退一排。给亚索留边路，让永恩从内侧跟进。'],
    guard:['双坦护航','盖伦和蕾欧娜分担首轮伤害。双核站第二排吃盾，避开同一道控制。'],
    deep:['沉底拉扯','坦克退至第二排，双核沉底。尝试让对手前移，等侧翼出现空当。'],
    split:['双核分边','亚索走目标侧，永恩守另一侧。对手临时换边时，两路都有人接战。'],
    solo:['亚索单顶','亚索先接敌，队友分散后撤。仅尝试对面边路空、亚索有保命装的局面。'],
    bait:['卡牌单顶','卡牌先吸引火力，两侧后撤。可能直接损失卡牌，仅用作高风险对照。']
  };
  function formation(mode,side,offset,anchor,cfg) {
    const flip=side==='right', edge=offset, inner=offset+1;
    const a={}, free=new Set(Array.from({length:28},(_,i)=>i));
    function put(id,c,r) {
      const p=cell(c,r);
      let slot=p;
      if(!free.has(p)) {
        slot=Array.from(free).sort((u,v)=> (dist(u,p)+Math.abs(row(u)-r)*4)-(dist(v,p)+Math.abs(row(v)-r)*4))[0];
      }
      free.delete(slot);
      a[id]=flip?mirror(slot):slot;
    }
    const high=mode==='solo'||mode==='bait';
    const alt=cfg.flex==='tf'?'tf':'ahri';
    if(mode==='solo') put('yas',edge,0);
    if(mode==='bait') put('tf',anchor,0);
    put('garen',anchor,high?2:mode==='deep'?1:0);
    if(mode!=='solo') put('yas',edge,mode==='guard'?1:mode==='deep'?3:2);
    put('yone',mode==='split'?6:inner+(mode==='guard'?1:0),mode==='guard'?1:mode==='deep'||high?3:2);
    put('leo',mode==='guard'?Math.max(1,anchor-1):4,high?2:mode==='guard'?0:1);
    put('ks',5,high?3:mode==='split'?0:1);
    put('vie',mode==='guard'?3:2,mode==='deep'||high?3:1);
    put('kayn',mode==='split'?4:6,high||mode==='deep'?3:2);
    if(mode!=='bait') put(alt,mode==='split'?3:5,3);
    if(cfg.level===9) put('nid',4,mode==='guard'||mode==='split'?1:2);
    return a;
  }
  // Heuristic trade-offs, not game combat probabilities. Score in the candidate's
  // local left-facing view so equivalent input on the other wing gives equal scores.
  function evaluate(p,mode,side,offset,anchor,cfg) {
    const right=side==='right', toLocal=t=>right?6-t.c:t.c;
    const aim=!p.mark&&p.split?p.wings[right?1:0]:p.target;
    const best=toLocal(aim);
    const lane=p.threats.filter(t=>Math.abs(toLocal(t)-offset)<=1);
    const threats=lane.filter(t=>t.e==='T'||t.e==='X');
    const hard=threats.some(t=>t.e==='X');
    const center=p.front.filter(t=>Math.abs(toLocal(t)-anchor)<=1).length;
    const wall=p.front.length>=4 && lane.length>0;
    const open=!lane.length;
    const corner=aim.r===0 && Math.abs(aim.c-3)>=2;
    const blocked=threats.length>0||lane.length>=2;
    const units=formation(mode,side,offset,anchor,cfg);
    const loc=i=>right?mirror(i):i;
    const path=dist(loc(units.yas)+28,loc(aim.i));
    const first=p.threats.filter(t=>dist(loc(t.i),loc(units.yas)+28) <=
      dist(loc(t.i),loc(units.garen)+28)).length;
    const shield=row(units.yas)<2;
    const access= (p.split&&!p.mark ? 0 : (6-path)*.7) - Math.abs(best-offset)*2.7
      + (best<3?4:0) + (open?5:0) - offset*1.4;
    const pressure=threats.length*3.1+lane.length*1.2+first*.8;
    let score=access+Math.min(3,center)*1.25-Math.abs(anchor-2)*.9
      -pressure*(shield ? .55 : 1);
    switch(mode) {
      case 'pull': score+=6+(corner?3:0)-(wall?3:0)-(blocked?2:0); break;
      case 'guard': score+=1+(wall?4:0)+(blocked?5:0)+(hard?3:0)+(cfg.risk==='safe'?6:0); break;
      case 'deep': score+=(wall?7:1)+(wall && p.front.length>=5?6:0)+(corner?1:0)-(hard?5:0); break;
      case 'split': score+=(p.split?15:-2)+(cfg.switches?12:0);break;
      case 'solo': score+=open&&corner&&p.front.length>=2&&best<=1?14:-14; break;
      case 'bait': score+=wall&&!hard&&best<=2?12:-12; break;
    }
    if(cfg.switches && mode!=='split') score-=Math.abs(3-best)*1.3;
    return {mode,side,units,score,open,blocked,hard,edge:offset,anchor,first,
      risk:mode==='solo'||mode==='bait',pressure};
  }
  function solve(board,cfg={}) {
    const p=parse(board);
    if(!p.target) return null;
    const best={};
    const prefer=p.target.c===3 ? (board.join('.')>board.map((_,i)=>board[mirror(i)]).join('.')?'right':'left') :
      (p.target.c>3?'right':'left');
    for(const mode of Object.keys(modes)){
      if(mode==='bait'&&cfg.flex!=='tf') continue;
      if((mode==='solo'||mode==='bait')&&(cfg.risk!=='bold'||!p.mark)) continue;
      for(const side of ['left','right']) for(const offset of [0,1]) for(const anchor of [2,3]){
        let x=evaluate(p,mode,side,offset,anchor,cfg);
        if(!best[mode]||x.score>best[mode].score||
           (x.score===best[mode].score && x.side===prefer && best[mode].side!==prefer)) best[mode]=x;
      }
    }
    const plans=Object.values(best).sort((a,b)=>b.score-a.score);
    for(const x of plans) {
      const dir=x.side==='left'?'左':'右';
      x.dir=dir;
      x.title=modes[x.mode][0];
      x.reason=modes[x.mode][1];
      if(x.mode==='split' && p.split) {
        const left=pos(p.wings[0].i), right=pos(p.wings[1].i);
        x.reason='亚索盯'+(dir==='左'?left:right)+'，永恩盯'+(dir==='左'?right:left)+'。这是分边方向，开战后仍可能先打前排。';
      }
      x.call=x.mode==='split'?'亚索走'+dir:dir+'路'+(x.mode==='guard'?(x.hard?'避控':'护航'):x.mode==='deep'?'后撤':x.mode==='solo'?'抢位':x.mode==='bait'?'诱敌':x.edge?'内切':'切入');
      x.read=p.label+'，'+
        (x.hard?dir+'路有控制':x.blocked?dir+'路前排较厚':x.open?dir+'路外侧有空位':dir+'路有前排')+'。';
      x.warning=x.risk?'高风险 · 首轮可能被集火':!p.mark?'位置推测 · 请点选主 C':p.split?'双侧都有输出，注意换边':'以开战前最后站位为准';
    }
    return {plans,...p};
  }
  function scan(raw,bottom) {return rot(raw,bottom).map((v,i)=>v?(i<14?'B':'F'):'');}
  function marked(a,i,role) {
    const b=a.slice();
    if(role==='C'||role==='S') b.forEach((t,j)=>{if(t===role) b[j]=j<14?'B':'F';});
    b[i]=role; return b;
  }
  function sample(n=0){
    const a=Array(28).fill('');
    const data=[
      {0:'B',4:'B',5:'S',6:'C',16:'F',21:'X',23:'T',24:'F'},
      {0:'C',1:'B',3:'B',6:'S',22:'F',23:'T',24:'F',26:'F'},
      {1:'B',6:'C',10:'B',21:'F',22:'F',24:'F',26:'T',27:'X'},
      {0:'C',1:'B',4:'B',21:'F',22:'F',23:'F',24:'F',25:'T',27:'F'}
    ][n];
    for(const i in data) a[+i]=data[i];
    return a;
  }
  const api={col,row,mirror,pos,rot,enemy,units,dist,parse,modes,solve,scan,marked,sample};
  if(typeof module!=='undefined') module.exports=api;
  else root.Twin=api;
})(this);
