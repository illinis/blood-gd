// Torch light in projected ground coordinates. One world unit spans a
// horizontal pixel and roughly half a vertical pixel at the standard tilt.
const Lighting = (() => {
  const radius=108, lights=[], cells=new Map();
  const offsets=[-1,0,1].map(Troops.torchOffset);
  let receivers, night, tilt;

  function stamp(size, stops) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d'), r=size/2;
    const gradient=ctx.createRadialGradient(r,r,0,r,r,r);
    for (const [at,colour] of stops) gradient.addColorStop(at,colour);
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,size,size);
    return canvas;
  }

  // Falloff from a source 24 units above the ground. Reuse one texture
  // and vary its intensity so hundreds of lights can share the same pass.
  const pool=stamp(radius*2,[
    [0,'#ffb448c9'],[.15,'#ff9939a5'],[.32,'#ef762064'],
    [.55,'#ea641b2d'],[.78,'#e5571710'],[1,'#dd4a1000']
  ]);
  const halo=stamp(68,[
    [0,'#ffffd5ff'],[.08,'#ffc349c4'],[.2,'#ff8a2880'],
    [.45,'#ff6e202e'],[1,'#ff580700']
  ]);

  // Measure a tangent plane under each lamp. A pool wraps up an uphill
  // dune and narrows where the ground pitches away from the camera.
  function slope(field,a,c,s) {
    if(!field?.[33]) return [0,tilt];
    const {x,y}=a;
    const dx=(Terrain.height(field,x+25,y)-Terrain.height(field,x-25,y))/50;
    const dy=(Terrain.height(field,x,y+25)-Terrain.height(field,x,y-25))/50;
    const limit=value=>Math.max(-.37,Math.min(.37,value));
    return [-limit(c*dx+s*dy), tilt-limit(c*dy-s*dx)];
  }

  function prepare(live,clock,darkness,field,portrait=false) {
    lights.length=0;
    cells.clear();
    receivers=live;
    night=darkness;
    tilt=portrait ? .66 : .5;
    const c=portrait ? .27 : 1, s=portrait ? .963 : 0;
    for(const a of live) {
      if(a.kind!==12 || a.status===2) continue;
      const socket=offsets[a.view+1];
      const t=clock*13+a.i*.71;
      const flicker=.88+.08*Math.sin(t)+.06*Math.sin(t*2.57)+.03*Math.sin(t*3.4);
      const [shear,depth]=slope(field,a,c,s);
      const dx=socket.x*a.dir, dy=socket.y*2;
      const x=a.sx+dx, y=a.sy+Math.round(shear*dx+depth*dy);
      const light={x,y,shear,depth,flame:a.sy+socket.flame+(a.cowering?5:0),t,flicker,carrier:a};
      lights.push(light);
      const cell=Math.floor(x/radius)+Math.floor(y/tilt/radius)*256;
      if(!cells.has(cell)) cells.set(cell,[]);
      cells.get(cell).push(light);
    }
    if(!lights.length) return;
    // Look up the strongest local emitter for each model. Other nearby
    // sources fill its shadow and soften overlapping pools of light.
    for(const a of live) {
      const cell=Math.floor(a.sx/radius)+Math.floor(a.sy/tilt/radius)*256;
      let best=0, sum=0;
      a.light=null;
      for(let j=-256;j<=256;j+=256) for(let i=-1;i<=1;i++) {
        const local=cells.get(cell+j+i);
        if(!local) continue;
        for(const source of local) {
          const dx=a.sx-source.x, dy=(a.sy-source.y)/tilt;
          let d2=dx*dx+dy*dy;
          // Troops far apart on opposite slopes can overlap on screen.
          if(field?.[33]) {
            const wx=a.x-source.carrier.x, wy=a.y-source.carrier.y;
            d2=Math.max(d2,wx*wx+wy*wy);
          }
          if(d2>=radius*radius) continue;
          const power=source.flicker*(1-d2/(radius*radius))/(1+d2/2100);
          sum+=power;
          if(power>best) {
            best=power;
            a.light=source;
          }
        }
      }
      a.brightness=best;
      a.fill=sum-best;
    }
  }

  const silhouettes=new WeakMap();
  function shadowOf(a) {
    const sprite=Troops.pose(a.side,a.kind,0,false,a.view,a.wound,a.status===2,a.cowering);
    if(silhouettes.has(sprite)) return silhouettes.get(sprite);
    const shadow=document.createElement('canvas');
    shadow.width=sprite.width;
    shadow.height=sprite.height;
    const ctx=shadow.getContext('2d');
    ctx.drawImage(sprite,0,0);
    ctx.globalCompositeOperation='source-in';
    ctx.fillStyle='#240f14';
    ctx.fillRect(0,0,shadow.width,shadow.height);
    silhouettes.set(sprite,shadow);
    return shadow;
  }

  function ground(ctx) {
    // Project a cached silhouette along the same diagonal as the trees.
    if(night<1) {
      const sky=Math.min(1,(state[39]%1)*2);
      const low=1-Math.sin(sky*Math.PI),reach=.55+low*.66;
      ctx.save();
      ctx.globalAlpha=(isWinter() ? .33 : .37)*(1-night)*(1-.32*state[35]);
      for(const a of receivers) {
        if(a.sx< -64 || a.sy< -64 || a.sx>ctx.canvas.width+64 || a.sy>ctx.canvas.height+64) continue;
        const h=a.status===2 ? .32 : 1;
        ctx.setTransform(a.dir*.92,-.12*a.dir,-reach*h,-(.35+low*.29)*h,a.sx,a.sy);
        ctx.drawImage(shadowOf(a),-Troops.origin,-Troops.ground);
      }
      ctx.restore();
    }
    if(!lights.length) return;
    ctx.save();
    for(const l of lights) {
      ctx.globalAlpha=(.19+.79*night)*l.flicker/(1+l.carrier.fill*.44);
      ctx.setTransform(1,l.shear,0,l.depth,l.x,l.y);
      ctx.drawImage(pool,-radius,-radius);
    }
    // Flatten a silhouette onto the sand, pointing away from the flame.
    // A higher angle of incidence makes a shorter shadow under the bearer.
    for(const a of receivers) {
      if(a.brightness<.1) continue;
      const dx=a.sx-a.light.x, dy=(a.sy-a.light.y)/tilt;
      const d=Math.max(1,Math.hypot(dx,dy));
      const len=Math.min(2.2,.33+d/30)/d;
      const width=a.dir/d;
      ctx.globalAlpha=(.1+.66*night)*Math.sqrt(a.brightness)/(1+a.fill);
      ctx.setTransform(dy*width,-tilt*dx*width,-dx*len,-tilt*dy*len,a.sx,a.sy);
      ctx.drawImage(shadowOf(a),-Troops.origin,-Troops.ground);
    }
    ctx.restore();
  }

  // The voxelizer keeps the facing of each visible pixel. Cache a warm
  // variant per orientation so turning toward a flame lights the armour,
  // while turning away leaves only a rim of light along the helmet.
  const variants=new Map();
  function lit(sprite,a) {
    if(!lights.length || !a.light) return sprite;
    const power=a.brightness*(.38+.85*night);
    if(power<.1) return sprite;
    const direction=(a.light.x-a.sx)*a.dir<0?-1:1;
    const level=power>.5?2:1;
    const index=(direction>0?2:0)+level-1;
    if(!variants.has(sprite)) {
      if(variants.size>=320) variants.delete(variants.keys().next().value);
      variants.set(sprite,[]);
    }
    const cache=variants.get(sprite);
    if(cache[index]) return cache[index];
    const result=document.createElement('canvas');
    const w=result.width=sprite.width, h=result.height=sprite.height;
    const pixels=sprite.getContext('2d').getImageData(0,0,w,h);
    const rgba=pixels.data, normals=sprite.normals;
    for(let p=0;p<normals.length;p++) {
      if(!normals[p]) continue;
      const rim=!normals[p+direction] || !normals[p-w];
      const amount=level*(rim ? .79 : normals[p]===direction ? .5 : normals[p]===2 ? .31 : .06);
      rgba[p*4]+=amount*105;
      rgba[p*4+1]+=amount*50;
      rgba[p*4+2]+=amount*9;
    }
    result.getContext('2d').putImageData(pixels,0,0);
    cache[index]=result;
    return result;
  }

  function glow(ctx) {
    if(!lights.length) return;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(const {x,flame:y,t,flicker,carrier} of lights) {
      // Let individual flames stay bright while limiting additive bloom
      // where a whole rank of torchbearers overlaps in projection.
      ctx.globalAlpha=(.52+.46*night)*flicker/(1+carrier.fill*.24);
      ctx.drawImage(halo,x-34,y-34);
      ctx.globalAlpha=1;
      const lean=Math.round(Math.sin(t)*1.4), top=Math.round(flicker*10)-3;
      ctx.fillStyle='#ff8d22';
      ctx.fillRect(x+lean-1,y-top,2,top);
      ctx.fillRect(x-2,y-3,4,5);
      ctx.fillStyle='#fff4aa';
      ctx.fillRect(x-1,y-2,2,5);
      for(let n=0;n<2;n++) {
        const age=(t/7+n*.5)%1;
        ctx.globalAlpha=1-age;
        ctx.fillRect(x+Math.round(Math.sin(t*.6+n*3)*age*8),y-4-Math.round(age*14),1,1);
      }
    }
    ctx.restore();
  }
  return {prepare,ground,lit,glow};
})();
