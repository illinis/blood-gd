'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const canvas = $('#field'), ctx = canvas.getContext('2d');
const guide = $('#guide'), start = $('#start');
const types = [
  ['Assault infantry','Submachine guns · short bursts'], ['Marksmen','Scoped rifles · long range'],
  ['Mounted scouts','Fast patrols · carbines'], ['Riflemen','Bolt-action service rifles'],
  ['AT riflemen','Anti-tank rifles · light armour'], ['Mounted rifles','Cavalry · service rifles'],
  ['Machine gunners','Suppressive light machine guns'], ['Motorcycles','Sidecar machine guns'],
  ['Medium tanks','Tank guns · break through walls'], ['Bazooka teams','Anti-tank rockets'],
  ['Heavy tanks','Heavy guns · thick armour'], ['Light tanks','Fast tracks · light cannon'],
  ['Signalmen','Signal lamps · pistols'], ['Armoured cars','Wheeled reconnaissance'],
  ['Tank destroyers','Long-range anti-tank guns'], ['Assault guns','Heavy guns · demolish walls'],
  ['Half-tracks','Mobile machine guns'], ['Officers','Direct advances and rallies'],
  ['Mortars','Indirect fire over buildings'], ['Field medics','Treat two wounded soldiers']
];
const groups = [
  ['Infantry',3,0,12], ['Gunners',1,6], ['Cavalry',2,5], ['Anti-tank',4,9],
  ['Recon',7,13,16], ['Armour',8,10,11,14,15], ['Support',17,18,19]
];
const defaults = [6,3,2,12,2,1,3,1,1,1,1,1,5,1,1,1,1,1,2,2];
const kindsPerArmy=types.length, armyLimit=500, fieldX=1830, fieldY=858;
const metalKinds=new Set([7,8,10,11,13,14,15,16]);
const bigKinds=new Set([2,5,...metalKinds]);
const cannonKinds=new Set([8,10,11,14,15]);
const largeUnit=k=>bigKinds.has(k);
const mechanical=k=>metalKinds.has(k);
const roster = [...defaults,...defaults];
const formations = ['Ranks','Line','Wedge','Column'];
const shapes = [0,0];
const sides = ['Blue','Red'];
// Shared float offsets in src/battle.blood. Roster and unit records are
// followed by fieldworks, terrain, mortar flights and per-unit AI state.
const countsAt=60, header=100, stride=24, worksAt=24100, minesAt=24136;
const shellsAt=63538, behaviorAt=67538, structuresAt=108858, structureStride=10;
const postsAt=74538, impulseAt=78538, membersAt=82538;
const squadsAt=84538, squadStride=24, smokeAt=108538, smokeStride=10, smokeSlots=32;
const impactsAt=structuresAt+400*structureStride, maneuversAt=impactsAt+4000;
const quartersAt=maneuversAt+4000, lengthInFloats=quartersAt+4000;
const orders=['No command','Advance','Flank','Rally'];
const slot = j => header+j*stride;
const rate = 30;
const maps = $('#maps'), fieldWeather = $('#weather');
const isWinter=()=>$('#game').classList.contains('winter');
const isCity=()=>$('#game').classList.contains('city');
const timeSettings=$('#time-settings');
const dialogs = [maps,guide,$('#squad-board'),timeSettings];
const armyPanels = all('.army');
const health = all('.side');
const custom = [new Map(),new Map()];
const flags = [{},{}];
let api, ptr, state, phase='setup', speed=1, elapsed=0, lastTime=0;
let cx, cy, portrait, displayTime=0, sounds=false, audio;
let endTime=0;
const dust = [], actors = [];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function loadBattle() {
  const bytes = Uint8Array.from(atob(globalThis.battleWasm), c=>c.charCodeAt(0));
  api = new WebAssembly.Instance(new WebAssembly.Module(bytes),{}).exports;
  api.__wasm_call_ctors?.();
  ptr = api.blood_alloc(lengthInFloats*4,16)>>>0;
  state = new Float32Array(api.memory.buffer,ptr,lengthInFloats);
}

function simulate(command) {
  const result = api.battle(ptr,lengthInFloats,command);
  if (result < 0) throw new Error('Invalid army configuration');
  return result;
}

