'use strict';

// Terrain markings are laid out in world coordinates. The projection changes
// when the phone turns, and the same wheel rut can climb a moving dune.
const Front=(()=>{
  const tracked=[], trails=[];
  let oldest=0, wheels, verticalTracks, snowPattern, surfaceCache;
  const sat=v=>Math.min(1,Math.max(0,v));
  function noise(seed) {
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }

  // A seamless snowpack with old furrows showing through the thin patches.
  // Accumulate octaves of wind-blown relief, then light the upper-left faces.
  function frost(ctx) {
    const rand=noise(86531), size=1024, mask=size-1;
    const tile=document.createElement('canvas');
    tile.width=tile.height=size;
    const g=tile.getContext('2d'), pixels=g.createImageData(size,size);
    const bed=new Float32Array(size*size);
    for(let step=128,gain=1;step>=4;step/=2,gain*=.62) {
      const n=size/step;
      const seeds=Float32Array.from({length:n*n},()=>rand()*2-1);
      for(let y=0,p=0;y<size;y++) {
        const j=Math.floor(y/step), a=j*n, b=(j+1)%n*n;
        const fy=y/step-j, v=fy*fy*(3-2*fy);
        for(let x=0;x<size;x++,p++) {
          const i=Math.floor(x/step), k=(i+1)%n;
          const fx=x/step-i, u=fx*fx*(3-2*fx);
          const top=seeds[a+i]+(seeds[a+k]-seeds[a+i])*u;
          const bottom=seeds[b+i]+(seeds[b+k]-seeds[b+i])*u;
          bed[p]+=gain*(top+(bottom-top)*v);
        }
      }
    }
    const data=pixels.data;
    for(let y=0,p=0;y<size;y++) for(let x=0;x<size;x++,p++) {
      const h=bed[p], grain=rand(), row=(x-y+425)&mask;
      const shadow=h-bed[((y-4)&mask)*size+((x-3)&mask)];
      const furrows=sat((175-Math.abs(row-512)+h*14)*.08);
      const ridge=(row+h*1.5+grain*1.8)%15;
      const cut=furrows*sat(.74+h*.85)*sat(1-Math.abs(ridge-8)/4);
      const thaw=sat((h+grain*.36-1.09)*2.8);
      const grit=thaw*(.3+rand()*.7);
      const value=229+Math.round((shadow*54-h*12+grain*10-cut*35-grit*79)/3)*3;
      const cool=sat(-shadow*2.6+h*.32+cut*.44+.07);
      data[p*4]=value+4-13*cool;
      data[p*4+1]=value+1-5*cool-11*grit;
      data[p*4+2]=value+17*cool-22*grit;
      data[p*4+3]=255;
    }
    g.putImageData(pixels,0,0);
    return ctx.createPattern(tile,'repeat');
  }

  function snow(ctx,x,y,portrait) {
    surface(ctx,x,y,true,portrait);
  }

  function snowpack(ctx,x,y,portrait) {
    snowPattern??=frost(ctx);
    ctx.save();
    if(portrait) ctx.setTransform(.27,-.963*.66,.963,.27*.66,x,y);
    else ctx.setTransform(1,0,0,.5,x,y);
    ctx.fillStyle=snowPattern;
    ctx.fillRect(-6000,-6000,12000,12000);
    ctx.restore();
  }

  // From the ridge down to the junction, then a narrower east-west spur.
  const routesXY=[
    t=>[85-.56*t+65*Math.sin(t/156+.2),t],
    t=>[t,320+.28*t+55*Math.sin(t/137)]
  ];
  function point(path,x,y,first) {
    const [u,v]=project(x,y);
    const elevation=state[33]?Terrain.height(state,x,y):0;
    if(first) path.moveTo(u,v-elevation);
    else path.lineTo(u,v-elevation);
  }

  function road(ctx,center,main,winter) {
    const rand=noise(main?124:754), points=[];
    const width=main?24:15, end=winter?5000:1200;
    for(let t=-end;t<=end;t+=8) {
      const [x,y]=center(t), [x1,y1]=center(t+1);
      const length=Math.hypot(x1-x,y1-y);
      // Relentless drift buries road sections on the steepest dunes.
      const grade=winter?0:Math.abs(Terrain.height(state,x,y)-Terrain.height(state,x1,y1));
      const wear=rand()*.33+Math.sin(t*.041)*.18+Math.cos(t*.017)*.16+grade*.58;
      points.push({t,x,y,nx:(y1-y)/length,ny:(x-x1)/length,wear});
    }
    function line(offset,thickness,ink,dashed=false) {
      const path=new Path2D();
      let start=true;
      for(const {t,x,y,nx,ny,wear} of points) {
        const bend=2.2*Math.sin(t*.021+offset*.13)+.79*Math.cos(t*.046);
        const shift=offset+bend+(rand()-.5)*1.25;
        const gap=wear>rand()*.51+.31;
        if(!gap) point(path,x+shift*nx,y+shift*ny,start);
        start=gap;
      }
      ctx.lineWidth=thickness;
      ctx.strokeStyle=ink;
      ctx.setLineDash(dashed?[1.1,2.8]:[]);
      ctx.stroke(path);
    }
    ctx.lineCap='round';
    if(winter) {
      // Ploughed snow builds up on the verges, leaving a polished lane.
      line(0,width*1.45,'#a5988d43');
      for(const side of [-1,1]) {
        line(width*side+2,4,'#4b546a39');
        line(width*side,3,'#fffcedba');
        line((width-3)*side,2,'#70665450',true);
      }
    }
    for(const offset of main?[-16,-5,5,16]:[-7,7]) {
      line(offset,5,winter?'#322b262c':'#311f152a');
      line(offset-1,1.8,winter?'#48526c6b':'#261e173e');
      line(offset+1,1.1,winter?'#fffff3db':'#ffe3aa48');
      line(offset,3.5,winter?'#3a312b2c':'#200e112f',true);
    }
  }

  // Eroded shell holes with a raised rim, a chipped lee face and ejecta.
  function pit(seed,winter) {
    const rand=noise(seed), image=document.createElement('canvas');
    image.width=image.height=96;
    const g=image.getContext('2d'), pixels=g.createImageData(96,96);
    const colors=winter?
      [0x28262a,0x504642,0x836c55,0x6d6258,0x4f4948,0xfbf3dd,0x706766]:
      [0x271916,0x4a3227,0x80533b,0x956e4c,0x674634,0xffdaa0,0x5a3e2a];
    for(let y=-48,p=0;y<48;y++) for(let x=-48;x<48;x++,p+=4) {
      const theta=Math.atan2(y,x);
      const d=Math.hypot(x,y)/(19+3*Math.sin(5*theta+seed)+2*Math.sin(8*theta+seed));
      const r=d+rand()*.23;
      const light=x+y+(rand()-.5)*16;
      let tone, alpha=235;
      if(r<.76) tone=r<.5 || light<0?0:1;
      else if(r<1) tone=light<0?1:2;
      else if(r<1.28) tone=light<0?5:4;
      else if(rand()<.34/(r*r*r)) tone=rand()<.7?4:3;
      else { tone=6; alpha=Math.max(0,1.86-r)*120; }
      const c=colors[tone], grain=(rand()-.5)*42;
      pixels.data[p]=(c>>16)+grain;
      pixels.data[p+1]=((c>>8)&255)+grain;
      pixels.data[p+2]=(c&255)+grain;
      pixels.data[p+3]=alpha;
    }
    g.putImageData(pixels,0,0);
    return image;
  }
  const pits=[],sprites=[];
  const rand=noise(1323);
  for(const [x,y] of [[-135,-179],[170,189],[61,-62],[-280,295],[385,-406],
    [-472,-387],[580,128],[-640,11],[775,285],[-847,312],[594,-236],[37,516]]) {
    for(let i=0;i<4;i++) {
      const dx=i?(rand()-.5)*175:0, dy=i?(rand()-.5)*140:0;
      pits.push({x:x+dx,y:y+dy,size:(i?20:57)+rand()*30,variant:i});
    }
  }

  function reset() {
    trails.length=tracked.length=0;
    wheels=null;
    oldest=0;
  }

  // Sample the actual travel vector, independent of turret aim. Bound memory
  // for prolonged vehicle-only battles. Old tread prints are overwritten first.
  function step(tick) {
    // The player may have dragged a vehicle after the last deployment.
    if(tick===1) {
      for(const a of actors) if(a.kind===8 || a.kind===14) tracked.push({a,x:a.x,y:a.y});
    }
    if(tick%4) return;
    for(const v of tracked) {
      const {a,x,y}=v;
      if(state[a.i+2]<=0) continue;
      const dx=a.x-x, dy=a.y-y, length=Math.hypot(dx,dy);
      if(length<6) continue;
      const gap=(a.kind===8?6:7)/length;
      trails[oldest]={x,y,dx,dy,u:dy*gap,v:-dx*gap};
      oldest=(oldest+1)%1800;
      v.x=a.x;
      v.y=a.y;
      wheels=null;
    }
  }

  // Cache the ground just beyond the viewport. Only a change of orientation,
  // moving dunes or panning beyond that margin requires a new projection.
  function surface(ctx,x,y,winter,portrait) {
    const {width,height}=ctx.canvas;
    const version=state[33]?state[38]:0;
    const w=(Math.ceil(width/128)+1)*128, h=(Math.ceil(height/128)+1)*128;
    if(!surfaceCache || surfaceCache.canvas.width!==w || surfaceCache.canvas.height!==h) {
      const canvas=document.createElement('canvas');
      canvas.width=w;
      canvas.height=h;
      surfaceCache={canvas};
    }
    const bed=surfaceCache;
    const moved=x>bed.x || y>bed.y || x+w-bed.x<width || y+h-bed.y<height;
    if(moved || bed.portrait!==portrait || bed.winter!==winter || bed.version!==version) {
      bed.x=x+Math.round((w-width)/2);
      bed.y=y+Math.round((h-height)/2);
      Object.assign(bed,{winter,portrait,version});
      const g=bed.canvas.getContext('2d');
      g.imageSmoothingEnabled=false;
      if(winter) snowpack(g,bed.x,bed.y,portrait);
      else g.clearRect(0,0,w,h);
      g.save();
      g.translate(bed.x,bed.y);
      routesXY.forEach((f,i)=>road(g,f,!i,winter));
      for(const p of pits) {
        const [u,v]=screenAt(p.x,p.y), size=Math.round(p.size), depth=Math.round(size*(portrait ? .66 : .5));
        const key=p.variant+(winter?4:0);
        sprites[key]??=pit(key,winter);
        g.globalAlpha=winter ? .89 : .56;
        g.drawImage(sprites[key],Math.round(u-cx-size/2),Math.round(v-cy-depth/2),size,depth);
      }
      g.restore();
      if(!winter) wheels=null;
    }
    ctx.drawImage(bed.canvas,x-bed.x,y-bed.y);
  }

  function tracks(ctx,winter,portrait) {
    if(state[33]) surface(ctx,cx,cy,false,portrait);
    if(!trails.length) return;
    ctx.save();
    ctx.translate(cx,cy);
    if(!wheels || verticalTracks!==portrait) {
      wheels=new Path2D();
      verticalTracks=portrait;
      for(const {x,y,dx,dy,u,v} of trails) for(const side of [-1,1]) {
        point(wheels,x+u*side,y+v*side,true);
        point(wheels,x+dx+u*side,y+dy+v*side,false);
      }
    }
    ctx.globalAlpha=1;
    ctx.lineWidth=2.8;
    ctx.strokeStyle=winter?'#454b6066':'#291a1566';
    ctx.stroke(wheels);
    ctx.setLineDash([1,2]);
    ctx.strokeStyle=winter?'#f4f5eba8':'#ffe8a851';
    ctx.stroke(wheels);
    ctx.restore();
  }
  return {snow,tracks,reset,step};
})();
