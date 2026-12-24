'use strict';

// Blood owns launches, impact coordinates and damage. Retain the muzzle
// position at launch so a projectile survives its crew moving or falling.
const Ordnance=(()=>{
  const crews=[], vehicles=[], shots=[], bursts=[], fires=[], scars=new Map();
  let lastBang, lastLaunch;
  const life=95, burnTime=300;
  const sat=x=>Math.min(1,Math.max(0,x));
  const wind=()=>(state[51]||1)*(.23+.74*state[35]);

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
  const flash=stamp(80,['#fffceb','#fff6c8','#ffcf7ec4','#ff992878','#ff6e194d','#ff581625','#ffc45611'],3);
  const shade=stamp(48,['#0f0a0ef0','#151216aa','#17121a69','#372a3022'],84);
  const craters=Array.from({length:4},(_,n)=>stamp(64,[
    '#1a1314eb','#221619f5','#271d1ddd','#352827df','#513b30d6','#422e25cc',
    '#8e7152d9','#352825ac','#36251983','#4833274e','#33292520'
  ],n+17));

  // Build the billows from overlapping, sunlit lobes. Precompute the
  // occlusion, highlights and turbulent edges once for every palette.
  const palettes={
    smoke:[0x151417,0x242127,0x353031,0x423d39,0x59504a,0x7a7063,0xa69b8a],
    ash:[0x4b4341,0x645954,0x796e65,0x958b81,0xb2aa9d,0xd3c7ac,0xfcf6dd],
    dust:[0x452c1b,0x594330,0x79604b,0x977450,0xb99a73,0xd5b380,0xfde4ae],
    snow:[0x5d5652,0x777372,0x999597,0xb0ada9,0xc0bfc0,0xdddcdb,0xfffdf9],
    moonlit:[0x1e2530,0x303645,0x424b58,0x535f6c,0x687583,0x8093a3,0xaebec8],
    flame:[0x7f1f13,0xc33912,0xff611c,0xff9231,0xffc75e,0xfff8a3,0xfffef2]
  };
  function billow(seed) {
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const lobes=[{x:0,y:0,z:0,r:14}];
    for(let n=0;n<24;n++) {
      const angle=n*2.4, d=5+random()*11;
      lobes.push({x:d*Math.cos(angle),y:d*Math.sin(angle),z:9-d*.46+random()*4,r:4+random()*4});
    }
    const pixels=[];
    for(let y=-24;y<24;y++) for(let x=-24;x<24;x++) {
      let depth=-Infinity,tone=0;
      const grain=random()-.5;
      const u=x+grain*1.5+.68*Math.sin(y*.78+x*.3);
      const v=y+grain+.75*Math.cos(x*.91-y*.36);
      for(const l of lobes) {
        const dx=u-l.x,dy=v-l.y, d=l.r*l.r-dx*dx-dy*dy;
        if(d<=0) continue;
        const z=Math.sqrt(d);
        if(z+l.z<=depth) continue;
        depth=z+l.z;
        tone=.4+(.32*z-.47*dx-.65*dy)/l.r*.37-(x+y)*.009;
      }
      if(depth<0) continue;
      const radius=Math.hypot(x,y)/24;
      const alpha=sat((1-radius+grain*.15)*3.3)*sat(depth*.14);
      pixels.push({index:4*((y+24)*48+x+24),alpha,tone:tone+.18*grain,heat:1.1-radius+.31*grain});
    }
    const sprites={};
    for(const [name,palette] of Object.entries(palettes)) {
      const image=document.createElement('canvas');
      image.width=image.height=48;
      const g=image.getContext('2d',{willReadFrequently:true});
      const map=g.createImageData(48,48);
      for(const {index,alpha,tone,heat} of pixels) {
        const color=palette[Math.round(6*sat(name==='flame'?heat:tone))];
        map.data[index]=color>>16;
        map.data[index+1]=(color>>8)&255;
        map.data[index+2]=color&255;
        map.data[index+3]=alpha*255;
      }
      g.putImageData(map,0,0);
      sprites[name]=image;
    }
    return sprites;
  }
  const clouds=Array.from({length:6},(_,i)=>billow(i*17+1));
  function paint(g,image,x,y,width,height,opacity) {
    if(opacity<.016) return;
    g.globalAlpha=sat(opacity);
    g.drawImage(image,Math.round(x-width/2),Math.round(y-height/2),Math.round(width),Math.round(height));
  }

  function reset() {
    shots.length=bursts.length=crews.length=vehicles.length=fires.length=0;
    scars.clear();
    lastBang=lastLaunch=-100;
    for(let j=0;j<state[25];j++) {
      const kind=state[slot(j)+5];
      if(kind===18) crews.push(j);
      if(kind===8 || kind===11 || kind===14 || kind===16) vehicles.push(slot(j));
    }
  }

  function impact(x,y,tick,mine) {
    // Keep one permanent scorch per patch even under repeated barrages.
    const key=Math.floor(x/12)+512*Math.floor(y/12);
    const old=scars.get(key);
    const seed=Math.abs(key+tick)%60;
    scars.set(key,{x,y,tick,seed,size:mine ? 48 : 62});
    if(!old || tick-old.tick>4) bursts.push({x,y,tick,mine,seed});
    if(tick-lastBang>=5) {
      tone(63,.48,.105,'sine');
      tone(107,.28,.064,'triangle',.04);
      tone(312,.095,.027,'sawtooth');
      lastBang=tick;
    }
  }

  function step(tick) {
    while(shots.length && tick-shots[0].tick>=24) shots.shift();
    while(bursts.length && tick-bursts[0].tick>=life) bursts.shift();
    while(fires.length && tick-fires[0].tick>=burnTime) fires.shift();
    for(const i of vehicles) {
      if(state[i+20]!==tick || state[i+16]!==4) continue;
      fires.push({x:state[i],y:state[i+1],tick,seed:(i/24+tick|0)%60});
    }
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

  function ground(g,tick=state[26]) {
    for(const mark of scars.values()) {
      const [x,y]=screenAt(mark.x,mark.y);
      if(!visible(g,x,y,36)) continue;
      const w=mark.size, h=Math.round(w*(portrait ? .66 : .5));
      g.drawImage(craters[mark.seed%4],Math.round(x-w/2),Math.round(y-h/2),w,h);
    }
    if(!reduceMotion && state[36]<1) {
      // Smoke casts a soft shadow downwind as it rises above the field.
      for(const list of [bursts,fires]) for(const b of list) {
        const age=tick-b.tick;
        const progress=age/(list===fires?burnTime:life);
        if(progress>=1) continue;
        const [x,y]=screenAt(b.x,b.y);
        if(!visible(g,x,y,96)) continue;
        const height=Math.min(age,40);
        paint(g,shade,x+height*(.68+.52*wind()),y+height*.42,35+height,19+.56*height,
          (1-state[36])*(1-progress)*.44);
      }
      g.globalAlpha=1;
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
    const trail=reduceMotion?0:shot.shell?(shots.length>100?3:10):2;
    if(shot.shell && !reduceMotion && age<15) {
      const size=9+1.5*age;
      paint(g,clouds[2].ash,sx+12*dir+age*wind(),sy-16-age,size,size,.61*(1-age/15));
      if(age<3) paint(g,flash,sx+12*dir,sy-16,28,19,1-age/3);
    }
    for(let n=trail;n>=0;n--) {
      const t=(age-.42*n)/(shot.shell?24:3);
      if(t<0) continue;
      const x=Math.round((sx+13*dir)*(1-t)+tx*t);
      const y=Math.round((sy-12)*(1-t)+(ty-(shot.shell?0:10))*t-4*arc*t*(1-t));
      if(n && shot.shell) {
        const size=4+n*.65;
        paint(g,clouds[n%6].snow,x+wind()*n*.48,y,size,size,.57*(1-n/11));
        continue;
      }
      g.globalAlpha=1;
      if(n===0 && shot.shell) {
        g.fillStyle='#21191a'; g.fillRect(x-2,y-2,5,5);
        g.fillStyle='#db9761'; g.fillRect(x-1,y-1,3,2);
      }
      g.fillStyle=n?'#ffd986aa':'#fff1a1';
      g.fillRect(x-1,y,2,2);
    }
  }

  // Ballistic fragments trail dark fans of excavated soil. Their parabolic
  // motion ends at ground level, before the lighter dust has settled.
  function ejecta(g,x,y,b,age,scale) {
    for(let n=0;n<20;n++) {
      const angle=n*2.4+b.seed;
      const vx=Math.cos(angle)*(2.8-n%4*.48)*scale;
      const vy=(2.2+Math.sin(angle)*1.65+n%4*.68)*scale;
      const h=age*(vy-.16*age);
      if(h<0) continue;
      const px=x+age*vx, py=y-h;
      if(n%3===0 && age<15) {
        for(let k=0;k<4;k++) {
          const t=k/4;
          const w=(5+t*11)*scale+age*.38;
          paint(g,clouds[(n+k)%6].smoke,px-t*age*vx,py+t*h,w,w,(1-age/15)*.92);
        }
      }
      const hot=n%3!==0 && age<11;
      g.globalAlpha=hot?1:.84;
      g.fillStyle=hot?(age<6?'#fff4c1':'#ffb757'):n%2?'#281d1c':'#514032';
      const d=hot?1:2;
      for(let j=0;j<(hot?4:1);j++) {
        g.fillRect(Math.round(px-vx*.32*j),Math.round(py+(vy-.32*age)*.32*j),d,d);
      }
    }
  }

  function plume(g,b,age,winter) {
    if(age>=life) return;
    const [x,y]=screenAt(b.x,b.y);
    if(!visible(g,x,y,145)) return;
    const scale=b.mine ? .79 : 1;
    const drift=wind()*age;
    const sprite=clouds[b.seed%6];
    const scar=1-age/life;
    if(reduceMotion) {
      paint(g,sprite.smoke,x,y-18,42,44,.54*scar);
      return;
    }
    // A blast throws up a darker column above the lighter material
    // displaced along the ground. Gusts shear the top away from its base.
    const rise=scale*(age*.66+25*(1-Math.exp(-age*.12)));
    // Keep a simultaneous barrage legible. At this density the individual
    // stacks overlap, so one billow can carry each blast through its decay.
    if(bursts.length>60) {
      const w=scale*(26+age*.54);
      paint(g,sprite.smoke,x+drift*.63,y-rise*.77,w,w*1.3,scar*.68);
      if(age<27) paint(g,winter?sprite.snow:sprite.dust,x+drift*.37,y-4,w*1.65,w*.65,.52*(1-age/27));
      if(age<15) paint(g,sprite.flame,x,y-9-age,w,w,1-age/15);
      if(age<5) paint(g,flash,x,y-6,66,48,1-age/5);
      return;
    }
    for(let i=0;i<6;i++) {
      const t=(6-i)/6;
      const phase=b.seed+i*2.4+age*.064;
      const size=(14+t*16+age*.32)*scale;
      const px=x+drift*(.14+.72*t)+size*.29*Math.sin(phase);
      const py=y-rise*t+size*.18*Math.cos(phase);
      paint(g,clouds[(b.seed+i)%6].smoke,px,py,size,size,scar*scar*.81);
    }
    if(age<42) {
      const radius=scale*(8+Math.sqrt(age)*5.8);
      for(let n=0;n<6;n++) {
        const a=b.seed+n*Math.PI/3;
        const px=x+Math.cos(a)*radius+drift*.45, py=y+Math.sin(a)*radius*.36-age*.35;
        const w=scale*(14+age*.98);
        const dust=clouds[(b.seed+n)%6];
        paint(g,winter?dust.snow:dust.dust,px,py,w*1.24,w*.78,(1-age/42)*.72);
      }
    }
    if(age<32) ejecta(g,x,y,b,age+1,scale);
    if(age>=18) return;
    const heat=1-age/18;
    const w=scale*(18+Math.min(6,age)*4)*Math.sqrt(heat);
    for(let i=0;i<4;i++) {
      const a=b.seed+i*3.65;
      const px=x+w*.28*Math.cos(a),py=y-7-age*(1+.65*Math.sin(a));
      paint(g,clouds[(b.seed+i)%6].flame,px,py,w,w*.92,heat);
    }
    g.globalCompositeOperation='lighter';
    paint(g,flash,x,y-6,scale*116,scale*76,heat*heat*(1+.3*state[36]));
    g.globalCompositeOperation='source-over';
  }

  function wreck(g,b,age) {
    if(age>=burnTime) return;
    const [x,y]=screenAt(b.x,b.y);
    if(!visible(g,x,y,120)) return;
    const intensity=sat((burnTime-age)/110);
    const t=reduceMotion?50:age;
    if(fires.length>90) {
      const p=Math.min(t,36);
      paint(g,clouds[b.seed%6].smoke,x+wind()*p*.5,y-7-p*.8,29,18+p,.52*intensity);
      const h=16+5*Math.sin(t*.66+b.seed);
      paint(g,clouds[b.seed%6].flame,x,y-3-h*.46,17,h,intensity);
      return;
    }
    // Successive puffs from a single exhaust keep a hot base and a
    // turbulent crown, expanding and losing density as they climb.
    const crowded=fires.length>45;
    for(let i=0;i<(crowded?4:8);i++) {
      const offset=(t+b.seed%8+i*(crowded?16:8))%64;
      if(offset>t+8) continue;
      const p=offset/64;
      const w=13+p*30;
      const px=x+wind()*offset+p*9*Math.sin(b.seed+(t-offset)*.14)+Math.sin(offset*.1)*5;
      paint(g,clouds[(b.seed+i)%6].smoke,px,y-8-offset*1.25,w,w,
        intensity*(1-p*p)*(crowded ? .47 : .71));
    }
    const flicker=.83+.16*Math.sin(t*.78+b.seed)+.11*Math.cos(t*.49);
    for(let n=0;n<3;n++) {
      const h=(10+8*Math.sin(t*.52+n*2+b.seed))*intensity;
      paint(g,clouds[(b.seed+n)%6].flame,x-5+n*5+wind()*h*.19,y-4-h*.48,12,h+5,intensity*.88);
    }
    g.globalCompositeOperation='lighter';
    paint(g,flash,x,y-7,44,38,intensity*flicker*(.42+.25*state[36]));
    g.globalCompositeOperation='source-over';
  }

  function draw(g,tick) {
    // The render clock continues briefly after the decisive impact.
    g.save();
    const winter=isWinter();
    for(const shot of shots) projectile(g,shot,tick-shot.tick);
    for(const b of fires) wreck(g,b,tick-b.tick);
    for(const b of bursts) plume(g,b,tick-b.tick,winter);
    g.restore();
  }
  function muzzle(g,x,y,heavy) {
    paint(g,flash,x,y,heavy?32:20,heavy?24:14,.65+.32*state[36]);
  }
  function wallStrike(g,a,age) {
    const {sx:x,sy}=impactPoint(a), y=sy-10;
    if(!visible(g,x,y,48)) return;
    const heavy=mechanical(a.kind) || a.kind===6 || a.kind===9;
    const t=age/(heavy?16:7);
    if(t>=1) return;
    g.save();
    if(age<4) paint(g,flash,x,y,heavy?42:14,heavy?30:9,1-age*.25);
    if(!reduceMotion) {
      const w=(heavy?20:8)*(1+1.4*t);
      paint(g,clouds[a.j%6].ash,x+wind()*age,y-age*.6,w,w*.8,(1-t)*.72);
      g.globalAlpha=1-t*t;
      for(let n=0;n<(heavy?9:3);n++) {
        const angle=a.j*7+n*2.4;
        const dx=Math.cos(angle)*(heavy?24:11)*t;
        const dy=10*t-(heavy?68:26)*t*(1-t)*(.8+.5*Math.sin(angle));
        g.fillStyle=age<2?'#ffe3a5':n%2?'#483029':'#d9ab71';
        g.fillRect(Math.round(x+dx),Math.round(y+dy),heavy?3:2,2);
      }
    }
    g.restore();
  }
  // Smoke from the ruined supply dumps uses the same wind as the shells.
  // Cycle each puff from embers to ash without spawning live game objects.
  function smoulder(g,x,y,seed) {
    const opacity=g.globalAlpha;
    const t=(reduceMotion?0:displayTime*19)+seed;
    paint(g,shade,x+22,y+9,82,26,opacity*.37);
    for(let n=0;n<12;n++) {
      const age=(t+n*9)%108, p=age/108;
      const px=x-4+wind()*age*.76+(3+p*10)*Math.sin((t-age+n*7)*.11);
      const py=y-10-age*.95;
      const size=10+p*43;
      paint(g,clouds[n%6].smoke,px,py,size,size,opacity*.83*(1-p*p)*Math.min(1,age/7));
    }
    const glow=.78+.12*Math.sin(t*.74)+.1*Math.cos(t*1.57);
    paint(g,clouds[seed%6].flame,x-4,y-9,15,glow*15,opacity*.91);
    g.globalCompositeOperation='lighter';
    paint(g,flash,x-4,y-10,29,21,opacity*.52*glow);
    g.globalCompositeOperation='source-over';
    g.globalAlpha=opacity;
  }
  return {reset,step,ground,draw,muzzle,wallStrike,smoulder,sprites:{paint,clouds,flash,shade}};
})();
