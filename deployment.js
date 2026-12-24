'use strict';
const editor=$('#editor');
let owner=null, selection=[], hovering=[], drag=null;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const coord = (a,x,y)=>{
  a.x=state[a.i]=x;
  a.y=state[a.i+1]=y;
};

function updatePanels(alive) {
  armyPanels.forEach((panel,t)=>{
    const formation=panel.querySelector('.formation');
    panel.querySelector('.size span').textContent=state[27+t];
    const name=custom[t].size?'Custom':formations[shapes[t]];
    formation.querySelector('span').textContent=name;
    formation.disabled=phase!=='setup';
    formation.title='Formation · '+name;
    Art.icon(formation.querySelector('canvas'),'formation',shapes[t]);
    panel.querySelectorAll('.company').forEach((card,k)=>{
      const [label,...kinds]=groups[k];
      const count=kind=>alive[t*kindsPerArmy+kind];
      const quantity=kinds.reduce((total,k)=>total+count(k),0);
      const kind=kinds.reduce((a,b)=>count(a)>=count(b)?a:b);
      if (+card.dataset.kind!==kind) {
        Troops.portrait(card.querySelector('canvas'),t,kind);
        card.dataset.kind=kind;
      }
      card.disabled=phase!=='setup';
      card.classList.toggle('empty',quantity===0);
      card.querySelector('output').value=quantity;
      card.title=label+' · '+kinds.map(k=>count(k)+' '+types[k][0]).join(' / ');
    });
  });
}

function closeEditor() {
  owner?.setAttribute('aria-expanded','false');
  owner=null;
  editor.hidden=true;
}

function positionEditor() {
  const panel=owner.closest('.army').getBoundingClientRect();
  const edge=$('#dock').getBoundingClientRect().top;
  const left=panel.left+(panel.width-editor.offsetWidth)/2;
  editor.style.left=clamp(left,6,innerWidth-editor.offsetWidth-6)+'px';
  editor.style.top=Math.max(5,edge-editor.offsetHeight-8)+'px';
}

function openEditor(button,t,title) {
  const toggle=owner===button;
  closeEditor();
  clearSelection();
  if(toggle) return false;
  owner=button;
  owner.setAttribute('aria-expanded','true');
  editor.hidden=false;
  editor.className='steel '+sides[t].toLowerCase();
  editor.innerHTML=`<div class="army-head"><h2>${sides[t]} ${title}</h2>
    <button class="close" aria-label="Close editor">×</button></div>`;
  editor.querySelector('.close').onclick=closeEditor;
  return true;
}

function chooseShape(t,button) {
  if(!openEditor(button,t,'formation')) return;
  const list=document.createElement('div');
  list.className='choices';
  formations.forEach((name,f)=>{
    const option=document.createElement('button');
    option.innerHTML=`<canvas width="18" height="18"></canvas><span>${name}</span>`;
    Art.icon(option.querySelector('canvas'),'formation',f);
    option.setAttribute('aria-pressed',!custom[t].size && shapes[t]===f);
    option.onclick=()=>{
      shapes[t]=f;
      custom[t].clear();
      closeEditor();
      deploy();
      tone(420);
    };
    list.append(option);
  });
  editor.append(list);
  positionEditor();
}

function chooseSize(t,button) {
  if(!openEditor(button,t,'army size')) return;
  const list=document.createElement('div');
  list.className='choices';
  const base=t*kindsPerArmy;
  for(const count of [50,100,250,500]) {
    const option=document.createElement('button');
    option.innerHTML='<span>'+count+'</span>';
    option.setAttribute('aria-pressed',state[27+t]===count);
    option.onclick=()=>{
      // Round cumulative proportions so the last rank always totals exactly
      // the selected size, even with a mixed army and fractional quotas.
      const total=state[27+t];
      let sum=0, used=0;
      for(let i=base;i<base+kindsPerArmy;i++) {
        sum+=roster[i];
        const next=Math.round(sum*count/total);
        roster[i]=next-used;
        used=next;
      }
      custom[t].clear();
      closeEditor();
      deploy();
    };
    list.append(option);
  }
  editor.append(list);
  editor.insertAdjacentHTML('beforeend','<p>Scale this roster and reapply its formation.</p>');
  positionEditor();
}