// Blood places a fresh roster before any manual position overrides.
function deploy() {
  clearSelection();
  state.set(roster,countsAt);
  state[24] = 1 + Math.floor(Math.random()*65535);
  state.set(shapes,30);
  state[33]=Number($('#game').classList.contains('desert'));
  state[34]=Number($('#wind').getAttribute('aria-pressed')==='true');
  // Keep the starting relief stable while editing the roster.
  state[50]=137;
  state[55]=Number(isCity());
  syncWorks();
  Scenery.prepare(state,isWinter());
  simulate(0);
  resetAftermath();
  Ordnance.reset();
  actors.length = dust.length = 0;
  elapsed = 0;
  const numbers=Array(roster.length).fill(0);
  for (let j=0;j<state[25];j++) {
    const i=slot(j), side=state[i+4], kind=state[i+5];
    const key=kind+'-'+numbers[side*kindsPerArmy+kind]++;
    actors.push({j,i,brain:behaviorAt+6*j,post:postsAt+4*j,impulse:impulseAt+4*j,impact:impactsAt+4*j,side,kind,key,x:state[i],y:state[i+1],
      squad:0,throwAge:-1,
      dir:side?-1:1,view:0,moving:false,cowering:false,wound:0,status:0});
  }
  restorePositions();
  previewShelters();
  Front.reset();
  setPhase('setup');
  Camera.fit();
  // A pointer event can arrive after reset but before the first paint.
  projectActors(canvas.width,canvas.height,0);
}

function readShelter(a) {
  const id=state[a.post];
  a.shelter=id?structuresAt+(id-1)*structureStride:0;
  a.window=state[a.post+1];
}

function previewShelters() {
  simulate(2);
  if(state[54] && Ashwick.formUp()) simulate(2);
  for(const a of actors) readShelter(a);
  Squads.preview();
}

function setPhase(next) {
  const wasDeploying=phase==='setup';
  phase=next;
  lastView={};
  const locked=phase!=='setup';
  $('#map').disabled=locked;
  $('#clock').disabled=locked;
  if(locked) stopBuilding();
  if(locked) { closeEditor(); clearSelection(); }
  $('#game').classList.toggle('playing',phase!=='setup');
  $('#game').classList.toggle('paused',phase==='paused');
  $('#game').classList.toggle('finished',phase==='finished');
  const [label,art] = {
    setup:['Start Battle','advance'], running:['Pause','pause'],
    paused:['Resume','play'], finished:['Rematch','advance']
  }[phase];
  start.querySelector('span').textContent=label;
  start.title=label+' (Space)';
  start.setAttribute('aria-label',label);
  Art.icon(start.querySelector('canvas'),art);
  $('#outcome').hidden=phase!=='finished';
  if(wasDeploying || phase==='setup') Camera.resize();
  updateHUD();
}

function updateHUD() {
  if(phase==='setup') updatePanels(roster);
  health.forEach((group,t)=>{
    group.querySelector('span').textContent=state[27+t];
    group.querySelector('.order').textContent=orders[state[52+t]];
    const total=t?state[25]-state[32]:state[32];
    group.querySelector('.bar div').style.width=(state[27+t]*100/total)+'%';
  });
  updateSky();
}

function tone(hz,duration=.09,volume=.045,wave='triangle',delay=0) {
  if (!sounds || !audio) return;
  const osc=audio.createOscillator(), gain=audio.createGain(), time=audio.currentTime+delay;
  osc.type=wave; osc.frequency.value=hz;
  gain.gain.setValueAtTime(volume,time);
  gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(time); osc.stop(time+duration);
}

function toggleBattle() {
  if (phase==='running') { setPhase('paused'); tone(180); return; }
  if (phase==='finished') deploy();
  if (phase==='setup') {
    tone(220,.45,.045,'square'); tone(330,.42,.034,'square',.11);
  }
  lastTime=performance.now();
  setPhase('running');
}

