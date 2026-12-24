// Torch light in projected ground coordinates. One world unit spans a
// horizontal pixel and roughly half a vertical pixel at the standard tilt.
const Lighting = (() => {
  const radius=108, lights=[], cells=new Map(), bins=[];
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
  function slope(field,a,c,s,light) {
    light.shear=0;
    light.depth=tilt;
    if(!field?.[33]) return;
    const {x,y}=a;
    const dx=(Terrain.height(field,x+25,y)-Terrain.height(field,x-25,y))/50;
    const dy=(Terrain.height(field,x,y+25)-Terrain.height(field,x,y-25))/50;
    const limit=value=>Math.max(-.37,Math.min(.37,value));
    light.shear=-limit(c*dx+s*dy);
    light.depth=tilt-limit(c*dy-s*dx);
  }

  function prepare(live,clock,darkness,field,portrait=false) {
    lights.length=0;
    for(const bin of cells.values()) bin.length=0;
    cells.clear();
    receivers=live;
    night=darkness;
    tilt=portrait ? .66 : .5;
    const c=portrait ? .27 : 1, s=portrait ? .963 : 0;
    const dunes=field?.[33];
    for(const a of live) {
      if(a.kind!==12 || a.status===2) continue;
      // Keep the emitter and spatial bins between frames, even as the
      // camera moves through a formation of hundreds of torchbearers.
      const light=a.torch??={carrier:a};
      const socket=offsets[a.view+1];
      const t=light.t=clock*13+a.i*.71;
      light.flicker=.88+.08*Math.sin(t)+.06*Math.sin(t*2.57)+.03*Math.sin(t*3.4);
      slope(field,a,c,s,light);
      const dx=socket.x*a.dir, dy=socket.y*2;
      light.x=a.sx+dx;
      light.y=a.sy+Math.round(light.shear*dx+light.depth*dy);
      light.flame=a.sy+socket.flame+(a.cowering?5:0);
      lights.push(light);
      const cell=Math.floor(light.x/radius)+Math.floor(light.y/tilt/radius)*256;
      let bin=cells.get(cell);
      if(!bin) {
        bin=bins[cells.size]??=[];
        cells.set(cell,bin);
      }
      bin.push(light);
    }
    if(!lights.length) return;
    // Look up the strongest local emitter for each model. Other nearby
    // sources fill its shadow and soften overlapping pools of light.
    for(const a of live) {
      const {sx,sy}=a;
      const cell=Math.floor(sx/radius)+Math.floor(sy/tilt/radius)*256;
      let best=0, sum=0;
      a.light=null;
      for(let j=-256;j<=256;j+=256) for(let i=-1;i<=1;i++) {
        const local=cells.get(cell+j+i);
        if(!local) continue;
        for(const source of local) {
          const dx=sx-source.x, dy=(sy-source.y)/tilt;
          let d2=dx*dx+dy*dy;
          if(d2>=radius*radius) continue;
          // Troops far apart on opposite slopes can overlap on screen.
          if(dunes) {
            const wx=a.x-source.carrier.x, wy=a.y-source.carrier.y;
            d2=Math.max(d2,wx*wx+wy*wy);
            if(d2>=radius*radius) continue;
          }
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

  function copyStamp(sprite,pixels) {
    const image=document.createElement('canvas');
    image.width=sprite.width;
    image.height=sprite.height;
    image.left=sprite.left;
    image.top=sprite.top;
    image.getContext('2d',{willReadFrequently:true}).putImageData(pixels,0,0);
    return image;
  }

  function shadowOf(a) {
    const sprite=Troops.pose(a.side,a.kind,0,false,a.view,a.wound,a.status===2,a.cowering);
    if(sprite.shadow) return sprite.shadow;
    const pixels=new ImageData(sprite.width,sprite.height);
    const mask=new Uint32Array(pixels.data.buffer), source=new Uint32Array(sprite.pixels.data.buffer);
    for(let i=0;i<mask.length;i++) if(source[i]) mask[i]=0xff140f24;
    return sprite.shadow=copyStamp(sprite,pixels);
  }

  // Ground displacement of a shadow per unit of object height. Buildings,
  // foliage and infantry share the same sun from dawn until dusk.
  function sun(state) {
    const angle=state[39]*Math.PI*2;
    const low=1-Math.max(0,Math.sin(angle));
    return {x:-Math.cos(angle)*(.55+low*.66),y:.35+low*.29,
      opacity:(1-state[36])*(1-.32*state[35])};
  }

  function ground(ctx) {
    const {width:w,height:h}=ctx.canvas;
    if(night<1) {
      const cast=sun(state);
      ctx.save();
      ctx.globalAlpha=(isWinter() ? .33 : .37)*cast.opacity;
      for(const a of receivers) {
        if(a.occluded || a.sx< -64 || a.sy< -64 || a.sx>w+64 || a.sy>h+64) continue;
        const scale=a.status===2 ? .32 : 1;
        ctx.setTransform(a.dir*.92,-.12*a.dir,-cast.x*scale,-cast.y*scale,a.sx,a.sy);
        Troops.draw(ctx,shadowOf(a));
      }
      ctx.restore();
    }
    if(!lights.length) return;
    ctx.save();
    for(const l of lights) {
      if(l.x< -radius || l.x>w+radius || l.y< -120 || l.y>h+120) continue;
      ctx.globalAlpha=(.19+.79*night)*l.flicker/(1+l.carrier.fill*.44);
      ctx.setTransform(1,l.shear,0,l.depth,l.x,l.y);
      ctx.drawImage(pool,-radius,-radius);
    }
    // Flatten a silhouette onto the sand, pointing away from the flame.
    // A higher angle of incidence makes a shorter shadow under the bearer.
    for(const a of receivers) {
      if(a.brightness<.1 || a.sx< -120 || a.sy< -80 || a.sx>w+120 || a.sy>h+80) continue;
      const dx=a.sx-a.light.x, dy=(a.sy-a.light.y)/tilt;
      const d=Math.max(1,Math.sqrt(dx*dx+dy*dy));
      const len=Math.min(2.2,.33+d/30)/d;
      const width=a.dir/d;
      ctx.globalAlpha=(.1+.66*night)*Math.sqrt(a.brightness)/(1+a.fill);
      ctx.setTransform(dy*width,-tilt*dx*width,-dx*len,-tilt*dy*len,a.sx,a.sy);
      Troops.draw(ctx,shadowOf(a));
    }
    ctx.restore();
  }

  // The voxelizer keeps the facing of each visible pixel. Cache a warm
  // variant per orientation so turning toward a flame lights the armour,
  // while turning away leaves only a rim of light along the helmet.
  function lit(sprite,a) {
    if(!lights.length || !a.light) return sprite;
    const power=a.brightness*(.38+.85*night);
    if(power<.1) return sprite;
    const direction=(a.light.x-a.sx)*a.dir<0?-1:1;
    const level=power>.5?2:1;
    const index=(direction>0?2:0)+level-1;
    // Variants share the lifetime of the bounded pose cache. A busy fight
    // can rotate through hundreds of poses before a gait repeats.
    const cache=sprite.variants??=[];
    if(cache[index]) return cache[index];
    const w=sprite.width;
    const pixels=new ImageData(sprite.pixels.data.slice(),w);
    const rgba=pixels.data, normals=sprite.normals;
    for(let p=0;p<normals.length;p++) {
      if(!normals[p]) continue;
      const rim=!normals[p+direction] || !normals[p-w];
      const amount=level*(rim ? .79 : normals[p]===direction ? .5 : normals[p]===2 ? .31 : .06);
      rgba[p*4]+=amount*105;
      rgba[p*4+1]+=amount*50;
      rgba[p*4+2]+=amount*9;
    }
    return cache[index]=copyStamp(sprite,pixels);
  }

  function glow(ctx) {
    if(!lights.length) return;
    const {width,height}=ctx.canvas;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(const {x,flame:y,t,flicker,carrier} of lights) {
      if(x< -34 || x>width+34 || y< -34 || y>height+34) continue;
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
  return {prepare,ground,lit,glow,sun};
})();
