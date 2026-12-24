'use strict';

// Camera coordinates are projected ground pixels, before conversion to CSS
// pixels. The same transform drives terrain, picking, troops and projectiles.
const Camera=(()=>{
  let x=0, y=0, scale=1, target=null, auto=true, pan=null, pinch=null;
  let top=0, bottom=0, minScale=1, maxScale=6;
  const keys=new Set(), touches=new Map();
  const midY=()=>(top+bottom)/2;
  const buttons=()=>[$('#zoom-out'),$('#zoom-in')];

  function center() {
    const u=portrait?fieldX*.27+fieldY*.963:fieldX;
    const v=portrait?(fieldX*.963+fieldY*.27)*.66:fieldY/2;
    x=clamp(x,-u,u);
    y=clamp(y,-v-220,v+40);
    cx=Math.round(canvas.width/2-x);
    cy=Math.round(midY()/scale-y);
    if(phase==='setup') positionFlags();
    // Parallax in the distant sand, full camera motion on the meadow.
    const backdrop=$('#backdrop');
    const k=state[33] ? .18 : 1;
    const zoom=Math.max(1.01,scale/minScale);
    const factor=1+k*(zoom-1);
    const w=innerWidth*factor, h=innerHeight*factor;
    const dx=clamp(-x*scale*k,(innerWidth-w)/2,(w-innerWidth)/2);
    const dy=clamp(-y*scale*k,(innerHeight-h)/2,(h-innerHeight)/2);
    backdrop.style.transform='translate('+dx+'px,'+dy+'px) scale('+factor+')';
  }

  function setScale(next) {
    scale=clamp(next,minScale,maxScale);
    const width=Math.round(innerWidth/scale),height=Math.round(innerHeight/scale);
    if(canvas.width!==width || canvas.height!==height) {
      canvas.width=width;
      canvas.height=height;
      ctx.imageSmoothingEnabled=false;
      lastView={};
    }
    const [out,into]=buttons();
    out.disabled=scale<=minScale;
    into.disabled=scale>=maxScale;
    center();
  }

  function fit() {
    target=null;
    auto=true;
    let left=Infinity,right=-Infinity,high=Infinity,low=-Infinity;
    function include(u,v) {
      left=Math.min(left,u);
      right=Math.max(right,u);
      high=Math.min(high,v);
      low=Math.max(low,v);
    }
    for(const a of actors) {
      if(!state[a.i+2] && phase!=='finished') continue;
      const [u,v]=screenAt(a.x,a.y);
      include(u-cx,v-cy);
    }
    if(phase==='setup') for(const flag of flags) {
      include(flag.u,flag.v-30);
    }
    if(left===Infinity) return;
    x=(left+right)/2;
    y=(high+low)/2-13;
    // Leave some terrain beyond each flank in the opening shot.
    setScale(Math.min(innerWidth/Math.max(410,right-left+(portrait?125:245)),
      (bottom-top)/Math.max(220,low-high+(portrait?100:138))));
  }

  function resize() {
    if (!editor.hidden) positionEditor();
    top=phase==='setup'?Math.max($(Squads.placing?'#squad-place':'.map-tools').getBoundingClientRect().bottom,
      $('#conditions').getBoundingClientRect().bottom):$('#score').getBoundingClientRect().bottom;
    bottom=$('#dock').getBoundingClientRect().top;
    const vertical=innerHeight>innerWidth*1.16;
    if(portrait!==vertical) auto=true;
    portrait=vertical;
    // Include both ends of the front at overview zoom. The rotated map
    // needs extra room above the ridge and beside the army standards.
    const spanX=portrait?2*(fieldX*.27+fieldY*.963):fieldX*2;
    const spanY=portrait?2*(fieldX*.963+fieldY*.27)*.66:fieldY;
    const overview=Math.min(innerWidth/(spanX+290),(bottom-top)/(spanY+365));
    // Cap backing-store size on exceptionally long or narrow screens.
    minScale=Math.max(innerWidth/6144,innerHeight/6144,
      Math.sqrt(innerWidth*innerHeight/14000000),overview);
    maxScale=Math.max(4,Math.min(9,Math.min(innerWidth,innerHeight)/105));
    const ratio=Math.min(1,1050/innerWidth,860/innerHeight);
    const w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);
    if(fieldWeather.width!==w || fieldWeather.height!==h) {
      fieldWeather.width=w;
      fieldWeather.height=h;
      lastView={};
    }
    // A first layout precedes the initial fit.
    cx??=0;
    cy??=0;
    anchorFlags();
    if(auto && actors.length) fit();
    else setScale(scale);
  }

  function zoom(by,px=innerWidth/2,py=midY()) {
    const next=clamp(scale*by,minScale,maxScale);
    if(next===scale) return;
    auto=false;
    if(!target) {
      // Preserve the terrain point beneath the pointer as the view scales.
      x+=(px-innerWidth/2)*(1/scale-1/next);
      y+=(py-midY())*(1/scale-1/next);
    }
    setScale(next);
  }

  function follow(e) {
    const [unit]=pick(screenPoint(e),false);
    target=unit===target?null:unit;
    if(!target) return;
    auto=false;
    setScale(Math.max(scale,Math.min(innerWidth,innerHeight)/158));
    update(0);
  }

  function begin(e) {
    if(e.pointerType==='touch') touches.set(e.pointerId,e);
    if(touches.size===2) {
      const [a,b]=touches.values();
      pinch={distance:distance(a,b),x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2};
      clearSelection();
      pan=null;
      target=null;
    } else if(touches.size<2) {
      if(phase==='setup' && e.button===0 && (building || selection.length || pick(screenPoint(e),false).length)) return;
      pan={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
    }
    canvas.setPointerCapture(e.pointerId);
    e.stopImmediatePropagation();
  }
  const distance=(a,b)=>Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));

  function move(e) {
    if(touches.has(e.pointerId)) touches.set(e.pointerId,e);
    if(pinch) {
      e.stopImmediatePropagation();
      const [a,b]=touches.values();
      const d=distance(a,b);
      const px=(a.clientX+b.clientX)/2,py=(a.clientY+b.clientY)/2;
      auto=false;
      x-=(px-pinch.x)/scale;
      y-=(py-pinch.y)/scale;
      zoom(d/pinch.distance,px,py);
      center();
      pinch={distance:d,x:px,y:py};
    } else if(pan?.id===e.pointerId) {
      e.stopImmediatePropagation();
      const dx=e.clientX-pan.x,dy=e.clientY-pan.y;
      if(!pan.moved && Math.hypot(dx,dy)<4) return;
      pan={id:e.pointerId,x:e.clientX,y:e.clientY,moved:true};
      target=null;
      auto=false;
      hovering=[];
      canvas.style.cursor='grabbing';
      x-=dx/scale;
      y-=dy/scale;
      center();
    } else if(phase!=='setup' && e.pointerType==='mouse') {
      canvas.style.cursor=pick(screenPoint(e),false).length?'pointer':'';
    }
  }

  function end(e) {
    touches.delete(e.pointerId);
    if(pinch && touches.size<2) pinch=null;
    if(pan?.id!==e.pointerId) return;
    if(e.type==='pointerup' && !pan.moved && e.button===0 && phase!=='setup') follow(e);
    pan=null;
    canvas.style.cursor='';
  }

  function update(dt) {
    if(keys.size && !dialogs.some(d=>d.open)) {
      const pace=dt*650/scale;
      target=null;
      auto=false;
      x+=pace*(keys.has('d')-keys.has('a'));
      y+=pace*(keys.has('s')-keys.has('w'));
      center();
    }
    if(!target) return;
    if(state[target.i+2]<=0) { target=null; return; }
    const muzzle=Scenery.windowAt(target);
    const [sx,sy]=muzzle || screenAt(target.x,target.y);
    x=sx-cx-(muzzle?target.dir*8:0);
    y=sy-cy-(muzzle?2:10);
    center();
  }

  function setup() {
    $('#fit').onclick=fit;
    buttons().forEach((b,i)=>b.onclick=()=>zoom(i?1.35:1/1.35));
    canvas.addEventListener('wheel',e=>{
      e.preventDefault();
      if(!drag) zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?20:1),-240,240)*.002),e.clientX,e.clientY);
    },{passive:false});
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
    canvas.addEventListener('pointerdown',begin,true);
    canvas.addEventListener('pointermove',move,true);
    canvas.addEventListener('pointerup',end,true);
    canvas.addEventListener('pointercancel',end,true);
    window.addEventListener('keydown',e=>{
      if(e.ctrlKey || e.altKey || e.metaKey || e.target.matches('input') || dialogs.some(d=>d.open)) return;
      const key=e.key.toLowerCase();
      if(key==='+' || key==='=') zoom(1.25);
      else if(key==='-' || key==='_') zoom(.8);
      else if(key==='0') fit();
      else if(key==='escape') target=null;
      else if(['w','a','s','d'].includes(key)) keys.add(key);
      else return;
      e.preventDefault();
    });
    window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur',()=>{keys.clear();pan=null;pinch=null;touches.clear();});
  }
  return {setup,resize,fit,update,get target(){return target;}};
})();
