(function(root){
  'use strict';
  const Twin=typeof module!=='undefined'?require('./engine'):root.Twin;
  const Step=typeof module!=='undefined'?require('./step'):root.Step;
  class Finish {
    constructor(){ this.reset(); }
    reset(tracker){
      if(tracker)tracker.reset();
      this.snapshot=null; this.step=null; this.until=0;
    }
    start(tracker,base,cfg,now){
      // One manual countdown, based on the most recent confirmed enemy only.
      if(this.snapshot || (!tracker.locked && (tracker.empty || tracker.streak<2)))return false;
      const cells=tracker.current.slice(), result=Twin.solve(cells,cfg);
      const step=Step.suggest(base,result);
      if(step.kind==='unavailable')return false;
      if(!tracker.locked)tracker.toggle();
      this.step=step;
      this.snapshot={cells,cfg:{...cfg},mode:result.plans[0].mode,own:{...step.units}};
      this.until=now+3000;
      return true;
    }
    seconds(now){return Math.max(0,Math.min(3,Math.ceil((this.until-now)/1000)))}
  }
  if(typeof module!=='undefined')module.exports=Finish;
  else root.Finish=Finish;
})(this);
