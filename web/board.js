(function(){
  const glyphs={
    blade:'<path d="M21 3 17 4 6 15l3 3L20 7zM4 13l7 7M3 21l4-4"/>',
    target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
    scan:'<path d="M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3M2 12h20M8 9h8m-8 6h8"/>',
    settings:'<path d="M3 6h4m4 0h10M3 18h9m4 0h5M3 12h12m4 0h2"/><circle cx="9" cy="6" r="2"/><circle cx="14" cy="18" r="2"/><circle cx="17" cy="12" r="2"/>',
    guide:'<path d="M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5Q16 3 12 6v14"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',
    arrow:'<path d="m9 5 7 7-7 7"/>',
    pic:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 6"/>',
    mirror:'<path d="M12 2v20M8 6 2 17h6zM16 6l6 11h-6z"/>',
    edit:'<path d="M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4"/>',
    reset:'<path d="M3 4v6h6M3.5 10a9 9 0 1 1 2 8"/>',
    crown:'<path d="m3 6 5 4 4-6 4 6 5-4-2 11H5zM6 20h12"/>',
    shield:'<path d="m12 2 9 4-1 8q-1 4-8 8-7-4-8-8L3 6zM12 7v9m-4-5h8"/>',
    control:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
    chevrons:'<path d="m4 8 8-5 8 5M4 15l8-5 8 5M4 22l8-5 8 5"/>',
    stop:'<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',
    add:'<path d="M4 12h16M12 4v16"/>',
    erase:'<path d="m3 14 11-11 7 7-11 11H8l-5-5zM7 10l7 7m-4 4h11"/>',
    bolt:'<path d="M14 2 4 14h7l-1 8 10-12h-7z"/>',
    tick:'<path d="m4 12 5 5L20 6"/>',
    swap:'<path d="M3 7h17l-4-4m5 14H4l4 4"/>'
  };
  function icon(key){return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">'+glyphs[key]+'</svg>'}
  const abbrev={ks:'奎桑',leo:'日女',kayn:'凯隐',vie:'佛爷',nid:'豹女'};
  function board(cells,ours=false,edit=false,selected=-1){
    const keys=ours?Twin.units:Twin.enemy;
    let s='';
    for(let i=0;i<28;i++){
      const key=cells[i], detail=keys[key]||'空位';
      const role=ours?(key==='yas'||key==='yone'?key:['leo','garen','ks'].includes(key)?'tank':'other'):key;
      const label=ours?(abbrev[key]||detail):({F:'前',B:'后',U:'兵',T:'坦',X:'控'}[key]||detail);
      const sym=!ours?({C:'crown',S:'blade',T:'shield',X:'control'}[key]):({yas:'blade',yone:'bolt',garen:'shield'}[key]);
      const tag=edit?'button':'div';
      s+='<'+tag+' class="hex '+(key?'piece '+role:'')+(selected===i?' selected':'')+'" data-cell="'+i+'" aria-label="'+Twin.pos(i)+' '+detail+'">'+
        (key?'<span>'+(sym?icon(sym):'')+label+'</span>':'')+'</'+tag+'>';
    }
    return s;
  }
  function allies(plan){
    const cells=Array(28).fill('');
    if(plan) for(const key in plan.units) cells[plan.units[key]]=key;
    return cells;
  }
  Object.assign(window,{icon,board,allies});
})();
