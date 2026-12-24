'use strict';

// Streets are painted in the city's local (u,v) coordinates. One tile
// spans six blocks each way, with the main tram interchange at the origin.
// Both the paving and damaged surfaces stay fixed when the camera rotates.
const Streets=(()=>{
  const blockW=280, blockH=238;
  const width=blockW*6, height=blockH*6;
  let pattern, cache;

  function surface() {
    const tile=document.createElement('canvas');
    tile.width=width;
    tile.height=height;
    const g=tile.getContext('2d');
    let seed=7125;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const pick=colors=>colors[Math.floor(rand()*colors.length)];
    const ink=pen=>(c,x,y,w,h)=>{pen.fillStyle=c;pen.fillRect(x,y,w,h);};
    const rect=ink(g);
    function line(c,w,x,y,u,v) {
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);
      g.strokeStyle=c;g.lineWidth=w;g.stroke();
    }
    function disc(c,x,y,r) {
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill();
    }
    const trim=['#b8aa94','#ada499','#908677','#a19689'];
    function drain(x,y){
      rect('#977e66',x-1,y-1,13,7);
      rect('#35302b',x,y,11,5);
      for(let i=1;i<11;i+=2) rect('#68605c',x+i,y,1,4);
    }
    function scatter(x,y,r,n) {
      for(let i=0;i<n;i++){
        const a=rand()*6.28, d=rand()*r;
        const u=Math.round(x+Math.cos(a)*d),v=Math.round(y+Math.sin(a)*d);
        const w=1+Math.floor(rand()**3*5),h=1+Math.floor(w*rand());
        rect('#251e1a85',u+1,v+1,w,h);
        rect(pick(['#474443','#dac39e','#8a5039','#736358','#b9896e','#423731']),u,v,w,h);
        if(w>=3)rect('#dbc6ab76',u,v,w,1);
      }
    }
    // Paint the small tiles of one city block once, then vary the grime,
    // damage and loose debris to break up the repeating pavement.
    function pavement() {
      const paving=document.createElement('canvas');
      paving.width=blockW;
      paving.height=blockH;
      const g=paving.getContext('2d'), rect=ink(g);
      function stones(x,y,w,h,size,colors) {
        const row=Math.floor(size*.68);
        for(let j=0; j<h; j+=row) {
          const stagger=(j/row)%2?size/2:0;
          for(let i=-stagger;i<w;i+=size) {
            const a=Math.max(i,0), b=Math.min(i+size,w), depth=Math.min(row,h-j);
            rect(pick(colors),x+a,y+j,b-a-.75,depth-.75);
            rect('#f8e3c626',x+a,y+j,b-a-.75,.9);
          }
        }
      }
      const flags=['#999082','#aea597','#a09888','#9b9489','#948b7e'];
      const setts=['#81796f','#948a79','#8e8170','#786e63','#877969','#786f6c'];
      // Pavement with a chamfered corner and two narrower paved alleys.
      g.translate(blockW/2,blockH/2);
      function platform(c,w,h) {
        const k=10;
        g.fillStyle=c;g.beginPath();
        g.moveTo(-w+k,-h);g.lineTo(w-k,-h);g.lineTo(w,-h+k);
        g.lineTo(w,h-k);g.lineTo(w-k,h);g.lineTo(-w+k,h);
        g.lineTo(-w,h-k);g.lineTo(-w,-h+k);g.closePath();g.fill();
      }
      platform('#302a2587',114,99);
      platform('#1a151790',110,95);
      platform('#d8c6ad',108,93);
      platform('#73685d',106,91);
      g.save();
      g.clip();
      // Most of this plateau is covered by buildings. Paving around the
      // edges continues through gaps where a facade has collapsed.
      stones(-106,-91,212,182,18,flags);
      rect('#514944',-107,-13,214,26);
      rect('#514944',-13,-90,26,180);
      stones(-107,-13,214,26,9,setts);
      stones(-13,-90,26,180,9,setts);
      for(const sign of [-1,1]){
        rect('#2c221e42',sign*11-1,-91,2,182);
        rect('#2c221e42',-106,sign*11-1,212,2);
      }
      g.restore();
      return paving;
    }
    const paving=pavement();
    function block(x,y) {
      g.save();
      g.translate(x,y);
      g.drawImage(paving,-blockW/2,-blockH/2);
      for(const s of [-1,1]) {
        for(let i=-96;i<96;i+=16) if(rand()>.1) rect(pick(trim),i,s*90-2,15,4);
        for(let j=-80;j<80;j+=16) if(rand()>.1) rect(pick(trim),s*105-2,j,4,15);
        drain(s*68-5,s*97-2);
        scatter(s*rand()*90,s*91,13,15);
        if(rand()>.3) scatter(s*99,(rand()-.5)*172,15,19);
      }
      // Hairline fractures radiate toward the gutters.
      for(let n=0;n<3;n++){
        const u=(rand()-.5)*186,v=(rand()-.5)*122;
        line('#362e3042',1,u,v,u+18,v-6);
        line('#362e3042',1,u+18,v-6,u+22,v-17);
      }
      g.restore();
    }

    rect('#73706a',0,0,width,height);
    // Smoothed wear in the wheel lanes and the darker strip of oil
    // between them. Rotate a second pass for the cross streets.
    for(const rotate of [false,true]) {
      g.save();
      const w=rotate?blockH:blockW,h=rotate?blockW:blockH;
      if(rotate)g.setTransform(0,1,1,0,0,0);
      for(let row=0;row<=6;row++){
        const y=row*h;
        for(const s of [-1,1]){
          for(const offset of [7,20]){
            const v=y+offset*s;
            rect('#181c242a',0,v-2,w*6,5);
            rect('#ded8ca24',0,v-4,w*6,2);
          }
          rect('#2e26272e',0,y+(rotate?27:23)*s-2,w*6,4);
        }
        for(let n=0;n<6;n++){
          const x=n*w;
          if(!rotate && row%3===0) continue;
          // Desaturated painted dashes, missing on the more damaged lanes.
          for(let i=62;i<w-52;i+=28) if(rand()>.28) rect('#edd29a94',x+i,y-1,13,2);
          if(!row || row===6 || !n || rand()<.47)continue;
          const side=rand()>.5?1:-1;
          for(let i=-19;i<=19;i+=7) if(rand()>.14)rect('#eadfc66b',x+side*42,y+i,side*11,3);
          rect('#d4c6a376',x+side*58,y,side*2,side*21);
        }
      }
      g.restore();
    }
    for(let j=0;j<6;j++)for(let i=0;i<6;i++)block((i+.5)*blockW,(j+.5)*blockH);

    // Steel rails on old sleepers. The siding curves across one corner of
    // the junction and runs down the south street to a battered buffer stop.
    function track(path) {
      g.strokeStyle='#30292770';g.lineWidth=7;g.stroke(path);
      g.strokeStyle='#352e2b';g.lineWidth=3.8;g.stroke(path);
      g.strokeStyle='#bcab92';g.lineWidth=1.25;g.stroke(path);
    }
    const junction=width/2,center=height/2;
    g.save();
    g.translate(junction,center);
    const arc=66;
    for(let x=-junction;x<junction;x+=9) {
      rect('#3d30284a',x,-10,3,20);
      for(const s of [-1,1])rect('#362c29',x,s*7-2.5,3,5);
    }
    for(let y=arc;y<blockH-2;y+=9)rect('#30262050',-10,y,20,3);
    for(const s of [-1,1]){
      const rail=new Path2D();
      rail.moveTo(-junction,7*s);rail.lineTo(junction,7*s);
      track(rail);
      const siding=new Path2D();
      siding.arc(-arc,arc,arc+7*s,-Math.PI/2,0);
      siding.lineTo(7*s,blockH);
      track(siding);
    }
    rect('#332420',-12,blockH-8,24,5);
    rect('#91502e',-11,blockH-9,22,3);
    scatter(0,blockH,24,42);
    g.restore();

    // A split in the tarmac follows the displaced street surface around
    // a shell hole. Dark lips and the light exposed stone read at 1x.
    function pit(x,y,r) {
      for(let n=0;n<8;n++){
        let u=x,v=y;
        const direction=rand()*Math.PI*2;
        for(let i=0;i<5;i++){
          const a=direction+rand()-.5,d=rand()*r*.96;
          const tx=u+d*Math.cos(a),ty=v+d*Math.sin(a);
          line('#25232794',1.2,u,v,tx,ty);
          u=tx;v=ty;
        }
      }
      disc('#2a212344',x,y,r*1.3);
      disc('#302d29',x,y,r);
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16, d=r*(.8+rand()*.24);
        const u=x+Math.cos(a)*d,v=y+Math.sin(a)*d;
        const c=Math.cos(a)+Math.sin(a)<0?'#b8a58a':'#63574a';
        disc(c,u,v,r*(.12+.15*rand()));
      }
      disc('#271f1f',x,y,r*.74);
      disc('#443c34',x+2,y+2,r*.54);
      scatter(x,y,r*2,Math.floor(r*4));
    }
    for(let row=1;row<6;row++)for(let col=1;col<6;col++){
      const x=col*blockW,y=row*blockH;
      const side=rand()>.5?1:-1;
      const u=x+side*(50+rand()*150),v=y+side*17;
      disc('#ab997f',u,v,6);disc('#3a332f',u,v,5);disc('#665d56',u,v,4);
      for(let i=-2;i<=2;i+=2)line('#322b29',1,u-3,v+i,u+3,v+i);
      if(rand()<.5)pit(x+rand()*40-20,y+45+rand()*120,8+rand()*11);
      if(rand()<.35)pit(x-72-rand()*94,y+rand()*34-17,7+rand()*9);
    }
    // One seamless field of dust and damp over everything, including paint.
    // Build the coarse patches in a small tile so they blend at its edges.
    const tint=document.createElement('canvas');
    const tw=tint.width=blockW*2,th=tint.height=blockH*2;
    const t=tint.getContext('2d');
    const grain=t.createImageData(tw,th),data=grain.data;
    const values=new Float32Array(tw*th);
    for(let size=3,amplitude=36;size<=96;size*=2,amplitude*=.78) {
      const cell=Float32Array.from({length:size*size},()=>(rand()-.5)*amplitude);
      for(let y=0,p=0;y<th;y++) {
        const v=y*size/th,row=Math.floor(v),fy=v-row;
        const j=row*size,k=(row+1)%size*size;
        for(let x=0;x<tw;x++,p++) {
          const u=x*size/tw,i=Math.floor(u),next=(i+1)%size,fx=u-i;
          const a=cell[j+i]*(1-fx)+cell[j+next]*fx;
          const b=cell[k+i]*(1-fx)+cell[k+next]*fx;
          values[p]+=a*(1-fy)+b*fy;
        }
      }
    }
    for(let i=0,p=0;i<values.length;i++,p+=4) {
      const h=values[i], level=3*Math.round((h+(rand()-.5)*21)/3);
      if(level>0) {
        data[p]=255;
        data[p+1]=224;
        data[p+2]=184;
      } else {
        data[p]=8;
        data[p+1]=8;
        data[p+2]=15;
      }
      data[p+3]=Math.abs(level)*2.25;
    }
    t.putImageData(grain,0,0);
    for(let x=0;x<width;x+=tw) for(let y=0;y<height;y+=th) g.drawImage(tint,x,y);
    return tile;
  }

  // Project the tile once into a screen-space buffer. The extra margin
  // lets a following camera pan without resampling every frame.
  function draw(ctx,cx,cy,portrait) {
    const {width:w,height:h}=ctx.canvas;
    if(!cache) {
      const image=document.createElement('canvas');
      const g=image.getContext('2d',{alpha:false});
      pattern=g.createPattern(surface(),'repeat');
      cache={image,g};
    }
    const {image,g}=cache;
    if(cache.portrait!==portrait || cx>cache.x || cy>cache.y ||
        cache.x-cx+w>image.width || cache.y-cy+h>image.height) {
      const sw=Math.ceil(w/128)*128+256,sh=Math.ceil(h/128)*128+256;
      if(sw!==image.width || sh!==image.height) {
        image.width=sw;image.height=sh;
      }
      cache.portrait=portrait;
      cache.x=cx+Math.floor((sw-w)/2);
      cache.y=cy+Math.floor((sh-h)/2);
      const [a,b]=project(...Ashwick.world(1,0)), [c,d]=project(...Ashwick.world(0,1));
      g.setTransform(a,b,c,d,cache.x,cache.y);
      g.translate(-width/2,-height/2);
      g.fillStyle=pattern;
      g.fillRect(-12000,-12000,24000,24000);
      // Fade the distant blocks into a smoke haze at overview zoom.
      // Work on the ground axes so the haze follows the map on rotation.
      g.setTransform(...project(1,0),...project(0,1),cache.x,cache.y);
      for(const [x,y] of [[fieldX,0],[0,fieldY]]) {
        for(const sign of [-1,1]) {
          const haze=g.createLinearGradient(sign*x,sign*y,sign*(x?x+540:0),sign*(y?y+540:0));
          haze.addColorStop(0,'#16161d00');
          haze.addColorStop(1,'#16161dd9');
          g.fillStyle=haze;
          g.fillRect(x ? sign*x : -12000, y ? sign*y : -12000, x ? sign*12000 : 24000, y ? sign*12000 : 24000);
        }
      }
    }
    ctx.drawImage(image,cx-cache.x,cy-cache.y);
  }
  return {draw};
})();
