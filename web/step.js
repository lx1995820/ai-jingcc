(function (root) {
  'use strict';
  const E = typeof module!=='undefined' ? require('./engine') : root.Twin;

  function valid(base, plan) {
    if (!base || typeof base!=='object' || Array.isArray(base) || !plan || !plan.units) return false;
    const roster = Object.keys(plan.units), slots = Object.values(base);
    return roster.length===slots.length &&
      roster.every(id=>Object.prototype.hasOwnProperty.call(base,id)) &&
      slots.every(i=>Number.isInteger(i) && i>=0 && i<28) &&
      new Set(slots).size===slots.length;
  }

  function suggest(base, result) {
    const lead = result && result.plans[0];
    if (!lead) return {kind:'unavailable',label:'先看对手',reason:'缺少敌方目标，先标记主 C。',units:base||null};
    if (!valid(base,lead)) {
      return {kind:'unavailable',label:'确认己方站位',reason:'先核对己方名单和每个棋子的实际位置。',units:null};
    }
    const hold = reason=>({kind:'hold',label:'先不动',reason,units:{...base}});
    const mark = result.mark;
    if (!mark) return hold('目标是推测的，先点选敌方主 C。');
    if (result.all.filter(t=>t.e==='C').length!==1) return hold('主 C 标记冲突，请重新确认。');
    if (mark.r>=2 || Math.abs(mark.c-3)<2) return hold('主 C 没有缩在边路后排，换边收益不明确。');
    if (lead.risk || lead.first>=2) return hold('首选站法有集火风险，别临时单顶。');
    if (lead.hard || lead.blocked) return hold('边路有控制或前排阻挡，先让坦克接战。');
    const right = mark.c>3;
    if (lead.side!==(right?'right':'left')) return hold('切入方向与主 C 不同侧，先检查挡路的棋子。');

    // A single gesture may change the wing, never the row or frontline.
    const row = E.row(base.yas), from = E.col(base.yas);
    const tanks = [base.garen,base.leo,base.ks];
    if (!tanks.some(i=>E.row(i)<row)) return hold('亚索前面没有坦克，先确认谁来接战。');
    if (Math.abs(from-mark.c)<=1) return hold('亚索已靠近主 C 所在列，不必再挪。');
    const wing = right?[6,5]:[0,1];
    const blocked = col=>result.all.some(t=>Math.abs(t.c-col)<=1 && (t.e==='X'||t.e==='T'));
    if (blocked(mark.c)) return hold('主 C 附近有主坦或控制，不追这次换边。');
    const occupied = new Set(Object.values(base));
    const target = E.pos(mark.i);
    // As with the full-board solver, compare both wings in a local left-facing view.
    const local = right ? E.mirror : i=>i;
    const exposed = dest=>result.front.filter(t=>{
      const dist = i=>E.dist(local(t.i),local(i)+28);
      return dist(dest)<=Math.min(...tanks.map(dist));
    }).length>=2;
    let unsafe = false;
    for (const col of [mark.c, wing.find(c=>c!==mark.c)]) {
      if (Math.abs(from-mark.c)-Math.abs(col-mark.c)<2 || blocked(col)) continue;
      if (result.front.some(t=>t.c===col)) continue;
      const dest = 7*row+col, swap = dest===base.yone;
      if (occupied.has(dest) && !swap) continue;
      const yone = swap ? base.yas : base.yone;
      if ((result.split || lead.mode==='split') && Math.abs(E.col(yone)-col)<4) continue;
      if (swap && blocked(from)) continue;
      if (exposed(dest)) { unsafe=true; continue; }
      const units = {...base,yas:dest,yone};
      return swap
        ? {kind:'swap',label:'亚索↔永恩',reason:'亚索对准 '+target+' 一侧，永恩接替亚索原位。',units}
        : {kind:'move',label:'亚索 '+E.pos(base.yas)+'→'+E.pos(dest),
           reason:'靠近 '+target+' 一侧的空档，永恩和前排不动。',units};
    }
    return hold(unsafe?'按当前坦克位置，换边后亚索容易被集火。':'同排没有合适的落点，保留当前站位。');
  }

  const api = {valid,suggest};
  if (typeof module!=='undefined') module.exports = api;
  else root.Step = api;
})(this);
