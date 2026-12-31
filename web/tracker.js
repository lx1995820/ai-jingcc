// Accept a board only after two consecutive identical occupancy frames.
// Marks are positional hints, not tracked hero identities.
(function(root){
  const Twin=typeof module!=='undefined'?require('./engine.js'):root.Twin;
  class Tracker {
    constructor(){this.reset()}
    reset(){
      this.current=Array(28).fill('');this.last='';this.pending='';this.streak=0;
      this.empty=0;this.unstable=0;this.locked=false;this.notice='';this.message='横屏侦察 · 对准血条';
    }
    toggle(){
      if(this.locked){this.reset();return}
      if(this.current.some(Boolean))this.locked=true;
    }
    edit(i,role){
      this.current=Twin.marked(this.current,i,this.current[i]===role?'':role);
      this.locked=this.current.some(Boolean);
      if(!this.locked)this.reset();
    }
    frame(raw,bottom){
      if(this.locked)return false;
      const count=raw.reduce((a,n)=>a+n,0);
      if(count<3||count>12||raw.length!==28){
        this.streak=0;
        if(++this.empty<3)return false;
        this.current=Array(28).fill('');this.last='';this.message='未读到棋盘 · 请校准血条';
        return this.empty===3;
      }
      this.empty=0;
      const signature=raw.join('');
      if(signature===this.pending)this.streak++;
      else{this.streak=1;this.pending=signature}
      if(this.streak<2){
        if(++this.unstable<6)return false;
        this.current=Array(28).fill('');this.last='';this.message='画面变化中 · 等待稳定';
        return this.unstable===6;
      }
      this.unstable=0;
      if(signature===this.last)return false;
      const next=Twin.scan(raw,bottom);
      const before=Twin.parse(this.current), after=Twin.parse(next);
      const shifted=before.target && after.target && Math.abs(before.target.c-after.target.c)>=4;
      this.notice=shifted && !before.split && !after.split &&
        !next[before.target.i] && !this.current[after.target.i]?'疑似换边':'';
      this.current=next;
      this.last=signature;this.message='阵型已更新';
      return true;
    }
  }
  if(typeof module!=='undefined')module.exports=Tracker;else root.Tracker=Tracker;
})(this);