function chooseTroops(t,group,button) {
  const [name,...kinds]=group;
  if(!openEditor(button,t,name)) return;
  function refresh() {
    const size=state[27+t];
    editor.querySelector('h2').textContent=sides[t]+' '+name+' · '+size+'/'+armyLimit;
    editor.querySelectorAll('.variant').forEach((row,i)=>{
      const count=roster[kindsPerArmy*t+kinds[i]];
      const input=row.querySelector('input');
      input.value=count;
      input.max=armyLimit-size+count;
      input.min=Number(size===count);
      row.querySelector('.move').disabled=count===0;
      row.querySelector('.add').disabled=size>=armyLimit;
      row.querySelector('.remove').disabled=count===0 || size===1;
    });
  }
  for(const kind of kinds) {
    const [type,description]=types[kind], index=kindsPerArmy*t+kind;
    const label=sides[t]+' '+type;
    const row=document.createElement('div');
    row.className='variant';
    row.innerHTML=`<canvas class="portrait" width="64" height="64"></canvas>
      <div class="detail"><strong>${type}</strong><small>${description}</small></div>
      <button class="move" aria-label="Move ${label}" title="Move all ${type}"><canvas width="18" height="18"></canvas></button>
      <button class="remove" aria-label="Remove ${label}"><span>−</span></button>
      <input type="number" step="1" inputmode="numeric" aria-label="${label} count">
      <button class="add" aria-label="Add ${label}"><span>+</span></button>`;
    Troops.portrait(row.querySelector('.portrait'),t,kind);
    Art.icon(row.querySelector('.move canvas'),'move');
    row.querySelector('.move').onclick=()=>{
      closeEditor();
      select(actors.filter(a=>a.side===t && a.kind===kind));
    };
    const input=row.querySelector('input');
    function setCount(n) {
      const previous=roster[index];
      const count=Number.isFinite(n)?clamp(Math.round(n),+input.min,+input.max):previous;
      input.value=count;
      if(count===previous) return;
      roster[index]=count;
      for(let i=count;i<previous;i++) custom[t].delete(kind+'-'+i);
      deploy();
      refresh();
      tone(count>previous?560:390);
    }
    input.onfocus=()=>input.select();
    input.onchange=()=>setCount(input.valueAsNumber);
    input.onkeydown=e=>{
      if(e.key==='Enter') input.blur();
      if(e.key==='Escape') input.value=roster[index];
    };
    for(const delta of [-1,1]) {
      row.querySelector(delta>0?'.add':'.remove').onclick=e=>setCount(roster[index]+delta*(e.shiftKey?10:1));
    }
    editor.append(row);
  }
  editor.insertAdjacentHTML('beforeend','<p>Type a count or Shift-click ± to change by 10.</p>');
  refresh();
  positionEditor();
}

// Save edits by team, kind and serial within the kind, independent of WASM
// indices. Inserting a new front rank must not lose a moved marksman.
function restorePositions() {
  const placed=[];
  const pending=[];
  for(const a of actors) {
    const saved=custom[a.side].get(a.key);
    if(saved) {
      coord(a,saved.x,saved.y);
      placed.push(a);
    } else pending.push(a);
  }
  for(const a of pending) {
    // After a roster change, route new units around pinned ones.
    if(custom[a.side].size) {
      const offset=freeOffset([a],placed,0,0);
      if(offset) coord(a,a.x+offset.x,a.y+offset.y);
    }
    placed.push(a);
  }
}

function anchorFlags() {
  if(phase!=='setup') return;
  flags.forEach((flag,t)=>{
    const sign=t?1:-1;
    let edge=-Infinity,sum=0,count=0;
    for(const a of actors) {
      if(a.side!==t) continue;
      const [x,y]=screenAt(a.x,a.y);
      edge=Math.max(edge,sign*(x-cx));
      sum+=y-cy;
      count++;
    }
    if(!count) return;
    flag.u=sign*(edge+22);
    flag.v=sum/count-25;
  });
  positionFlags();
}

