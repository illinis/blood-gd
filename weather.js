// Wind uses its own deterministic field. Toggling effects cannot change a battle.
const Weather = (() => {
  let seed=7149;
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }

  const lattice=Float32Array.from({length:128*128},()=>random()*2-1);
  function noise(x,y) {
    const ix=Math.floor(x), iy=Math.floor(y);
    const a=ix&127, b=(ix+1)&127, c=(iy&127)*128, d=((iy+1)&127)*128;
    const dx=x-ix, dy=y-iy;
    const u=dx*dx*(3-2*dx), v=dy*dy*(3-2*dy);
    return (lattice[c+a]*(1-u)+lattice[c+b]*u)*(1-v)
         + (lattice[d+a]*(1-u)+lattice[d+b]*u)*v;
  }

  // Cache paired daylight and moonlit versions of each bank. Warp the broader
  // cloud shapes first, then carve fine, wind-aligned streaks along their edges.
  function bank(ribbon) {
    const w=256, h=ribbon?52:128;
    const x0=random()*128, y0=random()*128;
    const day=new ImageData(w,h), night=new ImageData(w,h);
    for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
      const u=x/w, v=y/h+(u-.5)*(ribbon? .58:.33);
      const a=x0+u*6, b=y0+v*4;
      const eddy=noise(a,b)+.48*noise(a*2.3,b*2);
      const flick=noise(a*3,b*6+eddy)+.51*noise(a*7,b*14);
      const curl=noise(a*.8-15,b*1.8+eddy*.65);
      const rim=Math.min(1,u*9,(1-u)*9,y*8/h,(h-1-y)*8/h);
      const core=1-((u-.5)*2.2+curl*.13)**2-((v-.5)*2.6+eddy*.35)**2;
      const density=core*.87+curl*.31+eddy*.29+flick*.18+random()*.09-.13;
      if (density<=0) continue;
      const alpha=Math.floor(15*rim*Math.min(1,density))*17;
      const shade=Math.max(0,Math.min(1,.96-v+.31*eddy+.19*flick-.24*curl));
      const p=(y*w+x)*4;
      day.data[p]=122+132*shade;
      day.data[p+1]=64+145*shade;
      day.data[p+2]=35+99*shade;
      night.data[p]=14+81*shade;
      night.data[p+1]=18+86*shade;
      night.data[p+2]=29+92*shade;
      day.data[p+3]=night.data[p+3]=alpha;
    }
    return [day,night].map(pixels=>{
      const canvas=document.createElement('canvas');
      canvas.width=w; canvas.height=h;
      canvas.getContext('2d').putImageData(pixels,0,0);
      return canvas;
    });
  }

  const banks=Array.from({length:6},(_,i)=>bank(i>=3));
  function layer(count,ribbon) {
    return Array.from({length:count},(_,i)=>({
      sprite:banks[i%3+(ribbon?3:0)], phase:random(), lane:(i+.5)/count,
      speed:ribbon?175+random()*112:81+random()*80,
      width:ribbon?235+random()*182:450+random()*286,
      height:ribbon?49+random()*57:194+random()*119,
      opacity:ribbon? .25+random()*.18:.51+random()*.29
    }));
  }
  const clouds=[...layer(15,false),...layer(27,true)];
  const grains=Array.from({length:1400},(_,i)=>({
    phase:random(), lane:random(), speed:144+random()*280,
    length:i%13===0?19+Math.floor(random()*42):1+Math.floor(random()**3*7),
    step:6+Math.floor(random()*5), opacity:.29+random()*.48
  }));
  const sun=[[255,232,162],[241,178,93],[92,46,29],[253,209,133]];
  const moon=[[151,168,191],[89,103,134],[14,16,30],[96,112,134]];

  function draw(canvas,timeInSeconds,reducedMotion,intensity=1,darkness=0) {
    const {width:w,height:h}=canvas;
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,w,h);
    if (intensity<.1 || !w || !h) return;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    const t=reducedMotion?0:timeInSeconds;
    const wind=t+.19*Math.sin(t*1.65)+.2*Math.sin(t*.75);
    const force=intensity*(.56+.44*intensity);
    const scale=Math.sqrt(w*h/(720*405));
    const ink=sun.map((color,i)=>{
      const rgb=color.map((ch,j)=>Math.round(ch+(moon[i][j]-ch)*darkness));
      return 'rgb('+rgb.join(',')+')';
    });

    // The front undulates as it rolls across the field. Thinner, faster
    // ground-hugging gusts slide past the slower banks, breaking up their edges.
    for (const g of clouds) {
      const width=Math.round(g.width*scale), height=Math.round(g.height*scale);
      const span=w+width;
      const x=(g.phase*span+wind*g.speed*scale)%span-width/2;
      const y=g.lane*h-(x-w/2)*.14+scale*18*Math.sin(.9*t+g.phase*21);
      const edge=Math.min(1,Math.max(Math.abs(x/w-.5),Math.abs(y/h-.5))*2);
      const strength=force*g.opacity*(.8+.33*edge*edge+.14*Math.sin(t+g.lane*39));
      const left=Math.floor(x-width/2), top=Math.floor(y-height/2);
      if (darkness<1) {
        ctx.globalAlpha=strength*(1-darkness);
        ctx.drawImage(g.sprite[0],left,top,width,height);
      }
      if (darkness>0) {
        ctx.globalAlpha=strength*darkness;
        ctx.drawImage(g.sprite[1],left,top,width,height);
      }
    }
    const count=Math.min(grains.length,Math.ceil(w*h/300));
    for (let i=0;i<count;i++) {
      const g=grains[i];
      const x=(g.phase*(w+64)+wind*g.speed)%(w+64);
      const y=g.lane*(h+55)-27-(x-w/2)/g.step+Math.sin(t*3+g.phase*32)*4;
      if (y< -12 || y>h) continue;
      ctx.fillStyle=ink[i%4];
      // Step the slanted trails at whole-pixel intervals; taper toward the tail.
      const opacity=g.opacity*intensity*(g.length>7? .72:1);
      for (let k=0;k<g.length;k+=g.step) {
        ctx.globalAlpha=opacity*(1-k/g.length);
        const n=Math.min(g.step,g.length-k);
        ctx.fillRect(Math.floor(x)-k-n,Math.floor(y)+k/g.step,n,i%31===0?2:1);
      }
    }
    ctx.restore();
  }
  return {draw};
})();
