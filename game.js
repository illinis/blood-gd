'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const canvas = $('#field'), ctx = canvas.getContext('2d');
const guide = $('#guide'), start = $('#start');
const types = [
  ['Guards','Shielded · anti-cavalry'], ['Bowmen','Long-range arrows'], ['Lancers','Charge enemy archers'],
  ['Riflemen','Bolt-action rifles'], ['Crossbows','Armour-piercing bolts'], ['Dragoons','Mounted riflemen'],
  ['Storm mages','Lightning vs. machines'], ['Dire wolves','Fast melee attacks'], ['Tanks','Armoured machine guns'],
  ['Fire mages','Flames vs. beasts'], ['Rune golems','Heavy melee strikes'], ['Walkers','Mobile twin guns']
];
const groups = [
  ['Infantry',3,0], ['Archers',1,4], ['Cavalry',2,5],
  ['Mages',6,9], ['Beasts',7,10], ['Machines',8,11]
];
const defaults = [3,3,3,6,1,1,1,2,2,1,0,1];
const roster = [...defaults,...defaults];
const formations = ['Ranks','Line','Wedge','Column'];
const shapes = [0,0];
const sides = ['Blue','Red'];
const header = 64, stride = 24, lengthInFloats = 43058;
const slot = j => header+j*stride;
const rate = 30;
const maps = $('#maps'), fieldWeather = $('#weather');
const dialogs = [maps,guide];
const armyPanels = all('.army');
const health = all('.side');
const custom = [new Map(),new Map()];
const flags = [{},{}];
let api, ptr, state, phase='setup', speed=1, elapsed=0, lastTime=0;
let cx, cy, portrait, displayTime=0, sounds=false, audio;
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
  state.set(roster);
  state[24] = 1 + Math.floor(Math.random()*65535);
  state.set(shapes,30);
  state[33]=Number($('#game').classList.contains('desert'));
  state[34]=Number($('#wind').getAttribute('aria-pressed')==='true');
  // Keep the starting relief stable while editing the roster.
  state[50]=137;
  syncWorks();
  fragments.length=traces.length=0;
  simulate(0);
  actors.length = dust.length = 0;
  elapsed = 0;
  const numbers=Array(roster.length).fill(0);
  for (let j=0;j<state[25];j++) {
    const i=slot(j), side=state[i+4], kind=state[i+5];
    const key=kind+'-'+numbers[side*12+kind]++;
    actors.push({i,side,kind,key,x:state[i],y:state[i+1],dir:side?-1:1,view:0,moving:false,wound:0,status:0});
  }
  restorePositions();
  setPhase('setup');
}

function setPhase(next) {
  phase=next;
  const locked=phase!=='setup';
  $('#map').disabled=locked;
  if(locked) stopBuilding();
  if(locked) { closeEditor(); clearSelection(); }
  $('#game').classList.toggle('playing',phase!=='setup');
  const [label,art] = {
    setup:['Start Battle','swords'], running:['Pause','pause'],
    paused:['Resume','play'], finished:['Rematch','swords']
  }[phase];
  start.querySelector('span').textContent=label;
  start.title=label+' (Space)';
  Art.icon(start.querySelector('canvas'),art);
  $('#outcome').hidden=phase!=='finished';
  updateHUD();
}

