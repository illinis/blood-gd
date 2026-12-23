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
  if(state[33]) {
    for(let z=34;z>=-35;z--) {
      const [u,v]=groundAt(z);
      if(Terrain.height(state,u,v)>=z-.5) {
        x=u;
        y=v;
        break;
      }
    }
  }
  return {sx,sy,x,y};
}

function updateSky() {
  const clock=state[39]+.25;
  const minutes=Math.round(clock*1440);
  const stamp=[Math.floor(minutes/60)%24,minutes%60].map(v=>String(v).padStart(2,'0')).join(':');
  const night=state[36];
  const day=Math.floor(minutes/1440)+1;
  $('#timer').textContent=stamp;
  $('#day').textContent='Day '+day;
  $('#clock').classList.toggle('night',night>.45);
  $('#climate').textContent=state[35]?'Sandstorm':night>.45?'Nightfall':'Clear skies';
  $('#visibility').textContent='Sight '+Math.round(100*state[37]/235)+'%';
  $('#accuracy').textContent='Aim '+Math.round(100-52*state[35]-12*night)+'%';
  const twilight=(1-Math.abs(night*2-1))*.28;
  $('#light').style.background=`linear-gradient(#100c16a1,transparent 34%,#170b0e14 60%,#100b11b3),
    linear-gradient(140deg,rgba(193,53,18,${twilight}),transparent),
    rgba(3,10,35,${.08+.36*night})`;
  fieldWeather.style.transform=state[51]<0?'scaleX(-1)':'';
}

const works=[];
let building=0, ghost=null;
function syncWorks() {
  state.fill(0,3000,3036);
  works.forEach(({type,x,y},n)=>state.set([type,x,y],3000+n*3));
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
    $('#hint span').textContent=building===1?'Tap to dig a trench':'Tap to place sandbags';
  });
  document.addEventListener('pointerdown',e=>{
    if(menu.contains(e.target) || button.contains(e.target)) return;
    if(building && e.target===canvas) return;
    stopBuilding();
  },true);
}

function previewWork(p) {
  const side=Math.sign(p.x);
  const x=side*clamp(Math.abs(p.x),44,278), y=clamp(p.y,-109,109);
  const count=works.filter(w=>Math.sign(w.x)===side).length;
  const clear=works.every(w=>Math.abs(w.y-y)>64 || Math.abs(w.x-x-.36*(w.y-y))>30);
  const valid=count<6 && clear && Math.abs(p.x)>18 && Math.abs(p.x)<312 && Math.abs(p.y)<146;
  ghost={type:building,x,y,valid};
  $('#hint span').textContent=count>=6?'Side limit reached':!valid?'Choose open ground':
    building===1?'Tap to dig a trench':'Tap to place sandbags';
}

function placeWork(p) {
  previewWork(p);
  if(!ghost.valid) return;
  works.push(ghost);
  syncWorks();
  tone(134,.16);
  stopBuilding();
}

function protectedAt(a) {
  return works.some(w=>Math.abs(a.y-w.y)<=34 && Math.abs(a.x-w.x-.36*(a.y-w.y))<=16);
}

// Short-lived fragments, blood and tracks use the same simulation ticks as
// shots. They settle on the moving surface and disappear as the wind erases them.
const traces=[], fragments=[];
function rememberInjury(a,tick) {
  const {i,x,y,kind}=a;
  const wound=state[i+13], mode=state[i+16];
  const fresh=wound & ~a.wound;
  const organic=![8,10,11].includes(kind);
  if(fresh) for(const part of [1,2,4]) {
    if(fresh & part) fragments.push({sprite:Troops.part(a.side,kind,part),x,y,tick,
      dx:(Math.random()-.5)*42,dy:(Math.random()-.5)*33,part});
  }
  if(organic && (state[i+9]===tick || (mode===2 && tick%7===0))) {
    const dying=mode===4, count=dying?11:fresh?6:mode===2?2:3;
    const width=dying?26:11;
    for(let n=0;n<count;n++) traces.push({tick,x:x+(Math.random()-.5)*width,y:y+(Math.random()-.5)*width,
      size:n===0 && dying?9:1+Math.floor(Math.random()*3),color:n%2?'#681419':'#410e19'});
  }
  if(mode===5 && state[i+20]===tick) {
    for(let n=0;n<16;n++) dust.push({x,y,dx:Math.random()*6-3,dy:-Math.random()*2,t:tick,color:'#df9654'});
  }
  a.wound=wound;
  a.status=mode;
}

function drawAftermath(tick) {
  const life=state[35]?105:360;
  while(traces.length && tick-traces[0].tick>life) traces.shift();
  while(fragments.length && tick-fragments[0].tick>life) fragments.shift();
  for(const mark of traces) {
    const [x,y]=screenAt(mark.x,mark.y);
    ctx.globalAlpha=Math.min(1,(life-(tick-mark.tick))/35);
    ctx.fillStyle=mark.color;
    ctx.fillRect(Math.round(x-mark.size/2),Math.round(y),mark.size,Math.ceil(mark.size*.52));
  }
  ctx.globalAlpha=1;
  for(const a of actors) {
    const age=tick-state[a.i+20];
    if((a.status!==4 && a.status!==5) || age>52) continue;
    const buried=a.status===5;
    const falling=Math.min(1,age/10);
    ctx.save();
    ctx.translate(a.sx,a.sy+Math.round(buried?falling*6:0));
    ctx.globalAlpha=Math.min(1,(52-age)/30);
    ctx.scale(a.dir,1);
    if(buried) {
      ctx.beginPath();
      ctx.rect(-32,-49,64,49-falling*23);
      ctx.clip();
    } else if([7,8,10,11].includes(a.kind)) {
      ctx.globalAlpha*=.55;
    }
    const body=Troops.pose(a.side,a.kind,0,false,a.view,a.wound,!buried && falling>.35);
    ctx.drawImage(body,-Troops.origin,-Troops.ground);
    ctx.restore();
  }
  for(const f of fragments) {
    const age=tick-f.tick,p=Math.min(1,age/14);
    const [x,y]=screenAt(f.x+f.dx*p,f.y+f.dy*p);
    const h=(f.part===4?19:10)*(1-p)+44*p*(1-p);
    ctx.globalAlpha=Math.min(1,(life-age)/40);
    ctx.drawImage(f.sprite,Math.round(x)-8,Math.round(y-h)-8);
  }
  ctx.globalAlpha=1;
}

function drawCondition(a,y) {
  const sheltered=phase==='setup'?protectedAt(a):state[a.i+14]>0;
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