function finish(result) {
  const win=result-1;
  endTime=displayTime;
  setPhase('finished');
  const icon=$('#outcome canvas');
  icon.hidden=win===2;
  if(!icon.hidden) Art.icon(icon,'badge',win);
  $('#outcome h2').textContent=win===2?'Draw':sides[win]+' Army wins!';
  const count=win===2?0:state[27+win];
  $('#outcome p').textContent=(win===2?'Both armies fell':count+' alive')+' · '+$('#day').textContent+' · '+$('#timer').textContent;
  const report=[];
  if(state[33]) report.push('Lost to sand   '+state[40]+' blue · '+state[41]+' red');
  if(state[58] || state[57]) report.push('Shell impacts '+state[58]+' · Mines triggered '+state[57]);
  if(state[1] || state[2]) report.push('Smoke screens '+state[1]+' · Window grenades '+state[2]);
  $('#losses').textContent=report.join('\n');
  [330,415,494,660].forEach((hz,i)=>tone(hz,.45,.06,'triangle',i*.11));
}

// A throw uses its own animation clock, so it never produces a rifle
// tracer or overwrites a projectile that was already in flight.
function squadPose(a,tick) {
  const q=a.squad, id=a.j+1;
  a.throwAge=-1;
  if(a.status!==0 || airborne(a,tick)) return;
  const frag=state[q+12], smoke=state[q+10];
  let target=0;
  if(frag && tick-frag<=10 && state[q+16]===id) {
    a.throwAge=tick-frag;
    target=structuresAt+(state[q+11]-1)*structureStride+1;
  } else if(smoke && tick-smoke<=10) {
    const m=smokeAt+(state[q+9]-1)*smokeStride;
    if(state[m+6]===id) {
      a.throwAge=tick-smoke;
      target=m+3;
    }
  }
  if(target) {
    a.cowering=false;
    a.dx=state[target]-a.x;
    a.dy=state[target+1]-a.y;
  } else if(!a.moving && tick-state[a.i+8]>6 && ((frag && tick-frag<26) ||
    (smoke && tick-smoke<19+4*state[membersAt+2*a.j+1]))) a.cowering=true;
}

function step() {
  const result=simulate(1), tick=state[26];
  Ordnance.step(tick);
  let hit=false, shot=false;
  for (const actor of actors) {
    const {i,kind}=actor, x=state[i], y=state[i+1];
    if(tick===1 && state[membersAt+2*actor.j])
      actor.squad=squadsAt+(state[membersAt+2*actor.j]-1)*squadStride;
    readShelter(actor);
    const dx=x-actor.x,dy=y-actor.y;
    actor.moving=Math.abs(dx)+Math.abs(dy)>.14;
    actor.x=x; actor.y=y;
    rememberInjury(actor,tick);
    // Reload below the lip of a trench, sandbag wall or broken masonry.
    const cover=state[i+14], lowCover=cover===1 || cover===2 || cover===5;
    actor.cowering=actor.status===0 && (tick<state[actor.brain+1] ||
      (lowCover && !largeUnit(kind) && !actor.moving && tick-state[i+8]>8 && state[i+6]>5) ||
      (kind===19 && tick-state[actor.brain+3]<15));
    if (tick===state[i+9] && state[i+16]!==5) {
      hit=true;
      for(let n=0;n<(state[i+2]===0?9:3);n++) {
        dust.push({x,y,dx:Math.random()*3-1.5,dy:-Math.random()*2,t:tick,
          color:state[i+18]>0?'#e3a96a':!mechanical(kind)?(n%2?'#821622':'#b7231d'):n?'#ffbe39':'#fffde0'});
      }
    }
    if (state[i+2]<=0) continue;
    if (state[i+8]===tick) {
      shot=true;
      actor.aim=state[i+7];
    }
    if(state[actor.impact]>0 && state[actor.impact]>=state[i+8] && tick-state[i+8]<11) {
      actor.dx=state[actor.impact+1]-x;
      actor.dy=state[actor.impact+2]-y;
    } else if(actor.moving && (actor.status || state[i+7]<0)) {
      actor.dx=dx*30;
      actor.dy=dy*30;
    } else if(state[i+7]>=0) {
      const foe=slot(state[i+7]);
      actor.dx=state[foe]-x;
      actor.dy=state[foe+1]-y;
    } else {
      actor.dx=(actor.side?-1:1)*(actor.status?-10:10);
      actor.dy=0;
    }
    if(state[55] && actor.squad) squadPose(actor,tick);
  }
  Front.step(tick);
  if (hit && tick%2===0) {
    tone(94,.1,.05); tone(710+(tick%7)*101,.065,.024,'square');
  }
  if (shot && tick%3===0) tone(985,.1,.018);
  let expired=0;
  while(expired<dust.length && tick-dust[expired].t>13) expired++;
  if(expired) dust.splice(0,expired);
  if (result) finish(result);
}