function positionFlags() {
  for(const f of flags) { f.x=cx+f.u; f.y=cy+f.v; }
}

// World-space bounds and collision checks are shared between both cameras.
function movementBounds(list) {
  const side=list[0].side;
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for(const a of list) {
    left=Math.min(left,a.x);
    right=Math.max(right,a.x);
    top=Math.min(top,a.y);
    bottom=Math.max(bottom,a.y);
  }
  return (dx,dy)=>({
    x:clamp(dx,(side?22:-fieldX)-left,(side?fieldX:-22)-right),
    y:clamp(dy,-fieldY-top,fieldY-bottom)
  });
}

function freeOffset(list,others,dx,dy) {
  const constrain=movementBounds(list);
  const desired=constrain(dx,dy);
  function fits(p) {
    for(const a of list) {
      const x=a.x+p.x,y=a.y+p.y;
      for(const b of others) {
        if(Math.abs(x-b.x)<17 && (x-b.x)**2+(y-b.y)**2<17**2) return false;
      }
    }
    return true;
  }
  if(fits(desired)) return desired;
  for(let r=6;r<=(list.length===1?180:42);r+=6) {
    for(let n=0;n<16;n++) {
      const angle=n*Math.PI/8;
      const p=constrain(desired.x+r*Math.cos(angle),desired.y+r*Math.sin(angle));
      if(fits(p)) return p;
    }
  }
  return null;
}

function select(list) {
  selection=list;
  hovering=[];
  $('#hint span').textContent=list.length?'Pick a destination':'Drag troops or flags';
  canvas.style.cursor=list.length?'crosshair':'';
}

function clearSelection() {
  if(drag) {
    for(const {actor,x,y} of drag.initial) coord(actor,x,y);
    drag=null;
    previewShelters();
    anchorFlags();
  }
  if(Squads.placing) Squads.stop();
  select([]);
}

// Resolve a click on the visible wall or canopy before unprojecting the
// ground behind it. An elevated roof may be many ground units from its base.
function shelterDrop(p) {
  if(selection.length!==1) return 0;
  const a=selection[0], post=Scenery.pick(p,a.side);
  if(!post || !Scenery.eligible(a.kind,state[post])) return 0;
  return state[post+8]<state[post+4] || a.shelter===post ? post : 0;
}

function finishMove(dx,dy,post=0) {
  if(post) {
    dx=state[post+1]-selection[0].x;
    dy=state[post+2]-selection[0].y;
  }
  const moving=new Set(selection);
  const others=actors.filter(a=>a.side===selection[0].side && !moving.has(a));
  const offset=freeOffset(selection,others,dx,dy);
  if(offset) {
    for(const a of selection) coord(a,a.x+offset.x,a.y+offset.y);
  }
  // Save the actual positions after any overflow moves out to the street.
  previewShelters();
  anchorFlags();
  if(offset) {
    for(const a of selection) custom[a.side].set(a.key,{x:a.x,y:a.y});
    updateHUD();
    tone(365);
  }
  clearSelection();
}

function screenPoint(e) {
  const bounds=canvas.getBoundingClientRect();
  const sx=(e.clientX-bounds.left)*canvas.width/bounds.width;
  const sy=(e.clientY-bounds.top)*canvas.height/bounds.height;
  return {sx,sy};
}

function point(e) {
  const {sx,sy}=screenPoint(e);
  return unproject(sx,sy);
}

function pick(p,group) {
  let nearest=null, distance=Infinity;
  for(const a of actors) {
    if(a.occluded || state[a.i+2]<=0) continue;
    const tall=largeUnit(a.kind);
    const dx=p.sx-a.sx, dy=p.sy-a.sy+(tall?13:10);
    const d=dx*dx+dy*dy*.7;
    if(d<distance && d<(tall?246:164)) { nearest=a; distance=d; }
  }
  const flagIndex=flags.findIndex((f,t)=>{
    const x=(p.sx-f.x)*(t?1:-1);
    return x>=-5 && x<35 && p.sy>f.y-57 && p.sy<f.y-22;
  });
  if(phase==='setup' && flagIndex>=0) return actors.filter(a=>a.side===flagIndex);
  if(!nearest) return [];
  return group?actors.filter(a=>a.side===nearest.side && a.kind===nearest.kind):[nearest];
}

