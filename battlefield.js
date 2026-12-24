'use strict';

// Positions stay on the same ground grid as the Blood solver. The camera
// lifts soldiers, fieldworks and tracks by the height of the local sand.
function screenAt(x,y) {
  const [u,v]=project(x,y);
  return [cx+u,cy+v-(state[33]?Terrain.height(state,x,y):0)];
}

// Project a tap back onto the nearest visible point on an uneven surface.
// A ray can cross two faces, so search from the foreground toward the back.
function unproject(sx,sy) {
  const px=sx-cx, py=sy-cy;
  const det=.27*.27+.963*.963;
  function groundAt(lift) {
    const v=py+lift;
    if(!portrait) return [px,v*2];
    return [(px*.27-v*.963/.66)/det,(px*.963+v*.27/.66)/det];
  }
  let [x,y]=groundAt(0);
  if(state[33]) [x,y]=Terrain.pick(state,px,py,portrait);
  return {sx,sy,x,y};
}

let lastNight,lastMorning;
function updateSky() {
  const clock=state[39]+.25;
  const minutes=Math.round(clock*1440);
  const stamp=[Math.floor(minutes/60)%24,minutes%60].map(v=>String(v).padStart(2,'0')).join(':');
  const night=state[36];
  const day=Math.floor(minutes/1440)+1;
  $('#timer').textContent=stamp;
  const dayLabel='Day '+day;
  if($('#day').textContent!==dayLabel) $('#day').textContent=dayLabel;
  const morning=minutes%1440<720;
  const dark=night>.5 || (night===.5 && !morning);
  $('#clock').classList.toggle('night',dark);
  if(phase==='setup' || phase==='paused') {
    $('#climate').textContent=state[35]?'Sandstorm':isWinter()?'Snowfall':isCity()?'Street fighting':dark?'Nightfall':'Clear skies';
    $('#visibility').textContent='Sight '+Math.round(100*state[37]/235)+'%';
    $('#accuracy').textContent='Aim '+Math.round(100-52*state[35]-12*night)+'%';
  }
  if(night===lastNight && morning===lastMorning) return;
  lastNight=night;
  lastMorning=morning;
  const twilight=4*night*(1-night)*.28;
  $('#light').style.background=`linear-gradient(#0b1016a6,transparent 27%,transparent 65%,#080c12a6),
    linear-gradient(${morning?215:145}deg,rgba(227,111,46,${twilight}),transparent),
    rgba(9,18,37,${.025+.18*night})`;
}

// The two prepared lines use the same editable cover as a hand-dug trench.
// Keep these separate so switching environments retains the user's defenses.
const fieldworks={desert:[],meadow:[],winter:trenchLines(),city:[]};
let works=fieldworks.desert;
function selectWorks(map) {
  works=fieldworks[map];
}

function trenchLines() {
  const trenches=[];
  for(const side of [-1,1]) {
    for(let n=-2;n<=2;n++) {
      const offset=[9,-2,-12,0,11][n+2];
      trenches.push({type:1,x:side*(156+offset)+n*22,y:n*62});
    }
  }
  return trenches;
}

function resetWorks() {
  works.length=0;
  if(works===fieldworks.winter) works.push(...trenchLines());
}
let building=0, ghost=null;
function syncWorks() {
  // One ordered placement history, separate regions for shelter and mines.
  state.fill(0,worksAt,minesAt+24*4);
  let cover=worksAt, mine=minesAt;
  for(const {type,x,y} of works) {
    if(type===3) {
      state.set([x,y,x<0?1:2,0],mine);
      mine+=4;
    } else {
      state.set([type,x,y],cover);
      cover+=3;
    }
  }
  const count=works.filter(w=>w.type===3).length;
  $('#mine-count').textContent=count+' / 24';
  $('#undo').disabled=$('#clear-works').disabled=!works.length;
}

function stopBuilding() {
  $('#workshop').hidden=true;
  $('#works').setAttribute('aria-expanded','false');
  $('#works').classList.remove('active');
  if(building) clearSelection();
  building=0;
  ghost=null;
}

