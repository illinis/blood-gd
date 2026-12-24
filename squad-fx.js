'use strict';

// Every throw is sampled from Blood's launch record. Reproject both endpoints
// every frame, even if the thrower or the target has moved since release.
const SquadFX=(()=>{
  const {paint,clouds,flash,shade}=Ordnance.sprites;
  const flight=14, fuse=26;
  const plot=id=>structuresAt+(id-1)*structureStride;
  const visible=(g,x,y)=>x>=-94 && y>=-94 && x<=g.canvas.width+94 && y<=g.canvas.height+122;

  function toss(g,age,from,house,opening,tx,ty,smoke) {
    const [x,y]=house ? Scenery.aperture(plot(house),opening) : screenAt(state[from],state[from+1]);
    const sx=x+Math.sign(tx-x)*5, sy=y-(house?1:16);
    const arc=19+Math.min(14,Math.hypot(tx-sx,ty-sy)*.16);
    for(let n=reduceMotion?0:9;n>=0;n--) {
      const t=(age-.58*n)/flight;
      if(t<0) continue;
      const u=Math.round(sx+(tx-sx)*t),v=Math.round(sy+(ty-sy)*t-4*arc*t*(1-t));
      if(n) {
        // A thin, fading trail keeps the grenade readable over cobblestones.
        g.globalAlpha=1-.09*n;
        g.fillStyle=smoke?'#e0ecf3':'#ffbf69';
        g.fillRect(u-1,v,n<5?3:2,n<7?2:1);
        continue;
      }
      g.globalAlpha=1;
      g.fillStyle='#121516'; g.fillRect(u-3,v-2,7,5); g.fillRect(u-2,v-3,5,7);
      g.fillStyle=smoke?'#9cb2b8':'#7d814c'; g.fillRect(u-2,v-1,5,3);
      g.fillStyle=smoke?'#f6ffff':'#ffcf69'; g.fillRect(u-2,v-2,5,1);
      g.fillStyle='#fff6c5'; g.fillRect(u-1,v-4,2,2);
    }
  }

  // The lower part of the cloud goes behind troops and nearby facades.
  // Paint the upper wisps in front, keeping silhouettes visible inside it.
  function smoke(g,tick,ground) {
    const night=state[36], pitch=portrait ? .66 : .5;
    for(let n=0;n<smokeSlots;n++) {
      const m=smokeAt+n*smokeStride, start=state[m], age=tick-start;
      if(!start || age<0 || age>=138) continue;
      const [x,y]=screenAt(state[m+3],state[m+4]);
      if(age<flight) {
        if(!ground) toss(g,age,m+1,state[m+7],state[m+8],x,y,true);
        continue;
      }
      if(!visible(g,x,y)) continue;
      const t=age-flight, seed=n*7+start;
      const fade=Math.min(1,(138-age)/30);
      // Use the same radius that intercepts fire. Keep thinning wisps at
      // the edge when the dense centre disperses, even after victory.
      const radius=state[m+5], size=radius/43;
      const spread=4+radius*.91+13*(1-fade);
      if(ground) {
        paint(g,shade,x+6,y+2,spread*2.7,spread*2.5*pitch,.52*fade);
        g.globalAlpha=fade;
        g.fillStyle='#23292e'; g.fillRect(Math.round(x)-3,Math.round(y)-3,6,4);
        g.fillStyle='#b9c8c9'; g.fillRect(Math.round(x)-2,Math.round(y)-3,4,2);
      }
      const clock=reduceMotion?0:t;
      const drift=clock*.054*(state[51]||1);
      const density=fade*(ground ? .68 : .37);
      for(let i=0;i<9;i++) {
        const a=seed+i*2.4+clock*.009;
        const r=spread*(i<6 ? .61 : .24);
        const lift=ground?3:5+size*(8+9*Math.sin(a*1.7+clock*.053));
        const px=x+Math.cos(a)*r+(ground?0:drift);
        const py=y+Math.sin(a)*r*pitch-lift;
        const w=spread*(1.03+.19*Math.sin(a+clock*.08));
        const puff=clouds[(seed+i)%6], h=w*(ground ? .72 : .91);
        // The ground layer is tinted along with the buildings at dusk.
        if(ground) paint(g,puff.snow,px,py,w*1.2,h,density);
        else {
          paint(g,puff.snow,px,py,w*1.2,h,density*(1-night));
          paint(g,puff.moonlit,px,py,w*1.2,h,density*night);
        }
      }
      if(ground || reduceMotion) continue;
      // Compact curls rising from the canister seed the larger bank.
      for(let j=0;j<4;j++) {
        const dt=(j*8+t)%32;
        if(dt>t) continue;
        const w=6+dt*.76;
        const u=x+Math.sin(seed+(t-dt)*.31)*dt*.21+drift*.55;
        const density=(1-dt/32)*.64*fade;
        paint(g,clouds[j].snow,u,y-3-dt*.91,w,w*1.25,density*(1-night));
        paint(g,clouds[j].moonlit,u,y-3-dt*.91,w,w*1.25,density*night);
      }
    }
  }

  function burst(g,p,n,x,y,age) {
    const heat=Math.max(0,1-age/10);
    const dir=n<2?-1:1;
    if(heat) {
      // A brief pulse across all four windows, strongest at the opening
      // that took the grenade. The room illuminates the sill from inside.
      g.globalCompositeOperation='lighter';
      for(let k=0;k<4;k++) {
        const [u,v]=Scenery.aperture(p,k);
        const intensity=heat*(k===n ? .96 : .53)*(reduceMotion ? .46 : 1);
        paint(g,flash,u,v,42,34,intensity);
        g.fillStyle='#ff9a30'; g.fillRect(u-5,v-5,10,9);
      }
      g.globalCompositeOperation='source-over';
    }
    if(reduceMotion) return;
    // Soot vents through the opening. Glass and brick fragments fall to
    // the pavement a few ticks later, with short trails of glowing embers.
    for(let j=0;j<4;j++) {
      const a=p+j*2.4;
      const w=10+Math.min(age*2,18)+age*.25;
      const u=x+dir*Math.min(age,18)*.9+w*.28*Math.sin(a);
      const v=y-age*.61+w*.31*Math.cos(a);
      paint(g,clouds[j].smoke,u,v,w,w,(1-age/42)*.68);
      if(heat) paint(g,clouds[j].flame,u,v,w,w,heat);
    }
    if(heat) {
      g.globalCompositeOperation='lighter';
      paint(g,flash,x,y,73,52,heat*.88);
      g.globalCompositeOperation='source-over';
    }
    if(age>24) return;
    for(let i=0;i<18;i++) {
      const a=p+i*2.4;
      const vx=dir*(1.7+1.68*Math.cos(a));
      const vy=2.1+2.7*Math.sin(a);
      const h=age*(vy-.22*age);
      if(h< -14) continue;
      const u=Math.round(x+age*vx),v=Math.round(y-h);
      const spark=age<10 && i%3;
      g.globalAlpha=spark?1:.82;
      g.fillStyle=spark?'#ffdc84':i%2?'#462e23':'#c4d5da';
      g.fillRect(u,v,spark?2:3,spark?1:2);
      if(spark) g.fillRect(u-Math.round(vx*.6),v+Math.round((vy-.44*age)*.6),2,1);
    }
  }

  function ground(g,tick) {
    g.save();
    smoke(g,tick,true);
    g.restore();
  }

  function draw(g,tick) {
    g.save();
    smoke(g,tick,false);
    for(let n=0;n<state[0];n++) {
      const q=squadsAt+n*squadStride, start=state[q+12], age=tick-start;
      if(!start || age<0 || age>=fuse+42) continue;
      const p=plot(state[q+11]), opening=state[q+15];
      const ruin=state[p+7] && state[p+7]<=start+fuse;
      const [x,y]=ruin?screenAt(state[p+1],state[p+2]):Scenery.aperture(p,opening);
      if(age<flight) {
        toss(g,age,q+13,state[q+20],state[q+21],x,y,false);
        continue;
      }
      if(!visible(g,x,y)) continue;
      if(age<fuse) {
        if(!ruin) paint(g,flash,x,y,14,12,.38);
        continue;
      }
      if(!state[q+22]) continue;
      const t=tick-state[q+22];
      if(ruin) {
        const w=15+t;
        paint(g,clouds[n%6].ash,x,y-t*.4,w*1.6,w,.6*(1-t/42));
      } else burst(g,p,opening,x,y,t);
    }
    g.restore();
  }

  return {ground,draw};
})();