// Turn the camera around the ground plane in portrait mode. Both armies
// still fight the same battle, with more screen space for each model.
function project(x,y) {
  return portrait ? [x*.27+y*.963,(-x*.963+y*.27)*.66] : [x,y*.5];
}

// Intercepted rounds stop on the actual facade, including when the
// target has moved since firing. Lift by the building's foundation.
function impactPoint(a) {
  const p=a.impact, house=structuresAt+(state[p+3]-1)*structureStride;
  const [x,y]=project(state[p+1],state[p+2]);
  const lift=state[33]?Terrain.height(state,state[house+1],state[house+2]):0;
  return {sx:cx+x,sy:cy+y-lift};
}

function rocket(a,tick) {
  const i=a.i, flight=state[i+11];
  if(!flight) return;
  const target=flight<0?impactPoint(a):actors[flight-1];
  const [sx,sy]=a.muzzle || Troops.muzzle(a);
  const dx=target.sx-sx,dy=target.sy-10-sy;
  const progress=(tick-state[i+8])/10;
  if(!progress) Ordnance.muzzle(ctx,sx,sy,true);
  for(let k=5;k>=0;k--) {
    const t=Math.max(0,progress-.028*k);
    const x=Math.round(sx+t*dx),y=Math.round(sy+t*dy-8*t*(1-t));
    ctx.fillStyle=k>1?'#d8d4c580':k?'#ffb353':'#383636';
    ctx.fillRect(x-1,y-1,k>1?3:2,2);
  }
}

function tracer(a,tick) {
  const age=tick-state[a.i+8];
  if(a.aim===undefined || age>2 || a.kind===9 || a.kind===18) return;
  const target=state[a.impact]===state[a.i+8]?impactPoint(a):actors[a.aim];
  if(!target || target.occluded) return;
  if(Math.max(a.sx,target.sx)<-32 || Math.min(a.sx,target.sx)>canvas.width+32 ||
     Math.max(a.sy,target.sy)<-32 || Math.min(a.sy,target.sy)>canvas.height+32) return;
  const miss=state[a.i+17]===state[a.i+8];
  const cannon=cannonKinds.has(a.kind);
  const [sx,sy]=a.muzzle || Troops.muzzle(a);
  const dx=target.sx-sx, dy=target.sy-sy-10+(miss?24:0);
  const from=age/3, to=from+.30;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  if(age===0) Ordnance.muzzle(ctx,sx,sy,cannon);
  ctx.beginPath();
  ctx.moveTo(sx+from*dx,sy+from*dy);
  ctx.lineTo(sx+to*dx,sy+to*dy);
  ctx.lineWidth=cannon?4:2;
  ctx.strokeStyle='#ff78132e';
  ctx.stroke();
  ctx.lineWidth=1;
  ctx.strokeStyle=cannon?'#ffeaba':'#ffc16ed6';
  ctx.stroke();
  ctx.fillStyle='#fff3ba';
  ctx.fillRect(Math.round(sx+to*dx),Math.round(sy+to*dy),2,1);
  ctx.restore();
}

// A retinue of a thousand units shares two contact-shadow sprites.
function shadowStamp(half) {
  const image=document.createElement('canvas');
  image.width=half*2+2;
  image.height=9;
  const g=image.getContext('2d');
  g.fillStyle='#1c251669';
  for(let row=-4;row<=4;row++) {
    const r=Math.round(half*Math.sqrt(1-row*row/21));
    g.fillRect(half-r+1,row+4,2*r,1);
  }
  g.fillStyle='#2c221c55';
  g.fillRect(4,3,half*2-8,3);
  return image;
}
const smallShadow=shadowStamp(10),largeShadow=shadowStamp(14);