function prepareWorks() {
  const menu=$('#workshop'), button=$('#works');
  button.onclick=()=>{
    const open=menu.hidden && !building;
    stopBuilding();
    closeEditor();
    clearSelection();
    if(!open) return;
    syncWorks();
    button.setAttribute('aria-expanded','true');
    menu.hidden=false;
  };
  $('#close-works').onclick=stopBuilding;
  $('#undo').onclick=()=>{ works.pop(); syncWorks(); };
  $('#clear-works').onclick=()=>{ works.length=0; syncWorks(); };
  all('[data-work]').forEach(option=>option.onclick=()=>{
    stopBuilding();
    building=+option.dataset.work;
    button.classList.add('active');
    canvas.style.cursor='crosshair';
    $('#hint span').textContent=building===3?'Tap to lay mines':building===1?'Tap to dig a trench':'Tap to place sandbags';
  });
  document.addEventListener('pointerdown',e=>{
    if(menu.contains(e.target) || button.contains(e.target)) return;
    if(building && e.target===canvas) return;
    stopBuilding();
  },true);
}

function previewWork(p) {
  const side=Math.sign(p.x);
  const mine=building===3;
  const count=works.filter(w=>Math.sign(w.x)===side && (w.type===3)===mine).length;
  if(mine) {
    const {x,y}=p;
    const clear=works.every(w=>w.type===3?Math.hypot(w.x-x,w.y-y)>=24:
      Math.abs(w.y-y)>40 || Math.abs(w.x-x-.36*(w.y-y))>23);
    const valid=count<12 && clear && Math.abs(x)>=6 && Math.abs(x)<=fieldX && Math.abs(y)<=fieldY;
    ghost={type:3,x,y,valid};
    $('#hint span').textContent=count>=12?'Side limit reached':!valid?'Choose open ground':
      (side<0?'Blue':'Red')+' mines · '+count+'/12';
    return;
  }
  const x=side*clamp(Math.abs(p.x),44,fieldX-27), y=clamp(p.y,-fieldY+34,fieldY-34);
  const clear=works.every(w=>Math.abs(w.y-y)>(w.type===3?40:64) ||
    Math.abs(w.x-x-.36*(w.y-y))>(w.type===3?23:30));
  const valid=count<6 && clear && Math.abs(p.x)>18 && Math.abs(p.x)<=fieldX && Math.abs(p.y)<=fieldY;
  ghost={type:building,x,y,valid};
  $('#hint span').textContent=count>=6?'Side limit reached':!valid?'Choose open ground':
    building===1?'Tap to dig a trench':'Tap to place sandbags';
}

function drawMinePreview({x,y,valid}) {
  ctx.save();
  ctx.strokeStyle=valid?'#ffe8a1':'#ff675a';
  ctx.setLineDash([4,3]);
  ctx.beginPath();
  for(let i=0;i<=32;i++) {
    const theta=i*Math.PI/16;
    ctx.lineTo(...screenAt(x+18*Math.cos(theta),y+18*Math.sin(theta)));
  }
  ctx.stroke();
  const [sx,sy]=screenAt(x,y);
  ctx.fillStyle=valid?(x<0?'#84caff':'#ff866b'):'#ff675a';
  ctx.fillRect(sx-5,sy-1,11,3);
  ctx.fillRect(sx-1,sy-5,3,11);
  ctx.restore();
}

function placeWork(p) {
  previewWork(p);
  if(!ghost.valid) return;
  works.push(ghost);
  syncWorks();
  tone(134,.16);
  if(building===3 && works.filter(w=>w.type===3).length<24) {
    ghost=null;
    $('#hint span').textContent='Lay more · Esc to finish';
    return;
  }
  stopBuilding();
}

function protectedAt(a) {
  return works.some(w=>w.type!==3 && Math.abs(a.y-w.y)<=34 && Math.abs(a.x-w.x-.36*(a.y-w.y))<=16);
}


function drawCondition(a,y) {
  const sheltered=phase==='setup'?(a.shelter || protectedAt(a)):state[a.i+14]>0;
  const afraid=a.status===1;
  const x=a.sx;
  if(sheltered) {
    ctx.fillStyle='#1b2435'; ctx.fillRect(x-4,y-8,8,7); ctx.fillRect(x-2,y-1,4,1);
    ctx.fillStyle='#acddff'; ctx.fillRect(x-3,y-7,6,4); ctx.fillRect(x-2,y-3,4,2);
    ctx.fillStyle='#266583'; ctx.fillRect(x,y-6,2,3); ctx.fillRect(x,y-3,1,1);
  }
  if(afraid) {
    const left=x+(sheltered?6:-2);
    ctx.fillStyle='#351514'; ctx.fillRect(left,y-10,5,10);
    ctx.fillStyle='#ffd063'; ctx.fillRect(left+1,y-9,3,5); ctx.fillRect(left+1,y-3,3,2);
  }
}
