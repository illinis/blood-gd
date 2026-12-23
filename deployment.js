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
    const name=custom[t].size?'Custom':formations[shapes[t]];
    formation.querySelector('span').textContent=name;
    formation.disabled=phase!=='setup';
    formation.title='Formation · '+name;
    Art.icon(formation.querySelector('canvas'),'formation',shapes[t]);
    panel.querySelectorAll('.company').forEach((card,k)=>{
      const [label,first,second]=groups[k];
      const one=alive[t*12+first], two=alive[t*12+second];
      const quantity=one+two;
      const kind=two>one?second:first;
      if (+card.dataset.kind!==kind) {
        Troops.portrait(card.querySelector('canvas'),t,kind);
        card.dataset.kind=kind;
      }
      card.disabled=phase!=='setup';
      card.classList.toggle('empty',quantity===0);
      card.querySelector('output').value=quantity;
      card.title=label+' · '+one+' '+types[first][0]+' / '+two+' '+types[second][0];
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

function chooseTroops(t,group,button) {
  const [name,...kinds]=group;
  if(!openEditor(button,t,name)) return;
  function refresh() {
    const size=state[27+t];
    editor.querySelector('h2').textContent=sides[t]+' '+name+' · '+size+'/60';
    editor.querySelectorAll('.variant').forEach((row,i)=>{
      const count=roster[12*t+kinds[i]];
      row.querySelector('output').value=count;
      row.querySelector('.move').disabled=count===0;
      row.querySelector('.add').disabled=count===20 || size>=60;
      row.querySelector('.remove').disabled=count===0 || size===1;
    });
  }
  for(const kind of kinds) {
    const [type,description]=types[kind], index=12*t+kind;
    const label=sides[t]+' '+type;
    const row=document.createElement('div');
    row.className='variant';
    row.innerHTML=`<canvas class="portrait" width="64" height="64"></canvas>
      <div class="detail"><strong>${type}</strong><small>${description}</small></div>
      <button class="move" aria-label="Move ${label}" title="Move all ${type}"><canvas width="18" height="18"></canvas></button>
      <button class="remove" aria-label="Remove ${label}"><span>−</span></button>
      <output aria-label="${label}"></output>
      <button class="add" aria-label="Add ${label}"><span>+</span></button>`;
    Troops.portrait(row.querySelector('.portrait'),t,kind);
    Art.icon(row.querySelector('.move canvas'),'move');
    row.querySelector('.move').onclick=()=>{
      closeEditor();
      select(actors.filter(a=>a.side===t && a.kind===kind));
    };
    for(const delta of [-1,1]) {
      row.querySelector(delta>0?'.add':'.remove').onclick=()=>{
        roster[index]+=delta;
        if(delta<0) custom[t].delete(kind+'-'+roster[index]);
        deploy();
        refresh();
        tone(delta>0?560:390);
      };
    }
    editor.append(row);
  }
  refresh();
  positionEditor();
}

// Save edits by team, kind and serial within the kind, independent of WASM
// indices. Inserting a new front rank must not lose a moved archer.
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
  if(cx!==undefined) anchorFlags();
}

function anchorFlags() {
  flags.forEach((flag,t)=>{
    const troops=actors.filter(a=>a.side===t);
    if(!troops.length) return;
    if(phase==='setup' || state[26]===0) {
      flag.dx=troops.reduce((sum,a)=>sum+a.x,0)/troops.length - (t?172:-172);
      flag.dy=troops.reduce((sum,a)=>sum+a.y,0)/troops.length;
    }
    const [x,y]=project(flag.dx,flag.dy);
    const bx=portrait?170:249, by=portrait?(t?-136:101):-46;
    flag.x=clamp(cx+(t?bx:-bx)+x,37,canvas.width-37);
    flag.y=clamp(cy+by+y,62,cy+(portrait?172:60));
  });
}

// World-space bounds and collision checks are shared between both cameras.
function constrain(list,dx,dy) {
  const side=list[0].side;
  const xs=list.map(a=>a.x), ys=list.map(a=>a.y);
  return {
    x:clamp(dx,(side?22:-305)-Math.min(...xs),(side?305:-22)-Math.max(...xs)),
    y:clamp(dy,-143-Math.min(...ys),143-Math.max(...ys))
  };
}

function freeOffset(list,others,dx,dy) {
  const desired=constrain(list,dx,dy);
  const fits=p=>list.every(a=>others.every(b=>
    (a.x+p.x-b.x)**2+(a.y+p.y-b.y)**2>=17**2));
  if(fits(desired)) return desired;
  for(let r=6;r<=(list.length===1?180:42);r+=6) {
    for(let n=0;n<16;n++) {
      const angle=n*Math.PI/8;
      const p=constrain(list,desired.x+r*Math.cos(angle),desired.y+r*Math.sin(angle));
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
    anchorFlags();
  }
  select([]);
}

function finishMove(dx,dy) {
  const others=actors.filter(a=>a.side===selection[0].side && !selection.includes(a));
  const offset=freeOffset(selection,others,dx,dy);
  if(offset) {
    for(const a of selection) {
      coord(a,a.x+offset.x,a.y+offset.y);
      custom[a.side].set(a.key,{x:a.x,y:a.y});
    }
    anchorFlags();
    updateHUD();
    tone(365);
  }
  clearSelection();
}

function point(e) {
  const bounds=canvas.getBoundingClientRect();
  const sx=(e.clientX-bounds.left)*canvas.width/bounds.width;
  const sy=(e.clientY-bounds.top)*canvas.height/bounds.height;
  const x=sx-cx, y=sy-cy;
  if(!portrait) return {sx,sy,x,y:2*y};
  const det=.27*.27+.963*.963;
  return {sx,sy,x:(x*.27-y*.963/.66)/det,y:(x*.963+y*.27/.66)/det};
}

function pick(p,group) {
  let nearest=null, distance=Infinity;
  for(const a of actors) {
    const tall=[2,5,8,10,11].includes(a.kind);
    const dx=p.sx-a.sx, dy=p.sy-a.sy+(tall?13:10);
    const d=dx*dx+dy*dy*.7;
    if(d<distance && d<(tall?246:164)) { nearest=a; distance=d; }
  }
  const flagIndex=flags.findIndex((f,t)=>{
    const x=(p.sx-f.x)*(t?1:-1);
    return x>=-5 && x<35 && p.sy>f.y-57 && p.sy<f.y-22;
  });
  if(flagIndex>=0) return actors.filter(a=>a.side===flagIndex);
  if(!nearest) return [];
  return group?actors.filter(a=>a.side===nearest.side && a.kind===nearest.kind):[nearest];
}

function beginMove(e) {
  if(phase!=='setup' || e.button!==0 || !e.isPrimary || drag) return;
  const p=point(e), hit=pick(p,e.shiftKey);
  if(selection.length && !hit.some(a=>selection.includes(a))) {
    if((p.x>0)!==!!selection[0].side) { clearSelection(); return; }
    const x=selection.reduce((sum,a)=>sum+a.x,0)/selection.length;
    const y=selection.reduce((sum,a)=>sum+a.y,0)/selection.length;
    finishMove(p.x-x,p.y-y);
    return;
  }
  if(!hit.length) return;
  if(!selection.length) select(hit);
  canvas.setPointerCapture(e.pointerId);
  drag={p,id:e.pointerId,moved:false,initial:selection.map(a=>({actor:a,x:a.x,y:a.y,side:a.side}))};
}

function previewMove(e) {
  if(phase!=='setup') return;
  const p=point(e);
  if(!drag) {
    if(!selection.length && e.pointerType!=='touch') {
      hovering=pick(p,e.shiftKey);
      canvas.style.cursor=hovering.length?'grab':'';
    }
    return;
  }
  if(e.pointerId!==drag.id) return;
  if(!drag.moved && Math.hypot(p.sx-drag.p.sx,p.sy-drag.p.sy)<2) return;
  drag.moved=true;
  canvas.style.cursor='grabbing';
  const offset=constrain(drag.initial,p.x-drag.p.x,p.y-drag.p.y);
  for(const {actor,x,y} of drag.initial) coord(actor,x+offset.x,y+offset.y);
  anchorFlags();
}

function endMove(e) {
  if(!drag || e.pointerId!==drag.id) return;
  const {initial,moved}=drag;
  const dx=selection[0].x-initial[0].x, dy=selection[0].y-initial[0].y;
  for(const {actor,x,y} of initial) coord(actor,x,y);
  drag=null;
  if(moved) finishMove(dx,dy);
}

function drawSelection() {
  if(selection.length) {
    const side=selection[0].side?1:-1;
    ctx.save();
    ctx.beginPath();
    for(const [x,y] of [[22,-143],[305,-143],[305,143],[22,143]]) {
      const [sx,sy]=project(side*x,y);
      ctx.lineTo(cx+sx,cy+sy);
    }
    ctx.closePath();
    ctx.fillStyle=side<0?'#4167ff20':'#f0262020';
    ctx.fill();
    ctx.strokeStyle='#ffe4acbb'; ctx.setLineDash([5,4]); ctx.stroke();
    ctx.restore();
  }
  for(const a of selection.length?selection:hovering) {
    ctx.beginPath();
    ctx.ellipse(a.sx,a.sy,13,6,0,0,Math.PI*2);
    ctx.strokeStyle='#231715b0'; ctx.lineWidth=3; ctx.stroke();
    ctx.strokeStyle='#ffed98'; ctx.lineWidth=1.5; ctx.stroke();
  }
}

function setupDeployment() {
  armyPanels.forEach((panel,t)=>{
    panel.innerHTML=`<div class="army-head">
      <h2><canvas width="18" height="18"></canvas>${sides[t]} Army</h2>
      <button class="formation" aria-label="${sides[t]} formation" aria-expanded="false">
        <canvas width="18" height="18"></canvas><span></span><i class="arrow"></i>
      </button></div><div class="roster"></div>`;
    Art.icon(panel.querySelector('h2 canvas'),'chevron');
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
  canvas.addEventListener('pointerleave',()=>{ hovering=[]; });
  document.addEventListener('pointerdown',e=>{
    if(!editor.contains(e.target) && !owner?.contains(e.target)) closeEditor();
    if(e.target!==canvas && selection.length) clearSelection();
  },true);
  document.addEventListener('keydown',e=>{
    if(dialogs.some(d=>d.open)) return;
    if(e.key==='Escape') { closeEditor(); clearSelection(); }
    if(selection.length && !drag && e.key.startsWith('Arrow')) {
      const [dx,dy]={ArrowUp:[0,-6],ArrowDown:[0,6],ArrowLeft:[-6,0],ArrowRight:[6,0]}[e.key];
      const keep=selection;
      finishMove(portrait?-dy:dx,portrait?dx:dy);
      select(keep);
      e.preventDefault();
    }
  });
}

runGame();
