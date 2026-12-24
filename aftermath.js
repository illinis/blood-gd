'use strict';

// Keep every casualty in ground coordinates. The same projection that places
// living troops lifts the fallen, debris and stains as a new dune passes.
const {rememberInjury,drawAftermath,resetAftermath}=(()=>{
  const traces=[], fragments=[], bodies=[];
  const splashes=new Map();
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

  function rememberInjury(a,tick) {
    const {i,x,y,kind}=a;
    const wound=state[i+13], mode=state[i+16];
    const fresh=wound & ~a.wound;
    const killed=state[i+20]===tick;
    if(fresh) for(const part of [1,2,4]) {
      if(fresh & part) fragments.push({sprite:Troops.part(a.side,kind,part),x,y,tick,
        dx:(Math.random()-.5)*42,dy:(Math.random()-.5)*33,part});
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

  function drawAftermath(tick) {
    const {width,height}=ctx.canvas;
    const settled=reduceMotion || phase==='finished';
    for(const mark of traces) {
      const [x,y]=screenAt(mark.x,mark.y);
      if(x< -36 || y< -22 || x>width+36 || y>height+22) continue;
      const age=tick-mark.tick;
      const image=stamp(mark.type,mark.variant,age);
      const growth=mark.type>=2 && !settled ? Math.min(1,.45+age/36) : 1;
      const w=Math.round(image.width*growth),h=Math.round(image.height*growth);
      ctx.drawImage(image,Math.round(x-w/2),Math.round(y-h/2),w,h);
    }
    for(const {a,dir,sprite} of bodies) {
      if(a.sx< -36 || a.sy< -22 || a.sx>width+36 || a.sy>height+22) continue;
      ctx.setTransform(dir,0,0,1,a.sx,a.sy);
      ctx.drawImage(sprite,-Troops.origin,-Troops.ground);
    }
    ctx.resetTransform();
    for(const f of fragments) {
      const p=settled?1:Math.min(1,(tick-f.tick)/14);
      const [x,y]=screenAt(f.x+f.dx*p,f.y+f.dy*p);
      const h=(f.part===4?19:10)*(1-p)+44*p*(1-p);
      ctx.drawImage(f.sprite,Math.round(x)-8,Math.round(y-h)-8);
    }
  }

  function resetAftermath() {
    traces.length=fragments.length=bodies.length=0;
  }
  return {rememberInjury,drawAftermath,resetAftermath};
})();