// Sort by integer screen row, preserving roster order within each row.
// Keep distant endpoints projected for projectiles crossing the viewport.
const margin=190;
const visibleActors=[],sorted=[];
let rows=new Uint16Array(0);
function projectActors(width,height,fxTick) {
  const rowCount=height+2*margin+1;
  if(rows.length<rowCount) rows=new Uint16Array(rowCount);
  else rows.fill(0,0,rowCount);
  let count=0;
  for(const a of actors) {
    const [dx,dy]=project(a.dx??(a.side?-10:10),a.dy??0);
    if(Math.abs(dx)>1) a.dir=Math.sign(dx);
    a.view=Math.abs(dy)>Math.abs(dx)*.61?Math.sign(dy):0;
    // Garrisoned troops are drawn by Scenery. Keep their projected window
    // for picking, incoming fire and tracking, as well as their ground position.
    a.muzzle=Scenery.windowAt(a);
    if(a.muzzle) {
      a.sx=a.muzzle[0]-8*a.dir;
      a.sy=a.muzzle[1]+8;
      continue;
    }
    const [x,y]=blastPosition(a,fxTick);
    a.sx=Math.round(x);
    a.sy=Math.round(y);
    if(state[a.i+2]<=0 || airborne(a,fxTick) || a.sx< -margin || a.sx>width+margin ||
       a.sy< -margin || a.sy>height+margin) continue;
    rows[a.sy+margin]++;
    visibleActors[count++]=a;
  }
  visibleActors.length=count;
  for(let i=1;i<rowCount;i++) rows[i]+=rows[i-1];
  for(let i=count-1;i>=0;i--) {
    const a=visibleActors[i];
    sorted[--rows[a.sy+margin]]=a;
  }
  sorted.length=count;
  return sorted;
}

// Only show the rest of a squad while following one of its soldiers.
function markSquad(tracked) {
  const q=tracked.squad;
  if(!q) return;
  for(let n=0;n<5 && state[q+n];n++) {
    const a=actors[state[q+n]-1];
    if(a.occluded || a===tracked || state[a.i+2]<=0) continue;
    const x=a.sx, y=a.sy-(a.muzzle?20:a.status===2?16:a.kind===12?34:27);
    const lead=state[q+5]===a.j+1;
    for(let k=0;k<=(lead?1:0);k++) {
      ctx.fillStyle='#15181d';
      ctx.fillRect(x-4,y-k*4,9,4);
      ctx.fillStyle=a.side?'#ff9a75':'#94d9ff';
      ctx.fillRect(x-3,y+1-k*4,7,1);
      ctx.fillRect(x-1,y+2-k*4,3,1);
    }
  }
}