function beginMove(e) {
  if(phase!=='setup' || e.button!==0 || !e.isPrimary || drag) return;
  const p=point(e);
  if(building) { placeWork(p); return; }
  const hit=pick(p,e.shiftKey);
  if(e.altKey && hit.length===1 && hit[0].file) Squads.position(hit[0].file);
  if(Squads.placing && !hit.some(a=>selection.includes(a))) {
    if(hit.length===1 && hit[0].file && hit[0].side===selection[0].side) Squads.position(hit[0].file);
    else { Squads.place(p.x,p.y); return; }
  }
  if(selection.length && !hit.some(a=>selection.includes(a))) {
    const post=shelterDrop(p);
    if(!post && (p.x>0)!==!!selection[0].side) { clearSelection(); return; }
    const x=selection.reduce((sum,a)=>sum+a.x,0)/selection.length;
    const y=selection.reduce((sum,a)=>sum+a.y,0)/selection.length;
    finishMove(p.x-x,p.y-y,post);
    return;
  }
  if(!hit.length) return;
  if(!selection.length) select(hit);
  canvas.setPointerCapture(e.pointerId);
  drag={p,id:e.pointerId,moved:false,constrain:movementBounds(selection),
    initial:selection.map(a=>({actor:a,x:a.x,y:a.y,side:a.side}))};
}

function previewMove(e) {
  if(phase!=='setup') return;
  const p=drag || building?point(e):screenPoint(e);
  if(building) { previewWork(p); return; }
  if(selection.length===1 && !Squads.placing) {
    const post=shelterDrop(p);
    $('#hint span').textContent=post?(state[post]===3?'Enter building':state[post]===5?'Shelter in rubble':'Take tree cover'):'Pick a destination';
  }
  if(!drag) {
    if(Squads.placing && e.pointerType!=='touch') {
      const a=pick(p,false)[0];
      Squads.hover(a?.file && a.side===selection[0].side?null:unproject(p.sx,p.sy));
      return;
    }
    if(!selection.length && e.pointerType!=='touch') {
      hovering=pick(p,e.shiftKey);
      if(e.altKey && hovering.length===1 && hovering[0].file) hovering=hovering[0].file.list;
      canvas.style.cursor=hovering.length?'grab':'';
    }
    return;
  }
  if(e.pointerId!==drag.id) return;
  if(!drag.moved && Math.hypot(p.sx-drag.p.sx,p.sy-drag.p.sy)<2) return;
  drag.moved=true;
  canvas.style.cursor='grabbing';
  if(Squads.placing) {
    const spots=Squads.plan(p.x,p.y);
    drag.initial.forEach(({actor,x,y},i)=>{
      actor.shelter=0;
      coord(actor,spots?.[i].x??x,spots?.[i].y??y);
    });
    anchorFlags();
    return;
  }
  const offset=drag.constrain(p.x-drag.p.x,p.y-drag.p.y);
  for(const {actor,x,y} of drag.initial) {
    actor.shelter=0;
    coord(actor,x+offset.x,y+offset.y);
  }
  anchorFlags();
}

function endMove(e) {
  if(!drag || e.pointerId!==drag.id) return;
  const {initial,moved}=drag;
  const dx=selection[0].x-initial[0].x, dy=selection[0].y-initial[0].y;
  for(const {actor,x,y} of initial) coord(actor,x,y);
  drag=null;
  if(moved && Squads.placing) {
    const p=point(e);
    Squads.place(p.x,p.y);
  } else if(moved) finishMove(dx,dy,shelterDrop(point(e)));
}

