'use strict';

// The outposts sit on fixed ground around the playable strip. Their shadows
// and foundations stay together when the loose sand around them moves.
const Scenery = (() => {
  const images = new Map();
  const layouts = new Map();
  const anchor = 112;

  function layout(winter, portrait) {
    const key = winter * 2 + Number(portrait);
    if (layouts.has(key)) return layouts.get(key);
    const items = [];
    const add = (kind,x,y,variant=0,smoke=0) => {
      const [u,v] = project(x,y);
      items.push({kind,u,v,variant,smoke,id:[key,kind,variant].join('/')});
    };
    const grove = (x,y,trees) => trees.forEach(([dx,dy],i) => {
      add(winter ? i%3===1?'bare':'fir' : 'date',x+dx,y+dy,i%4);
    });
    if (winter) {
      // The feeder line follows the bend of the eastern road, interrupted
      // at the front. Only the low snapped stumps remain near the crossing.
      for (let y=-696; y<=696; y+=116) {
        const x = 128-.56*y+65*Math.sin(y/156+.2);
        if (y) add('pole',x,y,Math.abs(y)<200?1:0);
      }
      add('hall',-343,-342);
      add('shed',-428,-457,1);
      add('stores',-430,-331);
      add('stores',-382,-275,1,13);
      grove(-245,-321,[[0,0],[30,-59],[4,-64],[57,-82]]);
      grove(-525,-369,[[0,0],[-20,79],[38,38]]);

      add('hall',403,363,1);
      add('stores',312,371,1,41);
      add('shed',478,492);
      add('stores',538,441);
      grove(561,340,[[0,0],[-50,-56],[-50,12],[25,72]]);
      grove(135,422,[[0,0],[30,-32],[63,25]]);
      add('shed',-343,328);
      add('stores',-306,406);
      grove(-425,368,[[0,0],[-58,27],[-67,60]]);
      grove(-585,338,[[0,0],[89,-57],[62,12],[-62,-110]]);
      add('shed',401,-315);
      grove(458,-355,[[0,0],[72,56],[41,24],[32,-43]]);
      add('shed',133,-437,1);
      add('stores',78,-373,1);
      add('bare',-85,-315);
      add('bare',-151,265,1);
      add('bare',225,-205,1);
      add('bare',-464,172,1);
    } else {
      add('house',-351,-323);
      add('house',-463,-455,1);
      add('rubble',-439,-309);
      add('stores',-364,-258);
      grove(-271,-346,[[0,0],[29,54],[41,-38]]);
      add('rubble',-244,-242,1,13);
      add('house',329,384,1);
      add('house',438,501);
      add('rubble',431,361,1,41);
      add('stores',370,313,1);
      grove(224,368,[[0,0],[24,-47],[-37,21]]);
      add('house',-354,331,1);
      add('rubble',-416,413);
      add('date',-261,338,2);
      add('house',-518,463,1);
      grove(-557,331,[[0,0],[35,-21],[42,69]]);
      add('house',398,-329,2);
      add('rubble',320,-386,1);
      grove(471,-317,[[0,0],[46,43]]);
      add('date',102,-311,1);
      add('rubble',-65,496);
    }
    for (const s of [-1,1]) {
      add(winter?'hall':'house',s*1015,s*166,s===1?0:1);
      add(winter?'shed':'rubble',s*988,-s*202);
      add('stores',s*971,s*54);
      grove(s*830,-s*451,[[0,0],[-31,52],[27,31],[35,78]]);
      grove(s*975,-s*80,[[0,0],[45,25],[52,-31]]);
      grove(s*716,s*414,[[0,0],[56,56],[77,-36]]);
    }
    items.sort((a,b)=>a.v-b.v);
    layouts.set(key,items);
    return items;
  }

  // Build each sprite only once. Map the two street axes into screen
  // coordinates, and texture each visible wall or roof in its own plane.
  function render(kind,variant,winter,portrait) {
    const canvas = document.createElement('canvas');
    canvas.width=canvas.height=224;
    const g = canvas.getContext('2d');
    const pitch = portrait ? .66 : .5, c = portrait ? .73 : .86, s = Math.sqrt(1-c*c);
    const P = (x,y,z=0)=>[c*x-s*y,pitch*(s*x+c*y)-z];
    const base = ()=>g.setTransform(1,0,0,1,anchor,anchor);
    let seed = 31+variant*919+kind.charCodeAt(0);
    const rand = ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const rect = (color,x,y,w,h)=>{
      g.fillStyle=color;
      g.fillRect(x,y,w,h);
    };
    function poly(color,...points) {
      g.fillStyle=color;
      g.beginPath();
      for(const p of points) g.lineTo(...p);
      g.closePath();
      g.fill();
    }
    function stroke(color,w,...points) {
      g.lineWidth=w;
      g.strokeStyle=color;
      g.beginPath();
      for(const p of points) g.lineTo(...p);
      g.stroke();
    }
    // The roof and each wall share the exact same projected corners.
    function plane(x,y,z,side) {
      const [u,v]=P(x,y,z);
      if(side===0) g.setTransform(c,s*pitch,-s,c*pitch,anchor+u,anchor+v);
      else if(side===1) g.setTransform(c,s*pitch,0,1,anchor+u,anchor+v);
      else g.setTransform(-s,c*pitch,0,1,anchor+u,anchor+v);
    }
    function box(x,y,z,w,d,h,colors) {
      plane(x,y+d,z+h,1);
      rect(colors[1],0,-.5,w+.4,h+.5);
      plane(x+w,y,z+h,2);
      rect(colors[2],0,-.5,d+.2,h+.5);
      plane(x,y,z+h,0);
      rect(colors[0],0,0,w,d);
      base();
    }
    const dirt = winter?'#5c5d6617':'#8049212b';
    const shade = winter?'#2a355469':'#301b156e';
    const dark = winter?'#292d3a':'#392316';
    const wood = winter?['#c4c5c0','#745546','#48372f']:['#c68e4e','#936033','#583819'];
    const stucco = ['#efd3a3','#c39564','#8a5d3e'];
    const iron = ['#a29e8c','#585a57','#313334'];
    const snow = ['#f4f7fb','#c2cad5','#9fa6b4'];
    function footing(w,d,h) {
      plane(-w/2,-d/2,0,0);
      for(let i=0;i<220;i++) {
        const x=rand()*(w+40)-20,y=rand()*(d+40)-20;
        rect(dirt,x,y,rand()*6+2,rand()*5+2);
        rect(i%3?'#30262452':'#ffffec70',x,y,rand()*2+1,rand()*2+1);
      }
      rect(dirt,-4,-4,w+8,d+8);
      base();
      if(!h) return;
      const p=P(w/2,-d/2),q=P(w/2,d/2),r=P(-w/2,d/2);
      const cast=([x,y])=>[x+h*.85,y+h*.59];
      poly(shade,p,cast(p),cast(q),cast(r),r);
      stroke('#22181480',2,p,q,r);
    }
    function facade(w,d,h) {
      const walls=winter?['#736e66','#776455','#494542']:stucco;
      box(-w/2,-d/2,0,w,d,h,walls);
      for(const side of [1,2]) {
        const length=side===1?w:d;
        plane(side===1?-w/2:w/2,side===1?d/2:-d/2,h,side);
        rect('#311f1866',0,0,length,3);
        rect('#2e1b1744',0,h-5,length,5);
        for(let i=0;i<length;i+=winter?7:15) {
          rect(winter?'#392b2a73':'#65372120',i,0,1,h);
          rect('#f8e1b62c',i+1,2,1,h-3);
        }
        for(let n=0;n<75;n++) {
          rect(n%3?'#23131538':'#ffe5b42e',rand()*(length-4),rand()*(h-2),1+rand()*3,1+rand());
        }
        if(side===2) {
          const door=winter?length*.59:13;
          const x=(length-door)/2;
          rect(dark,x,h-21,door,21);
          rect('#120f11',x+2,h-19,door-3,18);
          rect('#d4ba8a',x-1,h-22,door+2,1);
          rect('#b8843e',x-3,h-18,1,18);
          if(winter) {
            rect('#4a4c4d',x,h-19,door*.45,19);
            for(let i=3;i<19;i+=4) rect('#202934',x,i+h-20,door*.45,1);
            rect('#ceb278',x+door*.55,h-18,4,1);
          }
          continue;
        }
        const count=Math.floor(w/18);
        for(let n=0;n<count;n++) {
          const x=w/count*(n+.5)-5, y=h-19;
          rect('#272323',x,y,10,10);
          rect(winter?'#90a0b1':'#665448',x+1,y+2,8,4);
          rect(dark,x+4,y,1,10);
          rect(dark,x,y+4,10,1);
          rect('#dac295',x-1,y+10,12,1);
          if(!n && variant) stroke('#956845',2,[x-1,y],[x+10,y+8]);
        }
      }
      base();
    }
    function adobe() {
      const w=variant?64:82,d=variant?51:60,h=variant?38:29;
      const x=-w/2,y=-d/2;
      footing(w,d,h);
      facade(w,d,h);
      plane(x,y,h,0);
      rect('#b79271',0,0,w,d);
      for(let i=2;i<w-5;i+=6) for(let j=2;j<d-6;j+=6) {
        rect(rand()<.3?'#cfb089':'#dac19a',i,j,5.6,5.6);
      }
      rect('#593a2755',0,0,w,8);
      rect('#593a2744',0,0,7,d);
      box(x,y,h,w,3,6,stucco);
      box(x,y+3,h,3,d-5,6,stucco);
      if(variant===2) {
        // A rusty cistern marks the eastern water station.
        const [u,v]=P(x+17,y+19,h);
        for(let i=0;i<22;i++) {
          g.beginPath();
          g.ellipse(u,v-i,11,11*pitch,0,0,Math.PI*2);
          g.fillStyle=i===21?'#b47b4c':i%8===3?'#43392b':'#814326';
          g.fill();
        }
        rect('#392f24',u-3,v-24,6,3);
        rect('#e9ae6e',u-3,v-25,6,1);
      } else {
        box(x+9,y+8,h,18,17,12,stucco);
        box(x+14,y+11,h+12,7,7,5,iron);
      }
      box(7,-11,h,16,10,6,iron);
      plane(7,-11,h+6,0);
      for(let i=2;i<15;i+=3) rect('#454442',i,1,1,8);
      box(-x-3,y,h,3,d-14,6,stucco);
      box(x,-y-3,h,w*.3,3,6,stucco);
      box(x+w*.3,-y-3,h,8,3,3,stucco);
      box(6,-y-3,h,w*.5-6,3,6,stucco);
      if(!variant) {
        stroke('#473024',1,P(20,11,h),P(20,11,h+24));
        stroke('#45342c',1,P(15,11,h+21),P(25,11,h+21));
        for(let i=0;i<6;i++) box(x-18+i*3,6,0,3,13,i*2+2,stucco);
      }
    }
    function depot() {
      const hall=kind==='hall',w=hall?111:69,d=hall?55:41,h=hall?34:24;
      const x=-w/2,y=-d/2,peak=hall?12:7;
      footing(w,d,h);
      facade(w,d,h);
      poly('#4c4543',P(-x,y,h),P(-x,0,h+peak),P(-x,-y,h));
      for(const side of [-1,1]) {
        const [u,v]=P(x-3,0,h+peak);
        g.setTransform(c,s*pitch,-s*side,c*pitch*side+peak/(-y),anchor+u,anchor+v);
        const depth=3-y;
        rect(side===1?'#a4adbb':'#d0d5de',0,0,w+6,depth);
        for(let i=0;i<w+6;i+=3) {
          const bare=rand()*7+Math.max(0,Math.sin(.128*i+variant))*depth*.64;
          rect(rand()<.5?'#727479':'#635b57',i,depth-bare,3,bare);
          rect('#443b3d77',i,0,1,depth);
          rect('#e8ecf0cc',i+1,0,2,depth-bare+1);
          rect(side===1?'#dae1ebbe':'#f4f7fccc',i,0,3,depth-bare+rand()*3);
        }
        rect('#303033',0,depth-2,w+6,2);
        for(let n=0;n<7;n++) rect('#dbe3f0',rand()*w,depth-3,6,2);
      }
      base();
      stroke('#f7fbfd',2,P(x-3,0,h+peak),P(-x+3,0,h+peak));
      for(let i=0;i<(hall?3:1);i++) {
        const p=x+18+i*31;
        box(p,4,h+peak-3,6,6,9,iron);
        box(p-1,3,h+peak+6,8,8,2,snow);
      }
      box(-x-2,-13,0,9,26,2,wood);
    }
    function debris() {
      const ruin=kind==='rubble';
      footing(ruin?69:28,ruin?46:19,ruin?9:4);
      if(ruin) {
        for(let i=0;i<10;i++) {
          const h=i<2||i>7?15:2+rand()*9;
          box(i*7-34,-18,0,7,5,h,stucco);
        }
        for(let i=0;i<5;i++) box(-34,i*7-13,0,5,7,18-3*i,stucco);
        for(let i=0;i<24;i++) box(rand()*52-29,rand()*31-12,0,2+rand()*5,3,1+rand()*4,stucco);
      } else {
        for(let n=0;n<3;n++) {
          const x=-18+n*12,y=n===1?0:-7;
          box(x,y,0,11,12,11,wood);
          if(winter) box(x,y,11,11,12,1,snow);
          for(let i of [2,8]) {
            stroke('#393332',1,P(x+i,y,12),P(x+i,y+12,12),P(x+i,y+12,1));
          }
        }
      }
    }
    // Project the silhouette cast by a tree or pole along the ground.
    function foliage() {
      const pole=kind==='pole', date=kind==='date';
      const h=pole?(variant?14:53):52+variant*6;
      const lean=date?(variant%2?-7:6):0;
      stroke('#49362d',4,[0,0],[lean*.6,-h*.6],[lean,-h]);
      stroke('#bf8e56',1,[-1,-2],[lean-1,-h]);
      if(pole && !variant) {
        for(let y of [-48,-42]) {
          stroke('#463732',2,[-10,y-3],[10,y+3]);
          for(let x of [-8,0,8]) rect('#282a32',x-1,y+x*.3-4,3,4);
        }
        rect('#757478',-7,-32,6,11);
        rect('#d9e6f1',-7,-33,6,2);
      } else if(date) {
        for(let n=0;n<12;n++) {
          const a=n*2.4+variant,dx=Math.cos(a)*(20+rand()*11),dy=Math.sin(a)*16;
          for(let j=1;j<=13;j++) {
            const t=j/13,x=lean+t*dx,y=-h+t*dy-42*t*(1-t);
            const w=Math.ceil(1+Math.sin(t*3.14)*3);
            stroke(n%3?'#41472b':'#5b5826',2,[x,y-1],[x+Math.sign(dx)*w,y+w*2]);
            rect(n%3?'#788039':'#a59b43',Math.round(x)-1,Math.round(y),3,2);
          }
        }
      } else if(kind==='fir') {
        for(let layer=0;layer<20;layer++) {
          const y=-9-layer*h/23,w=(21-layer)*.82;
          for(let n=0;n<7;n++) {
            const x=(rand()-.5)*w*2, base=y+rand()*4;
            poly(n%2?'#34413e':'#46514a',[0,y-8],[x,base-3],[x*1.18,base+2],[0,base-3]);
            stroke(n%3?'#b6c2c9':'#e4ebef',1+rand()*2,[0,y-8],[x,base-3]);
          }
        }
      } else if(!pole) {
        const twig=(x,y,dir,len,n)=>{
          const u=x+Math.sin(dir)*len,v=y-Math.cos(dir)*len;
          stroke('#443836',n*.62+.55,[x,y],[u,v]);
          stroke('#e1e6ea',n*.32+.45,[x-1,y-1],[u-1,v-1]);
          if(n) for(const sign of [-1,1]) twig(u,v,dir+sign*(.25+rand()*.64),len*.67,n-1);
        };
        for(let i=0;i<8;i++) twig(0,-15-i*4,(i%2?1:-1)*(.44+rand()*.72),11+rand()*8,3);
      }
      const shadow=document.createElement('canvas');
      shadow.width=shadow.height=224;
      const cast=shadow.getContext('2d');
      cast.drawImage(canvas,0,0);
      cast.globalCompositeOperation='source-in';
      cast.fillStyle=shade;
      cast.fillRect(0,0,224,224);
      g.globalCompositeOperation='destination-over';
      g.setTransform(1,0,-.85,-.59,anchor,anchor);
      g.drawImage(shadow,-anchor,-anchor);
      base();
      footing(10,8,0);
    }
    base();
    if(kind==='house') adobe();
    else if(kind==='hall'||kind==='shed') depot();
    else if(kind==='rubble'||kind==='stores') debris();
    else foliage();
    return canvas;
  }

  // Pull scenery back when soldiers cross its silhouette. These structures
  // are set dressing, so the ground around them remains fully traversable.
  // Extents are half width, height above origin and depth below origin.
  const bounds={
    house:[47,53,14], hall:[60,58,18], shed:[39,52,14], rubble:[32,21,8],
    stores:[16,14,6], date:[21,69,1], fir:[15,55,2], bare:[20,50,1], pole:[6,50,1]
  };
  function opacity(obj,x,y,state) {
    const [width,above,below]=bounds[obj.kind];
    let gap=18;
    for(const a of actors) {
      const dx=Math.abs(a.sx-x)-width;
      if(dx>=gap || state[a.i+2]<=0) continue;
      const dy=a.sy-9-y;
      gap=Math.min(gap,Math.max(dx,dy-below,-dy-above));
      if(gap<=0) return .26;
    }
    return .26+.74*gap/18;
  }
  function draw(ctx,state,winter,portrait) {
    if(!winter && !state[33]) return;
    const {width,height}=ctx.canvas;
    ctx.save();
    for(const obj of layout(winter,portrait)) {
      const x=Math.round(cx+obj.u),y=Math.round(cy+obj.v);
      if(x < -anchor || y < -anchor || x>width+anchor || y>height+anchor) continue;
      if(!images.has(obj.id)) images.set(obj.id,render(obj.kind,obj.variant,winter,portrait));
      ctx.globalAlpha=opacity(obj,x,y,state);
      ctx.drawImage(images.get(obj.id),x-anchor,y-anchor);
      if(obj.smoke) Ordnance.smoulder(ctx,x,y,obj.smoke);
    }
    ctx.restore();
  }
  return {draw};
})();