function draw() {
  const tick=state[26];
  // Settle the last volley while leaving the simulation and all casualties frozen.
  const fxTick=tick+(phase==='finished'?Math.floor((displayTime-endTime)*rate):0);
  const snow=isWinter();
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(state[55]) Streets.draw(ctx,cx,cy,portrait);
  if(snow) Front.snow(ctx,cx,cy,portrait);
  if(state[33]) Terrain.draw(ctx,state,cx,cy,portrait);
  Front.tracks(ctx,snow,portrait);
  const {width,height}=canvas;
  const live=projectActors(width,height,fxTick);
  Ordnance.ground(ctx,fxTick);
  if(state[55]) SquadFX.ground(ctx,fxTick);
  Cover.draw(ctx,state,screenAt,ghost?.type===3?null:ghost);
  drawAftermath(fxTick);
  if(state[33] || snow || state[55]) Scenery.draw(ctx,state,snow,portrait,fxTick,live);
  if(ghost?.type===3) drawMinePreview(ghost);
  if(state[36]) {
    // Leave the uniforms a little brighter than the ground in moonlight.
    ctx.fillStyle='rgba(3,10,35,'+state[36]*.59+')';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    if(state[55]) Scenery.lights(ctx);
  }
  const clock=reduceMotion?0:displayTime;
  Lighting.prepare(live,clock,state[36],state,portrait);
  Lighting.ground(ctx);
  for (const a of live) {
    const {sx:x,sy:y}=a;
    if(a.occluded || x< -16 || y< -5 || x>width+16 || y>height+5) continue;
    const shadow=largeUnit(a.kind)?largeShadow:smallShadow;
    ctx.drawImage(shadow,x-shadow.width/2+1,y-4);
  }
  if(phase==='setup') {
    drawSelection();
    for (let t=0;t<2;t++) {
      const {x,y}=flags[t];
      Art.banner(ctx,x,y,t,clock+t*.1);
    }
  }
  const tracked=Camera.target?.occluded?null:Camera.target;
  for (const a of live) {
    const {i,side,kind,dir,view}=a;
    const {sx:x,sy:y}=a;
    if(a.occluded || x< -40 || y< -16 || x>width+40 || y>height+52) continue;
    const swing=fxTick-state[i+8], struck=fxTick-state[i+9];
    const crawling=a.status===2, attacking=swing<7 && a.status===0;
    const gait=a.moving && phase!=='finished'?1+Math.floor((tick+i)/(crawling?6:a.status===1?2:4))%4:0;
    const bob=!gait && !crawling && Math.sin(clock*2+i*.37)>.56 ? 1:0;
    const sprite=Troops.pose(side,kind,gait,attacking,view,a.wound,crawling,a.cowering,a.throwAge);
    // Fade a foreground model only where it would hide the tracked soldier.
    if(tracked && a!==tracked && y>=tracked.sy && y-tracked.sy<20 && Math.abs(x-tracked.sx)<16) ctx.globalAlpha=.36;
    else if (struck<3) ctx.globalAlpha=.62;
    const model=Lighting.lit(sprite,a);
    if(dir===1) Troops.draw(ctx,model,x,y-bob);
    else {
      ctx.setTransform(-1,0,0,1,x,y-bob);
      Troops.draw(ctx,model);
      ctx.resetTransform();
    }
    if(tracked || struck<3) ctx.globalAlpha=1;
    const aid=fxTick-state[a.brain+4];
    if(aid>=0 && aid<22 && phase!=='setup') {
      const y0=y-28-Math.floor(aid*.55);
      ctx.globalAlpha=Math.min(1,(22-aid)/8);
      ctx.fillStyle='#bffcd8';
      ctx.fillRect(x-1,y0-4,3,9);
      ctx.fillRect(x-4,y0-1,9,3);
      ctx.globalAlpha=1;
    }
    if(!tracked && (phase==='setup' || phase==='paused')) {
      const h=y-(crawling?15:[0,1,3,4,7].includes(kind)?26:34);
      drawCondition(a,h-1);
    }
  }
  Lighting.glow(ctx);
  drawAirborne(fxTick);
  if(state[55]) SquadFX.draw(ctx,fxTick);
  if(tracked) {
    const a=tracked, x=a.sx;
    markSquad(a);
    const h=a.sy-(a.status===2?15:largeUnit(a.kind) || a.kind===12?34:27);
    drawCondition(a,h-1);
    ctx.fillStyle='#21171c'; ctx.fillRect(x-7,h,14,3);
    ctx.fillStyle=a.side?'#ff674d':'#56caff';
    ctx.fillRect(x-6,h+1,Math.ceil(12*state[a.i+2]/state[a.i+3]),1);
  }
  // Keep the selected troop visible even when another sprite covers its feet.
  if(phase==='setup' && Squads.placing) Squads.drawPlacement();
  else if(phase==='setup' && selection.length===1 && !selection[0].occluded) {
    const a=selection[0], top=a.sy-([0,1,3,4,7].includes(a.kind)?32:40);
    for(let row=4;row>=0;row--) {
      ctx.fillStyle='#2b1c12';
      ctx.fillRect(a.sx-5+row,top+row+1,11-2*row,1);
      ctx.fillStyle='#ffde76';
      ctx.fillRect(a.sx-4+row,top+row+1,9-2*row,1);
    }
  }
  for(const a of actors) {
    if(!a.occluded && a.kind===9 && fxTick-state[a.i+8]<10) rocket(a,fxTick);
    if(!a.occluded && fxTick-state[a.i+8]<=2) tracer(a,fxTick);
    const age=fxTick-state[a.impact];
    if(state[a.impact]>0 && age>=0 && age<16) Ordnance.wallStrike(ctx,a,age);
  }
  Ordnance.draw(ctx,fxTick);
  for(const p of dust) {
    const dt=fxTick-p.t;
    if(dt>13) continue;
    const [x,y]=screenAt(p.x,p.y);
    if(state[54] && Scenery.hiddenAt(p.x,p.y,x,y-9)) continue;
    ctx.fillStyle=p.color;
    ctx.fillRect(Math.round(x+dt*p.dx),Math.round(y-11+dt*p.dy+.12*dt*dt),dt<7?2:1,2);
  }
  // Small drifting pollen motes over the meadow.
  if (!reduceMotion && $('#game').classList.contains('meadow')) for (let n=0;n<26;n++) {
    const a=clock*.53+n*2.3;
    ctx.fillStyle='rgba(255,252,186,'+(0.4+0.37*Math.sin(a*2))+')';
    ctx.fillRect(Math.floor((n*191+clock*4)%canvas.width),
      Math.floor(cy+(n*73%257)-128+Math.sin(a)*6),n%2+1,1);
  }
}

