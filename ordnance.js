'use strict';

// Blood owns launches, impact coordinates and damage. Retain the muzzle
// position at launch so a projectile survives its crew moving or falling.
const Ordnance=(()=>{
  const crews=[], shots=[], bursts=[], scars=new Map();
  let lastBang, lastLaunch;

  // Pixel stamps keep a long fight with hundreds of shell marks inexpensive.
  function stamp(size,colors,seed) {
    const image=document.createElement('canvas');
    image.width=image.height=size;
    // Keep these tiny source bitmaps CPU-backed to avoid a synchronous
    // texture readback on the first impact in software-rendered browsers.
    const g=image.getContext('2d',{willReadFrequently:true});
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const radius=size/2;
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const u=x-radius, v=y-radius;
      const angle=Math.atan2(v,u);
      const d=Math.hypot(u,v)/radius+.05*Math.sin(9*angle)+.08*Math.cos(5*angle)+rand()*.23;
      if(d>=1) continue;
      g.fillStyle=colors[Math.floor(d*colors.length)];
      g.fillRect(x,y,1,1);
    }
    return image;
  }
  const soot=stamp(64,['#1a1314e6','#211719db','#2c1e1bc8','#180e10a4','#42281980','#1c121348','#2b141018'],197);
  const flash=stamp(80,['#fffbd6','#ffc453ca','#ff932689','#ff6e194d','#ff581625','#ffc45611'],3);
  const smoke=stamp(32,['#211c20','#30252a','#352b2a','#483930de','#6c504181','#79584254'],42);

  function reset() {
    shots.length=bursts.length=crews.length=0;
    scars.clear();
    lastBang=lastLaunch=-100;
    for(let j=0;j<state[25];j++) if(state[slot(j)+5]===18) crews.push(j);
  }

  function impact(x,y,tick,mine) {
    // Keep one permanent scorch per patch even under repeated barrages.
    const key=Math.floor(x/12)+256*Math.floor(y/12);
    const old=scars.get(key);
    scars.set(key,{x,y,tick,size:mine ? 44 : 58});
    if(!old || tick-old.tick>4) bursts.push({x,y,tick,mine});
    if(tick-lastBang>=5) {
      tone(63,.48,.105,'sine');
      tone(107,.28,.064,'triangle',.04);
      tone(312,.095,.027,'sawtooth');
      lastBang=tick;
    }
  }

  function step(tick) {
    while(shots.length && tick-shots[0].tick>=24) shots.shift();
    while(bursts.length && tick-bursts[0].tick>=42) bursts.shift();
    for(let p=minesAt;p<minesAt+24*4;p+=4) {
      if(state[p+3]===tick) impact(state[p],state[p+1],tick,true);
    }
    for(const j of crews) {
      const i=slot(j), p=shellsAt+j*4;
      if(state[p+3]===tick) impact(state[p],state[p+1],tick,false);
      if(state[i+8]!==tick) continue;
      const shell=state[p+2]===tick;
      if(!shell && state[i+7]<0) continue;
      const dest=shell?p:slot(state[i+7]);
      const x=state[i], y=state[i+1], tx=state[dest], ty=state[dest+1];
      shots.push({tick,x,y,tx,ty,shell});
      if(shell && tick-lastLaunch>=5) {
        tone(122,.23,.067);
        tone(79,.35,.04,'sine',.025);
        lastLaunch=tick;
      }
    }
  }

  function visible(g,x,y,pad) {
    return x>=-pad && y>=-pad && x<=g.canvas.width+pad && y<=g.canvas.height+pad;
  }

  function ground(g) {
    for(const mark of scars.values()) {
      const [x,y]=screenAt(mark.x,mark.y);
      if(!visible(g,x,y,36)) continue;
      const w=mark.size, h=Math.round(w*(portrait ? .66 : .5));
      g.drawImage(soot,Math.round(x-w/2),Math.round(y-h/2),w,h);
    }
    for(let p=minesAt;p<minesAt+24*4;p+=4) {
      const side=state[p+2];
      if(!side || state[p+3]) continue;
      const [u,v]=screenAt(state[p],state[p+1]), x=Math.round(u), y=Math.round(v);
      const color=side===1?'#89d4ff':'#ff7859';
      if(phase==='setup') {
        g.fillStyle=color;
        for(let n=0;n<18;n++) {
          const angle=n*Math.PI/9;
          const [sx,sy]=screenAt(state[p]+18*Math.cos(angle),state[p+1]+18*Math.sin(angle));
          g.fillRect(Math.round(sx),Math.round(sy),2,1);
        }
      }
      g.fillStyle='#25191b82'; g.fillRect(x-8,y-1,16,4);
      g.fillStyle='#17181a'; g.fillRect(x-6,y-4,12,6); g.fillRect(x-4,y-6,8,8);
      g.fillStyle='#776d54'; g.fillRect(x-5,y-3,10,2); g.fillRect(x-4,y-4,8,1);
      g.fillStyle='#ada581'; g.fillRect(x-4,y-4,3,1);
      g.fillStyle=color; g.fillRect(x-1,y-5,3,2);
    }
  }

  function projectile(g,shot,age) {
    if(age>=(shot.shell?24:3)) return;
    const [sx,sy]=screenAt(shot.x,shot.y), [tx,ty]=screenAt(shot.tx,shot.ty);
    if(Math.max(sx,tx)<-16 || Math.min(sx,tx)>g.canvas.width+16 ||
       Math.max(sy,ty)<-4 || Math.min(sy,ty)>g.canvas.height+115) return;
    const dir=tx<sx?-1:1;
    const arc=shot.shell?Math.min(97,44+Math.hypot(shot.x-shot.tx,shot.y-shot.ty)*.2):0;
    const trail=reduceMotion?0:shot.shell?6:2;
    for(let n=trail;n>=0;n--) {
      const t=(age-.42*n)/(shot.shell?24:3);
      if(t<0) continue;
      const x=Math.round((sx+13*dir)*(1-t)+tx*t);
      const y=Math.round((sy-12)*(1-t)+(ty-(shot.shell?0:10))*t-4*arc*t*(1-t));
      if(n===0 && shot.shell) {
        g.fillStyle='#21191a'; g.fillRect(x-2,y-2,5,5);
        g.fillStyle='#db9761'; g.fillRect(x-1,y-1,3,2);
      }
      g.fillStyle=n>3?'#91816a69':n?'#ffd986aa':'#fff1a1';
      g.fillRect(x-1,y,2,2);
    }
  }

  function plume(g,b,age) {
    if(age>=42) return;
    const [u,v]=screenAt(b.x,b.y), x=Math.round(u), y=Math.round(v);
    if(!visible(g,x,y,110)) return;
    // The smoke expands and drifts in the same wind as the sand.
    const drift=state[35]*state[51]*age*1.25;
    if(age<7 && !reduceMotion) {
      g.globalCompositeOperation='lighter';
      g.globalAlpha=(1-age/7)*.8;
      g.drawImage(flash,x-40,y-28,80,56);
      g.globalCompositeOperation='source-over';
    }
    g.globalAlpha=(1-age/42)*.78;
    const size=Math.round((b.mine?12:18)+age*.78);
    for(let n=-1;n<=1;n++) {
      const sx=x+drift+size*(.4*n-.5);
      const sy=y-size*.66-age*(n ? .63 : 1);
      g.drawImage(smoke,Math.round(sx),Math.round(sy),size,size);
    }
    g.globalAlpha=1;
    if(age>14 || reduceMotion) return;
    for(let n=0;n<11;n++) {
      const speed=1.5+n%4*.46;
      const dx=Math.sin(n*4.1+b.x)*age*speed;
      const dy=.19*age*age-age*(speed+.6+n%3*.7);
      g.fillStyle=n%3===0?'#332126':age<4?'#ffefb0':age<9?'#ff9e32':'#76321e';
      g.fillRect(x+Math.round(dx),y+Math.round(dy),2,3);
    }
  }

  function draw(g,tick) {
    // The render clock continues briefly after the decisive impact.
    g.save();
    for(const shot of shots) projectile(g,shot,tick-shot.tick);
    for(const b of bursts) plume(g,b,tick-b.tick);
    g.restore();
  }
  return {reset,step,ground,draw};
})();
