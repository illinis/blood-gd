// The storm runs on the display clock and has its own seed, independent of combat.
const Weather = (() => {
  let seed = 7149;
  function random() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Bake wind-sheared dust into translucent, stepped bands at pixel resolution.
  // Overlapping wisps move at different speeds to keep their silhouettes changing.
  function veil(dark) {
    const stamp=document.createElement('canvas');
    stamp.width=192; stamp.height=48;
    const ctx=stamp.getContext('2d');
    const pixels=ctx.createImageData(192,48);
    const ripples=Array.from({length:4},()=>random()*6.28);
    for (let x=0;x<192;x++) {
      const u=x/192;
      const edge=Math.sin(Math.PI*u);
      const axis=32-17*u+2*Math.sin(x*.07+ripples[0]);
      for (let y=0;y<48;y++) {
        const v=y-axis;
        const noise=Math.sin(x*.05+v*.24+ripples[1])
          +.65*Math.cos(x*.09-v*.42+ripples[2])
          +.45*Math.cos(x*.23+v*.85+ripples[3])+.28*random();
        const density=(1-Math.abs(v)/14+noise*.21)*edge;
        if (density<=0) continue;
        const p=(y*192+x)*4;
        pixels.data[p]=dark?152:255;
        pixels.data[p+1]=dark?83:219;
        pixels.data[p+2]=dark?46:154;
        pixels.data[p+3]=Math.floor(Math.min(1,density)*8)*28;
      }
    }
    ctx.putImageData(pixels,0,0);
    return stamp;
  }

  const clouds=[veil(false),veil(false),veil(true)];
  const gusts=Array.from({length:27},(_,i)=>({
    cloud:clouds[i%3], phase:random(), speed:49+random()*78,
    width:210+random()*227, height:66+random()*62,
    lane:(i+.5)/27, strength:.15+random()*.1
  }));
  const grains=Array.from({length:490},(_,i)=>({
    phase:random(), lane:random(), speed:94+random()*190,
    ink:['#fff3cd','#fff0cb','#824322','#ffce75'][i%4],
    length:i%8===0?17+Math.floor(random()*39):1+Math.floor(random()**3*6),
    step:6+Math.floor(random()*5), opacity:.33+random()*.44
  }));

  function draw(canvas,timeInSeconds,reducedMotion) {
    const {width:w,height:h}=canvas;
    const ctx=canvas.getContext('2d');
    const t=reducedMotion?0:timeInSeconds;
    ctx.clearRect(0,0,w,h);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    const wind=t+.21*Math.sin(t*1.4)+.12*Math.sin(t*.62);
    for (const gust of gusts) {
      const span=w+gust.width;
      const x=(gust.phase*span+wind*gust.speed)%span-gust.width/2;
      const y=gust.lane*h-(x-w/2)*.106+8*Math.sin(t+gust.phase*21);
      // Keep the center clear. Stronger foreground banks roll in from the edges.
      const edge=Math.min(1,Math.max(Math.abs(x/w-.5),Math.abs(y/h-.5))*2);
      ctx.globalAlpha=gust.strength*(.76+edge*edge*1.6);
      ctx.drawImage(gust.cloud,Math.floor(x-gust.width/2),Math.floor(y-gust.height/2),
        Math.round(gust.width),Math.round(gust.height));
    }
    const count=Math.min(grains.length,Math.ceil(w*h/835));
    for (let i=0;i<count;i++) {
      const g=grains[i];
      const x=(g.phase*(w+60)+wind*g.speed)%(w+60);
      const y=g.lane*(h+70)-35-(x-w/2)/g.step+Math.sin(t*2+g.phase*32)*3;
      ctx.fillStyle=g.ink;
      // Taper wind trails a pixel at a time. Broad streaks catch less light.
      for (let k=0;k<g.length;k+=g.step) {
        ctx.globalAlpha=g.opacity*(g.length>6 ? .78 : 1)*(1-k/g.length);
        const n=Math.min(g.step,g.length-k);
        ctx.fillRect(Math.floor(x)-k-n,Math.floor(y)+k/g.step,n,1);
      }
    }
    ctx.restore();
  }
  return {draw};
})();