function drawWeather() {
  if(fieldWeather.hidden) return;
  if(isWinter()) Weather.snow(fieldWeather,displayTime,reduceMotion,state[36],cx-canvas.width/2,cy-canvas.height/2);
  else Weather.draw(fieldWeather,displayTime,reduceMotion,
    phase==='setup' ? .65 : state[35],state[36],state[51],cx-canvas.width/2,cy-canvas.height/2);
}

// The armies move at 30 Hz. Between ticks only animate the weather layer,
// unless the player moved the camera or changed the selection or phase.
let lastView={};
function frame(now) {
  const dt=Math.min(.125,Math.max(0,(now-lastTime)/1000));
  lastTime=now;
  const blocked=dialogs.some(dialog=>dialog.open);
  if (!blocked && phase!=='paused') displayTime+=dt*(phase==='running'?speed:1);
  if (phase==='running' && !blocked) {
    const tick=state[26], before=state[27]+state[28];
    elapsed+=dt*speed*rate;
    while (elapsed>=1 && phase==='running') { step(); elapsed--; }
    // At 4x several ticks can land in the same frame. Only publish the last.
    if(phase==='running') {
      if(before!==state[27]+state[28] || Math.floor(tick/rate)!==Math.floor(state[26]/rate)) updateHUD();
      else if(Math.floor(tick/3)!==Math.floor(state[26]/3)) updateSky();
    }
  }
  Camera.update(dt);
  const {width,height}=canvas, target=Camera.target;
  const tick=phase==='finished'?Math.floor((displayTime-endTime)*rate):state[26];
  const changed=lastView.cx!==cx || lastView.cy!==cy || lastView.width!==width ||
    lastView.height!==height || lastView.target!==target || lastView.phase!==phase ||
    lastView.tick!==tick || lastView.portrait!==portrait || lastView.blocked!==blocked;
  if(changed || (phase==='setup' && !blocked)) {
    draw();
    lastView={cx,cy,width,height,target,phase,tick,portrait,blocked};
  }
  if(changed || (!blocked && phase!=='paused' && !reduceMotion)) drawWeather();
  requestAnimationFrame(frame);
}

function setupClock() {
  const hours=all('[data-hour]'), lengths=all('[data-seconds]');
  function refresh() {
    for(const btn of hours) btn.setAttribute('aria-pressed',+btn.dataset.hour===state[22]+6);
    for(const btn of lengths) btn.setAttribute('aria-pressed',+btn.dataset.seconds===state[23]);
    const half=state[23]/2;
    $('#duration').textContent=half+'s of daylight · '+half+'s of night';
  }
  $('#clock').onclick=()=>{
    refresh();
    timeSettings.showModal();
  };
  for(const btn of [...hours,...lengths]) btn.onclick=()=>{
    if(btn.hasAttribute('data-hour')) state[22]=+btn.dataset.hour-6;
    else state[23]=+btn.dataset.seconds;
    // Refresh the sky without re-rolling combat, moving the camera or
    // rebuilding the squads the player has just arranged.
    simulate(2);
    updateSky();
    lastView={};
    refresh();
  };
  state[23]=72;
}