function drawSelection() {
  if(selection.length) {
    const side=selection[0].side?1:-1;
    ctx.save();
    ctx.beginPath();
    const corners=[[22,-fieldY],[fieldX,-fieldY],[fieldX,fieldY],[22,fieldY]];
    for(let k=0;k<4;k++) {
      const [x,y]=corners[k], [u,v]=corners[(k+1)%4];
      for(let t=0;t<1;t+=1/64) ctx.lineTo(...screenAt(side*(x+(u-x)*t),y+(v-y)*t));
    }
    ctx.closePath();
    ctx.fillStyle=side<0?'#4167ff20':'#f0262020';
    ctx.fill();
    ctx.strokeStyle='#ffe4acbb'; ctx.setLineDash([5,4]); ctx.stroke();
    ctx.restore();
  }
  for(const a of selection.length?selection:hovering) {
    if(a.occluded) continue;
    ctx.beginPath();
    ctx.ellipse(a.sx,a.sy,13,6,0,0,Math.PI*2);
    ctx.strokeStyle='#231715b0'; ctx.lineWidth=3; ctx.stroke();
    ctx.strokeStyle='#ffed98'; ctx.lineWidth=1.5; ctx.stroke();
  }
}

function setupDeployment() {
  armyPanels.forEach((panel,t)=>{
    panel.innerHTML=`<div class="army-head">
      <h2><canvas width="18" height="18"></canvas><span>${sides[t]}<span class="suffix"> Army</span></span></h2>
      <button class="size" aria-label="${sides[t]} army size" title="Scale this army to 50, 100, 250 or 500 troops" aria-expanded="false">
        <span></span><i class="arrow"></i>
      </button>
      <button class="formation" aria-label="${sides[t]} formation" aria-expanded="false">
        <canvas width="18" height="18"></canvas><span></span><i class="arrow"></i>
      </button></div><div class="roster"></div>`;
    Art.icon(panel.querySelector('h2 canvas'),'chevron');
    const size=panel.querySelector('.size');
    size.onclick=()=>chooseSize(t,size);
    const formation=panel.querySelector('.formation');
    formation.onclick=()=>chooseShape(t,formation);
    for(const group of groups) {
      const card=document.createElement('button');
      card.className='company';
      card.setAttribute('aria-label','Edit '+sides[t]+' '+group[0]);
      card.setAttribute('aria-expanded','false');
      card.innerHTML=`<canvas width="64" height="64"></canvas><span>${group[0]}</span><output></output>`;
      card.onclick=()=>chooseTroops(t,group,card);
      panel.querySelector('.roster').append(card);
    }
  });
  canvas.addEventListener('pointerdown',beginMove);
  canvas.addEventListener('pointermove',previewMove);
  canvas.addEventListener('pointerup',endMove);
  canvas.addEventListener('pointercancel',clearSelection);
  canvas.addEventListener('pointerleave',()=>{ hovering=[]; ghost=null; Squads.hover(null); });
  document.addEventListener('pointerdown',e=>{
    if(!editor.contains(e.target) && !owner?.contains(e.target)) closeEditor();
    if(Squads.placing && e.target.closest('#squad-place,#camera')) return;
    if(e.target!==canvas && selection.length) clearSelection();
  },true);
  document.addEventListener('keydown',e=>{
    if(dialogs.some(d=>d.open)) return;
    if(e.key==='Escape') { stopBuilding(); closeEditor(); clearSelection(); }
    if(selection.length && !drag && e.key.startsWith('Arrow')) {
      const [dx,dy]={ArrowUp:[0,-6],ArrowDown:[0,6],ArrowLeft:[-6,0],ArrowRight:[6,0]}[e.key];
      if(Squads.placing) {
        const center=key=>selection.reduce((sum,a)=>sum+a[key],0)/selection.length;
        Squads.place(center('x')+(portrait?-dy:dx),center('y')+(portrait?dx:dy));
        e.preventDefault();
        return;
      }
      const keep=selection;
      finishMove(portrait?-dy:dx,portrait?dx:dy);
      select(keep);
      e.preventDefault();
    }
  });
}

runGame();