function updateHUD() {
  const alive=Array(24).fill(0);
  for (const actor of actors) if (state[actor.i+2]>0 && actor.status!==3) alive[actor.side*12+actor.kind]++;
  updatePanels(alive);
  health.forEach((group,t)=>{
    group.querySelector('span').textContent=state[27+t];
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
  setPhase('finished');
  const icon=$('#outcome canvas');
  Art.icon(icon,'shield',win);
  icon.hidden=win===2;
  $('#outcome h2').textContent=win===2?'Draw':sides[win]+' Army wins!';
  const count=win===2?0:state[27+win];
  $('#outcome p').textContent=(win===2?'Both armies withdrew or fell':count+' left standing')+' · '+$('#day').textContent+' · '+$('#timer').textContent;
  $('#losses').textContent=(state[33]?'Lost to sand   '+state[40]+' blue · '+state[41]+' red\n':'')+
    'Escaped   '+state[42]+' blue · '+state[43]+' red';
  [330,415,494,660].forEach((hz,i)=>tone(hz,.45,.06,'triangle',i*.11));
}

function step() {
  const before=state[27]+state[28];
  const result=simulate(1), tick=state[26];
  let hit=false, shot=false;
  for (const actor of actors) {
    const {i,kind}=actor, x=state[i], y=state[i+1];
    actor.moving=Math.abs(actor.x-x)+Math.abs(actor.y-y)>.4;
    actor.x=x; actor.y=y;
    rememberInjury(actor,tick);
    if (tick===state[i+9] && state[i+16]!==5) {
      hit=true;
      for(let n=0;n<(state[i+2]===0?9:3);n++) {
        dust.push({x,y,dx:Math.random()*3-1.5,dy:-Math.random()*2,t:tick,
          color:state[i+18]>0?'#e3a96a':![8,10,11].includes(kind)?(n%2?'#821622':'#b7231d'):n?'#ffbe39':'#fffde0'});
      }
    }
    if (state[i+2]<=0 || actor.status===3) continue;
    if (state[i+8]===tick && [1,3,4,5,6,8,9,11].includes(kind)) {
      shot=true;
      actor.aim=state[i+7];
    }
    if(state[i+7]>=0) {
      const foe=slot(state[i+7]);
      actor.dx=state[foe]-x;
      actor.dy=state[foe+1]-y;
    } else {
      actor.dx=(actor.side?-1:1)*(actor.status?-10:10);
      actor.dy=0;
    }
  }
  if (hit && tick%2===0) {
    tone(94,.1,.05); tone(710+(tick%7)*101,.065,.024,'square');
  }
  if (shot && tick%3===0) tone(985,.1,.018);
  while(dust.length && tick-dust[0].t>13) dust.shift();
  if (result) finish(result);
  else if (before!==state[27]+state[28] || tick%rate===0) updateHUD();
  else if(tick%3===0) updateSky();
}

function resize() {
  const top=Math.max($('.map-tools').getBoundingClientRect().bottom,$('#conditions').getBoundingClientRect().bottom);
  const bottom=$('#dock').getBoundingClientRect().top;
  if (!$('#editor').hidden) positionEditor();
  const available=bottom-top;
  portrait=available>innerWidth*.91;
  const scale=portrait ? Math.min(innerWidth/464,available/494)
    : Math.max(.25, Math.min(innerWidth/720, available/228));
  // Keep integer sprite coordinates and a common pixel grid at any DPI.
  canvas.width=Math.round(innerWidth/scale);
  canvas.height=Math.round(innerHeight/scale);
  fieldWeather.width=canvas.width;
  fieldWeather.height=canvas.height;
  ctx.imageSmoothingEnabled=false;
  cx=Math.round(canvas.width*.5);
  cy=Math.round((top+available*.51)/scale);
  anchorFlags();
}

// Turn the camera around the ground plane in portrait mode. Both armies
// still fight the same battle, with more screen space for each model.
function project(x,y) {
  return portrait ? [x*.27+y*.963,(-x*.963+y*.27)*.66] : [x,y*.5];
}

function arrow(actor,tick) {
  const {i,sx,sy,kind}=actor;
  if (!state[i+11]) return;
  const target=actors[state[i+11]-1];
  const dx=target.sx-sx, dy=target.sy-sy;
  const p=(tick-state[i+8])/10;
  const arc=kind===4?24:100;
  const angle=Math.atan2(dy-arc*(1-2*p),dx);
  const ax=sx+dx*p, ay=sy-10+dy*p-arc*p*(1-p);
  if(kind===9) {
    for(let n=5;n>=0;n--) {
      const d=n<2?4:2;
      ctx.fillStyle=n===0?'#fff6ae':n<3?'#fd9524':'#cc3821';
      ctx.fillRect(Math.round(ax-Math.cos(angle)*n*2),Math.round(ay-Math.sin(angle)*n*2),d,d);
    }
    return;
  }
  for(let n=-6;n<=1;n++){
    ctx.fillStyle=n===1?'#fff5cc':n===0?'#413744':n<=-5?'#ffce75':'#4a271d';
    ctx.fillRect(Math.round(ax+Math.cos(angle)*n),Math.round(ay+Math.sin(angle)*n),2,2);
  }
}

function tracer(a,tick) {
  if(a.aim===undefined || state[a.i+11]) return;
  const age=tick-state[a.i+8], magic=a.kind===6;
  if(age>(magic?5:2) || ![3,5,6,8,11].includes(a.kind)) return;
  const target=actors[a.aim];
  const miss=state[a.i+17]===state[a.i+8];
  const dx=target.sx-a.sx, dy=target.sy-a.sy+(miss?24:0);
  const n=Math.ceil(Math.hypot(dx,dy));
  for (let i=0;i<n;i++) {
    const p=i/n;
    if(!magic && Math.abs(p-(age+.5)/3)>.16) continue;
    const noise=magic?Math.sin(i*.48+tick)*Math.sin(p*3.14)*4:0;
    const x=Math.round(a.sx+dx*p+noise),y=Math.round(a.sy+dy*p-11+noise);
    if(magic) {
      ctx.fillStyle='#1ab7ff73'; ctx.fillRect(x-1,y-1,3,3);
    }
    ctx.fillStyle=magic?'#d7ffff':'#fff098'; ctx.fillRect(x,y,2,1);
  }
}

function draw() {
  const tick=state[26];
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(state[33]) Terrain.draw(ctx,state,cx,cy,portrait);
  Cover.draw(ctx,state,screenAt,ghost);
  if(state[36]) {
    // Leave the uniforms a little brighter than the ground in moonlight.
    ctx.fillStyle='rgba(3,10,35,'+state[36]*.37+')';
    ctx.fillRect(0,0,canvas.width,canvas.height);
  }
  for (const a of actors) {
    const [x,y]=screenAt(a.x,a.y);
    a.sx=Math.round(x);
    a.sy=Math.round(y);
    const [dx,dy]=project(a.dx??(a.side?-10:10),a.dy??0);
    if (Math.abs(dx)>1) a.dir=Math.sign(dx);
    a.view=Math.abs(dy)>Math.abs(dx)*.61?Math.sign(dy):0;
  }
  drawAftermath(tick);
  const live=actors.filter(a=>state[a.i+2]>0 && a.status!==3).sort((a,b)=>a.sy-b.sy);
  for (const a of live) {
    const {sx:x,sy:y}=a;
    const half=[2,5,8,10,11].includes(a.kind)?14:10;
    ctx.fillStyle='#1c251669';
    for (let row=-4;row<=4;row++) {
      const r=Math.round(half*Math.sqrt(1-row*row/21));
      ctx.fillRect(x-r+1,y+row,2*r,1);
    }
    ctx.fillStyle='#2c221c55';
    ctx.fillRect(x-half+4,y-1,half*2-8,3);
  }
  if(phase==='setup') drawSelection();
  const clock=reduceMotion?0:displayTime;
  for (let t=0;t<2;t++) {
    const {x,y}=flags[t];
    Art.banner(ctx,x,y,t,clock+t*.1);
  }
  for (const a of live) {
    const {i,side,kind,dir,view}=a;
    const {sx:x,sy:y}=a;
    const swing=tick-state[i+8], struck=tick-state[i+9];
    const crawling=a.status===2, attacking=swing<7 && a.status===0;
    const gait=a.moving?1+Math.floor((tick+i)/(crawling?6:4))%4:0;
    const bob=!gait && !crawling && Math.sin(clock*2+i*.37)>.56 ? 1:0;
    const sprite=Troops.pose(side,kind,gait,attacking,view,a.wound,crawling);
    const jump=attacking && [0,2,7,10].includes(kind) ? Math.round(Math.sin(swing*.5)*3):0;
    ctx.setTransform(dir,0,0,1,x+jump*dir,y-bob);
    if (struck<3) ctx.globalAlpha=.62;
    ctx.drawImage(sprite,-Troops.origin,-Troops.ground);
    ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha=1;
    const h=y-(crawling?15:[0,1,3,4,7].includes(kind)?26:34);
    drawCondition(a,h-1);
    if (struck<22 || crawling) {
      ctx.fillStyle='#21171c'; ctx.fillRect(x-7,h,14,3);
      ctx.fillStyle=side?'#ff674d':'#56caff';
      ctx.fillRect(x-6,h+1,Math.ceil(12*state[i+2]/state[i+3]),1);
    }
  }
  // Keep the selected troop visible even when another sprite covers its feet.
  if(phase==='setup' && selection.length===1) {
    const a=selection[0], top=a.sy-([0,1,3,4,7].includes(a.kind)?32:40);
    for(let row=4;row>=0;row--) {
      ctx.fillStyle='#2b1c12';
      ctx.fillRect(a.sx-5+row,top+row+1,11-2*row,1);
      ctx.fillStyle='#ffde76';
      ctx.fillRect(a.sx-4+row,top+row+1,9-2*row,1);
    }
  }
  for(const a of actors) { arrow(a,tick); tracer(a,tick); }
  for(const p of dust) {
    const dt=tick-p.t;
    const [x,y]=screenAt(p.x,p.y);
    ctx.fillStyle=p.color;
    ctx.fillRect(Math.round(x+dt*p.dx),Math.round(y-11+dt*p.dy+.12*dt*dt),dt<7?2:1,2);
  }
  if (!fieldWeather.hidden) Weather.draw(fieldWeather,displayTime,reduceMotion,
    phase==='setup' ? .55 : state[35],state[36]);
  // Small drifting pollen motes over the meadow.
  if (!reduceMotion && $('#game').classList.contains('meadow')) for (let n=0;n<26;n++) {
    const a=clock*.53+n*2.3;
    ctx.fillStyle='rgba(255,252,186,'+(0.4+0.37*Math.sin(a*2))+')';
    ctx.fillRect(Math.floor((n*191+clock*4)%canvas.width),
      Math.floor(cy+(n*73%257)-128+Math.sin(a)*6),n%2+1,1);
  }
}

function frame(now) {
  const dt=Math.min(.125,Math.max(0,(now-lastTime)/1000));
  lastTime=now;
  const blocked=dialogs.some(dialog=>dialog.open);
  if (!blocked && phase!=='paused') displayTime+=dt*(phase==='running'?speed:1);
  if (phase==='running' && !blocked) {
    elapsed+=dt*speed*rate;
    while (elapsed>=1 && phase==='running') { step(); elapsed--; }
  }
  draw();
  requestAnimationFrame(frame);
}

function setupControls() {
  all('[data-art]').forEach(el=>Art.icon(el,el.dataset.art,+!!el.closest('.red')));
  setupDeployment();
  prepareWorks();
  start.onclick=toggleBattle;
  $('#map').onclick=()=>maps.showModal();
  const wind=$('#wind');
  function updateWeather() {
    wind.hidden=$('#game').classList.contains('meadow');
    fieldWeather.hidden=wind.hidden || wind.getAttribute('aria-pressed')==='false';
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
    $('#map span').textContent=btn.textContent;
    all('[data-map]').forEach(other=>other.setAttribute('aria-pressed',btn===other));
    maps.close();
    deploy();
    updateWeather();
    resize();
  });
  $('#reset').onclick=()=>{
    stopBuilding();
    closeEditor();
    if (phase==='setup') {
      roster.splice(0,24,...defaults,...defaults);
      shapes.fill(0);
      works.length=0;
      custom.forEach(m=>m.clear());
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
    if(e.repeat || e.altKey || e.ctrlKey || e.metaKey || dialogs.some(dialog=>dialog.open) || e.defaultPrevented) return;
    const key=e.key.toLowerCase();
    const action={' ':start,r:$('#reset'),m:sound,f:fullscreen,'?':$('#help')}[key] ||
      (['1','2','4'].includes(key) && $('[data-speed="'+key+'"]'));
    if(action && !action.hidden) { e.preventDefault(); action.click(); }
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && phase==='running') setPhase('paused');
  });
  window.addEventListener('resize',resize);
  document.fonts.ready.then(resize);
}

function runGame() {
  try {
    loadBattle();
    setupControls();
    deploy();
    resize();
    requestAnimationFrame(frame);
  } catch(error) {
    $('#error').textContent='Unable to start the battle. '+error.message;
    $('#error').hidden=false;
    throw error;
  }
}