function setupControls() {
  canvas.addEventListener('contextrestored',()=>{
    ctx.imageSmoothingEnabled=false;
    lastView={};
  });
  all('[data-art]').forEach(el=>Art.icon(el,el.dataset.art,+!!el.closest('.red')));
  setupDeployment();
  setupClock();
  Squads.setup();
  prepareWorks();
  Camera.setup();
  start.onclick=toggleBattle;
  $('#review').onclick=()=>{ $('#outcome').hidden=true; Camera.fit(); };
  $('#map').onclick=()=>maps.showModal();
  const wind=$('#wind');
  function updateWeather() {
    wind.hidden=!$('#game').classList.contains('desert');
    fieldWeather.hidden=!isWinter() && (wind.hidden || wind.getAttribute('aria-pressed')==='false');
  }

  wind.onclick=()=>{
    wind.setAttribute('aria-pressed', String(wind.getAttribute('aria-pressed')!=='true'));
    updateWeather();
    state[34]=Number(!fieldWeather.hidden);
    if(phase==='setup') deploy();
  };
  updateWeather();
  all('[data-map]').forEach(btn=>btn.onclick=()=>{
    $('#game').className=btn.dataset.map;
    selectWorks(btn.dataset.map);
    $('#map span').textContent=btn.textContent;
    all('[data-map]').forEach(other=>other.setAttribute('aria-pressed',btn===other));
    maps.close();
    deploy();
    updateWeather();
  });
  $('#reset').onclick=()=>{
    stopBuilding();
    closeEditor();
    if (phase==='setup') {
      roster.splice(0,roster.length,...defaults,...defaults);
      shapes.fill(0);
      state[22]=0;
      state[23]=72;
      resetWorks();
      custom.forEach(m=>m.clear());
      Squads.reset();
    }
    deploy();
    tone(310);
  };
  all('[data-speed]').forEach(btn=>btn.onclick=()=>{
    speed=Number(btn.dataset.speed);
    all('[data-speed]').forEach(b=>b.setAttribute('aria-pressed',b===btn));
    tone(310+speed*90);
  });
  const sound=$('#audio');
  Art.icon(sound.firstChild,'mute');
  sound.onclick=()=>{
    sounds=!sounds;
    if (sounds) {
      audio??=new AudioContext();
      audio.resume();
      tone(520);
    }
    sound.setAttribute('aria-pressed',sounds);
    Art.icon(sound.firstChild,sounds?'sound':'mute');
  };
  const fullscreen=$('#fullscreen');
  fullscreen.hidden=!document.fullscreenEnabled;
  Art.icon(fullscreen.firstChild,'expand');
  fullscreen.onclick=async()=>{
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  document.addEventListener('fullscreenchange',()=>{
    const active=!!document.fullscreenElement;
    fullscreen.setAttribute('aria-label',active?'Exit fullscreen':'Enter fullscreen');
    Art.icon(fullscreen.firstChild,active?'shrink':'expand');
  });
  $('#help').onclick=()=>guide.showModal();
  dialogs.forEach(dialog=>dialog.onclick=e=>{
    const r=dialog.getBoundingClientRect();
    if(e.target===dialog && (e.clientX<r.left || e.clientX>r.right ||
       e.clientY<r.top || e.clientY>r.bottom)) dialog.close();
  });
  document.addEventListener('keydown',e=>{
    if(e.repeat || e.altKey || e.ctrlKey || e.metaKey || dialogs.some(dialog=>dialog.open) || e.defaultPrevented || e.target.matches('input')) return;
    const key=e.key.toLowerCase();
    const action={' ':start,r:$('#reset'),m:sound,f:fullscreen,'?':$('#help')}[key] ||
      (['1','2','4'].includes(key) && $('[data-speed="'+key+'"]'));
    if(action && !action.hidden) { e.preventDefault(); action.click(); }
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && phase==='running') setPhase('paused');
  });
  window.addEventListener('resize',Camera.resize);
  document.fonts.ready.then(Camera.resize);
}

function runGame() {
  try {
    loadBattle();
    setupControls();
    deploy();
    requestAnimationFrame(frame);
  } catch(error) {
    $('#error').textContent='Unable to start the battle. '+error.message;
    $('#error').hidden=false;
    throw error;
  }
}
