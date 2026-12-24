'use strict';

// Keep every casualty in ground coordinates. The same projection that places
// living troops lifts the fallen, debris and stains as a new dune passes.
const {rememberInjury,drawAftermath,resetAftermath,airborne,blastPosition,drawAirborne}=(()=>{
  const traces=[], fragments=[], bodies=[];
  const flights=new Set();
  const splashes=new Map();
  let dried;
  const paints=[
    ['#450e19','#731021','#a81820','#c63d29'],
    ['#390f19','#61101d','#821120','#a42a21'],
    ['#2f1018','#50121a','#66121e','#801b20'],
    ['#28121a','#43131b','#57151b','#6b1c19'],
    ['#181618','#211e20','#312b28','#493a32']
  ];

  // Pre-render each irregular spatter as one tiny sprite. The shape stays
  // fixed while its pigment changes from fresh red to dried oxblood.
  function stamp(type,variant,age) {
    const stage=type===3?4:age<25?0:age<120?1:age<450?2:3;
    const key=type*64+variant*8+stage;
    if(splashes.has(key)) return splashes.get(key);
    const image=document.createElement('canvas');
    const r=[3,7,14,16][type];
    const width=image.width=r*4+2, height=image.height=r*2+2;
    const g=image.getContext('2d'), palette=paints[stage];
    let seed=345+variant*141+type;
    function rand() {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    }
    for(let n=0;n<r*3;n++) {
      const a=rand()*Math.PI*2, d=rand()**2;
      const x=width/2+Math.cos(a)*r*1.8*d;
      const y=height/2+Math.sin(a)*r*.9*d;
      const size=1+Math.floor((1-d)*r*(.16+rand()*.43));
      g.fillStyle=palette[Math.floor(rand()*4)];
      g.fillRect(Math.floor(x-size*.5),Math.floor(y-size*.25),size,Math.ceil(size*.52));
    }
    if(type>=2) {
      // An uneven dark centre joins the droplets, leaving a thin bright rim.
      for(let row=-r/2;row<=r/2;row++) {
        const span=Math.sqrt(r*r-4*row*row);
        const x=Math.floor(width/2-span-rand()*2);
        const w=Math.floor(span*2+rand()*3);
        const y=height/2+row;
        g.fillStyle=palette[1]; g.fillRect(x,y,w,1);
        g.fillStyle=palette[0]; g.fillRect(x+2,y,Math.max(0,w-4),1);
      }
    }
    splashes.set(key,image);
    return image;
  }

  const airborne=(a,tick)=>!reduceMotion && !!a.flight && tick<a.flight.end;
  // Blood integrates horizontal travel. If the last shell decides the
  // battle, finish the remaining arc using the same ground deceleration.
  function blastPosition(a,tick) {
    const f=a.flight;
    if(phase!=='finished' || !f || state[26]>=f.end) return screenAt(a.x,a.y);
    const remaining=t=>Math.max(0,(f.end-t)/f.duration)**2;
    const delta=remaining(state[26])-remaining(tick);
    return screenAt(clamp(a.x+f.dx*delta,-fieldX,fieldX),clamp(a.y+f.dy*delta,-fieldY,fieldY));
  }

  function rememberInjury(a,tick) {
    const {i,x,y,kind}=a;
    const p=a.impulse;
    if(state[p]===tick) {
      const duration=state[p+3];
      a.flight={start:tick,end:tick+duration,duration,x,y,dx:state[p+1],dy:state[p+2],
        prone:a.status===2 || a.status>=4};
      flights.add(a);
    }
    const wound=state[i+13], mode=state[i+16];
    const fresh=wound & ~a.wound;
    const killed=state[i+20]===tick;
    // Schedule the splash on the simulation clock so a second shell
    // between rendered frames cannot erase the previous landing mark.
    const f=a.flight;
    if(f && ((a.status>=4 && f.start===tick) || (killed && tick<=f.end))) {
      const x=f.x+f.dx,y=f.y+f.dy;
      traces.push({x,y,tick:f.end,type:2,variant:(f.end+i)%7});
      traces.push({x:x-f.dx*.26,y:y-f.dy*.26,tick:f.end,type:1,variant:i%7});
    }
    if(a.status>=4) return;
    if(fresh) for(const part of [1,2,4]) {
      if(!(fresh & part)) continue;
      const thrown=f?.start===tick;
      fragments.push({sprite:Troops.part(a.side,kind,part),x,y,tick,part,
        dx:(Math.random()-.5)*42+(thrown?f.dx*1.3:0),dy:(Math.random()-.5)*33+(thrown?f.dy*1.3:0),
        duration:thrown?f.duration+3:14});
    }
    if(killed) {
      bodies.push({a,tick,dir:a.dir,sprite:Troops.fallen(a.side,kind,(i/24+tick|0)%3-1,wound)});
      if(mode===5) {
        for(let n=0;n<16;n++) dust.push({x,y,dx:Math.random()*6-3,dy:-Math.random()*2,t:tick,color:'#df9654'});
      }
    }
    // A fatal hit always leaves a pool, even if the last wound was bleeding.
    // Cap trail density by distance rather than dropping marks after a timer.
    const blood=!mechanical(kind);
    const trail=mode===2 && (!a.lastDrip || (x-a.lastDrip.x)**2+(y-a.lastDrip.y)**2>=6*6);
    if(killed || (blood && (fresh || trail || (state[i+9]===tick && a.lastHit!==tick-1)))) {
      const type=killed ? (blood?2:3) : fresh || !trail?1:0;
      const mark={x,y,tick,type,variant:(tick+i)%7};
      traces.push(mark);
      a.lastDrip=mark;
    }
    if(state[i+9]===tick) a.lastHit=tick;
    a.wound=wound;
    a.status=mode;
  }

  // The oldest, fully darkened marks can be painted just once on level
  // ground. Cache them in world coordinates so zoom and pan are free.
  // On shifting sand every mark still follows the current height field.
  function dryLayer(tick) {
    if(state[33] || traces.length<256 || tick<traces[0].tick+450) return 0;
    if(!dried || dried.portrait!==portrait || tick<dried.tick) {
      const image=document.createElement('canvas');
      // Enclose all four projected corners plus the largest splash.
      const w=portrait?fieldX*.27+fieldY*.963:fieldX;
      const h=portrait?(fieldX*.963+fieldY*.27)*.66:fieldY/2;
      const x=Math.ceil(w)+36, y=Math.ceil(h)+22;
      image.width=2*x;
      image.height=2*y;
      dried={image,x,y,portrait,g:image.getContext('2d'),end:0};
    }
    const {image,x,y,g}=dried;
    dried.tick=tick;
    while(dried.end<traces.length && tick-traces[dried.end].tick>=450) {
      const mark=traces[dried.end++];
      const [u,v]=project(mark.x,mark.y);
      const ink=stamp(mark.type,mark.variant,450);
      g.drawImage(ink,x+Math.round(u)-ink.width/2,y+Math.round(v)-ink.height/2);
    }
    ctx.drawImage(image,cx-x,cy-y);
    return dried.end;
  }

  function drawAftermath(tick) {
    const {width,height}=ctx.canvas;
    const settled=reduceMotion;
    for(const a of flights) if(tick>=a.flight.end+9) flights.delete(a);
    for(let i=dryLayer(tick);i<traces.length;i++) {
      const mark=traces[i];
      if(tick<mark.tick) continue;
      const [x,y]=screenAt(mark.x,mark.y);
      if(x< -36 || y< -22 || x>width+36 || y>height+22) continue;
      const age=tick-mark.tick;
      const image=stamp(mark.type,mark.variant,age);
      const growth=mark.type>=2 && !settled ? Math.min(1,.45+age/36) : 1;
      if(growth===1) ctx.drawImage(image,Math.round(x)-image.width/2,Math.round(y)-image.height/2);
      else {
        const w=Math.round(image.width*growth),h=Math.round(image.height*growth);
        ctx.drawImage(image,Math.round(x-w/2),Math.round(y-h/2),w,h);
      }
    }
    for(const {a,dir,sprite} of bodies) {
      if(airborne(a,tick)) continue;
      if(a.sx< -36 || a.sy< -22 || a.sx>width+36 || a.sy>height+22) continue;
      ctx.setTransform(dir,0,0,1,a.sx,a.sy);
      Troops.draw(ctx,sprite);
    }
    ctx.resetTransform();
    for(const f of fragments) {
      const p=settled?1:Math.min(1,(tick-f.tick)/f.duration);
      const [x,y]=screenAt(f.x+f.dx*p,f.y+f.dy*p);
      const h=(f.part===4?19:10)*(1-p)+.42*f.duration*f.duration*p*(1-p);
      if(x< -12 || y-h< -12 || x>width+12 || y-h>height+12) continue;
      if(p===1) ctx.drawImage(f.sprite,Math.round(x)-8,Math.round(y)-8);
      else {
        const angle=p*Math.PI*2*Math.sign(f.dx), c=Math.cos(angle),s=Math.sin(angle);
        ctx.setTransform(c,s,-s,c,Math.round(x),Math.round(y-h));
        ctx.drawImage(f.sprite,-8,-8);
        ctx.resetTransform();
      }
    }
  }

  function drawAirborne(tick) {
    if(reduceMotion || !flights.size) return;
    const {width,height}=ctx.canvas;
    ctx.save();
    for(const a of flights) {
      const f=a.flight,x=a.sx,y=a.sy;
      if(x< -40 || y< -40 || x>width+40 || y>height+150) continue;
      if(state[54] && Scenery.hiddenAt(a.x,a.y,x,y-8)) continue;
      const age=tick-f.start, t=age/f.duration;
      if(t>=1) {
        // The first ground contact kicks loose snow, soil or sand outwards.
        const d=tick-f.end;
        ctx.fillStyle=isWinter()?'#eff5ffb8':state[33]?'#f2cd9199':'#8c775a99';
        for(let n=0;n<7;n++) {
          const angle=n*2.4+a.i;
          const size=1+Math.floor((9-d)/3);
          ctx.fillRect(Math.round(x+Math.sin(angle)*(3+d*1.7)),Math.round(y+Math.cos(angle)*d*.6-.26*d*(9-d)),size,size);
        }
        continue;
      }
      const z=.61*age*(f.end-tick);
      const [dx,dy]=project(f.dx,f.dy);
      const facing=Math.sign(dx)||a.dir;
      // Offset angular momentum within a volley, keeping both ground
      // contacts at the same instants as the simulation.
      const spin=t+.15*Math.sin(a.i*1.42+f.start)*Math.sin(Math.PI*t);
      const sprite=Troops.thrown(a.side,a.kind,a.wound,spin,f.prone);
      ctx.globalAlpha=.38/(1+z*.022);
      ctx.fillStyle='#201820';
      ctx.beginPath();
      ctx.ellipse(x+z*.45,y+z*.24,9+z*.09,3+z*.04,0,0,Math.PI*2);
      ctx.fill();
      ctx.globalAlpha=1;
      // Loose soil and drops of blood separate from the faster silhouette.
      for(let n=0;n<6;n++) {
        const lag=t*(n+1)*.05;
        const u=x-dx*lag+Math.sin(a.i+n*2.3)*t*17;
        const v=y-dy*lag-z*(1-lag)-7+Math.cos(a.i+n*3.4)*t*18;
        ctx.fillStyle=n%2===0 && a.status>=4?'#751221':'#493834';
        ctx.fillRect(Math.round(u),Math.round(v),n%3===1?2:1,2);
      }
      ctx.setTransform(facing,0,0,1,x,Math.round(y-z));
      Troops.draw(ctx,sprite);
      ctx.resetTransform();
    }
    ctx.restore();
  }

  function resetAftermath() {
    flights.clear();
    dried=null;
    traces.length=fragments.length=bodies.length=0;
  }
  return {rememberInjury,drawAftermath,resetAftermath,airborne,blastPosition,drawAirborne};
})();
