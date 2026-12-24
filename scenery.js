'use strict';

// A structure's index is its order in the world, independent of the camera.
// Only the draw list is sorted by depth. Blood owns hit points and occupants.
const Scenery = (() => {
  const images = new Map();
  const anchor = 112;
  const active=[],visible=[],walls=[];
  let items=[];

  function layout(winter) {
    const items = [];
    const add = (kind,x,y,variant=0,smoke=0) => {
      items.push({kind,x,y,variant,smoke,id:[winter,kind,variant].join('/'),p:0});
    };
    if(isCity()) {
      Ashwick.populate(add);
      return items;
    }
    const grove = (x,y,trees) => trees.forEach(([dx,dy],i) => {
      add(winter ? i%3===1?'bare':'fir' : 'date',x+dx,y+dy,i%4);
    });
    // A matched pair of forward positions just beyond the two trench lines.
    for(const side of [-1,1]) {
      add(winter?'shed':'house',side*56,-side*110,1);
      add(winter?'fir':'date',side*108,side*45);
      add(winter?'bare':'date',side*78,side*190,1);
    }
    if (winter) {
      // The feeder line follows the bend of the eastern road, interrupted
      // at the front. Only the low snapped stumps remain near the crossing.
      for (let y=-1044; y<=1044; y+=116) {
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
      // Forward compounds leave the middle clear, with a broken line of
      // trees and a ruined flank for squads to cross in short bounds.
      const at=(kind,x,y,variant=0,smoke=0)=>add(kind,s*x,s*y,variant,smoke);
      const copse=(x,y,trees)=>grove(s*x,s*y,trees.map(([u,v])=>[u*s,v*s]));
      const lodge=winter?'shed':'house', depot=winter?'hall':'house';
      at(lodge,251,-109,1);
      at(winter?'stores':'rubble',282,93);
      copse(207,47,[[0,0],[17,47],[60,-25]]);
      copse(305,-180,[[0,0],[47,13]]);
      at(lodge,641,122,winter?1:2);
      at('stores',674,188);
      copse(618,-149,[[0,0],[38,-54],[71,6]]);

      // Rear depots with a service lane on each side. Low buildings by
      // the outer roads give a flank advance intermittent solid cover.
      add(winter?'hall':'house',s*1015,s*166,s===1?0:1);
      add(winter?'shed':'rubble',s*988,-s*202);
      add('stores',s*971,s*54);
      grove(s*830,-s*451,[[0,0],[-31,52],[27,31],[35,78]]);
      grove(s*975,-s*80,[[0,0],[45,25],[52,-31]]);
      grove(s*716,s*414,[[0,0],[56,56],[77,-36]]);
      at(lodge,771,-267,1);
      at(depot,1118,-508);
      at(lodge,1206,-390,1);
      at('stores',1136,-419,1,17);
      copse(1027,-565,[[0,0],[48,-33],[92,-24],[137,-52]]);
      copse(1186,102,[[0,0],[60,-24],[24,54]]);
      at(lodge,111,670,1);
      copse(189,588,[[0,0],[36,36],[66,-5]]);
      at(winter?'stores':'rubble',451,711);
      copse(572,613,[[0,0],[43,13],[56,75]]);
      at(lodge,835,733,1);
      at(depot,1337,514);
      at(lodge,1473,454,1);
      at('stores',1387,607,1);
      copse(1495,621,[[0,0],[14,-57],[74,-29],[114,9]]);
      at(depot,1655,-112);
      at(lodge,1563,-228,1);
      at('stores',1697,-209,1);
      copse(1722,73,[[0,0],[-45,17],[16,55]]);
      at(winter?'shed':'rubble',1576,-689);
      copse(1483,-614,[[0,0],[-52,-10],[-62,30]]);
      if(winter) {
        at('shed',474,-639);
        copse(620,-547,[[0,0],[12,-41],[-38,40],[66,-33],[98,-76]]);
        copse(1175,667,[[0,0],[-38,32],[-69,-5],[-45,-78],[-90,-62]]);
        copse(1365,-96,[[0,0],[32,63],[67,-24],[96,39]]);
      } else {
        at('house',536,-670,2);
        at('rubble',640,-567,1);
        copse(652,-707,[[0,0],[24,58],[85,-9]]);
        at('house',1323,-63,1);
        at('rubble',1392,41);
      }
    }
    return items;
  }

  // Brick, plaster, iron and slate palettes share the same three faces:
  // sunlit coping, shop front and shaded return.
  const masonry=[
    ['#c7a288','#99634c','#613d33'], ['#d9c7a8','#b69976','#74604f'],
    ['#ad9b83','#766354','#493e38'], ['#d2c3a2','#a89a84','#6a6054'],
    ['#b48267','#894a36','#56382f'], ['#cfc5ab','#a69d84','#635c53'],
    ['#959889','#697772','#49524c'], ['#c09177','#9d5941','#633930']
  ];
  const heights=[44,42,46,39,40,46,40,42], peaks=[13,14,0,11,10,0,12,16];
  const cityPlot=kind=>kind==='block' || kind==='ruins';
  function dimensions(kind,variant,portrait=false) {
    const size=cityPlot(kind)?[78,62,heights[variant]]:
      kind==='house'?(variant?[64,51,41]:[82,60,29]):
      kind==='hall'?[111,55,42]:kind==='shed'?[69,41,24]:null;
    return portrait && size ? [size[1],size[0],size[2]] : size;
  }

  function prepare(state,winter) {
    active.length=0;
    walls.length=0;
    items=winter || state[33] || isCity()?layout(winter):[];
    state.fill(0,structuresAt,structuresAt+400*structureStride);
    for(const obj of items) {
      const {kind,variant,x,y}=obj;
      if(Math.abs(x)>fieldX || Math.abs(y)>fieldY) continue;
      const size=dimensions(kind,variant), rubble=kind==='ruins' || kind==='rubble';
      if(!size && !rubble && !['fir','bare','date'].includes(kind)) continue;
      if(active.length>=400) throw new Error('Battlefield has more than 400 cover positions');
      obj.p=structuresAt+active.length*structureStride;
      obj.occupants=[];
      const radius=kind==='block'?38:kind==='hall'?42:kind==='shed'?32:
        kind==='house'?(variant?33:34):kind==='rubble'?28:size?34:19;
      const capacity=rubble?3:size?Math.min(4,Math.floor(size[0]/18)):2;
      state.set([rubble?5:size?3:4,x,y,radius,capacity],obj.p);
      active.push(obj);
    }
    state[54]=active.length;
  }

  function eligible(kind,type) {
    return [0,1,3,4,6,9,12,17,19].includes(kind) || ((type===4 || type===5) && kind===18);
  }

  // Portrait rotates the camera past the street corner. The long and
  // short faces swap so the foundation stays on its original city lot.
  function angle(portrait) {
    return portrait ? .963*Math.sqrt(.75)-.27*.5 : Math.sqrt(.75);
  }

  // As in quarters.blood, even slots in two-storey houses, halls and
  // city blocks occupy the upper floor. Never change floors on rotation.
  const upstairs=(obj,n)=>!(n&1) &&
    (obj.kind==='block' || obj.kind==='hall' || (obj.kind==='house' && obj.variant!==0));
  const frontWindow=(obj,n,portrait)=>obj.kind==='block'?n<2:!portrait;
  function windowCenter(obj,n,portrait) {
    const [w,d]=dimensions(obj.kind,obj.variant,portrait);
    const c=angle(portrait),s=Math.sqrt(1-c*c);
    const height=upstairs(obj,n)?30:14;
    if(obj.kind==='block') {
      // Two apertures on each wall. The street door is in the middle.
      const u=n<2 ? w*(n? .28 : -.28) : w*.5;
      const v=n<2 ? d*.5 : d*(n===2 ? -.28 : .28);
      return [Math.round(c*u-s*v),Math.round((portrait ? .66 : .5)*(s*u+c*v)-height)];
    }
    const length=portrait?d:w, count=Math.floor(length/18);
    const along=length*((n+(count>4?1:0)+.5)/count-.5);
    const u=portrait?w/2:along,v=portrait?along:d/2;
    return [Math.round(c*u-s*v),Math.round((portrait ? .66 : .5)*(s*u+c*v)-height)];
  }

  // Project a particular opening even after the occupant ducks or leaves.
  function aperture(p,n,dx=0,dy=0) {
    const obj=active[(p-structuresAt)/structureStride];
    if(!obj) return null;
    const [x,y]=screenAt(obj.x,obj.y);
    const [u,v]=windowCenter(obj,n,portrait);
    return [Math.round(x)+u+dx,Math.round(y)+v+dy];
  }

  function windowAt(a) {
    if(!a.shelter || state[a.shelter]!==3 || state[a.shelter+5]<=0) return null;
    return aperture(a.shelter,a.window,8*a.dir,2);
  }

  // Intersect a screen column with the footprint on each street axis,
  // then lift the back edge to the roof. Adjacent lots overlap in screen
  // space, so rectangular hit boxes alone can select the wrong house.
  function insideBlock(obj,u,v) {
    const [w,d,h]=dimensions(obj.kind,obj.variant,portrait);
    const c=angle(portrait),s=Math.sqrt(1-c*c), pitch=portrait ? .66 : .5;
    const back=Math.max((-w/2-c*u)/s,(-d/2+s*u)/c);
    const front=Math.min((w/2-c*u)/s,(d/2+s*u)/c);
    const high=obj.kind==='ruins'?23:h+(obj.kind==='block'?peaks[obj.variant]:10);
    return back<=front && v>=pitch*back-high && v<=pitch*front+2;
  }

  function pick(point,side) {
    let best=Infinity, chosen=0;
    for(const obj of active) {
      const p=obj.p;
      if((obj.x>0)!==!!side || (state[p]===4 && state[p+5]<=0)) continue;
      const [x,y]=screenAt(obj.x,obj.y);
      const [width,above,below]=bounds[obj.kind];
      const u=point.sx-x, v=point.sy-y;
      if(Math.abs(u)>width+4 || v< -above-4 || v>below+7) continue;
      if((cityPlot(obj.kind) || state[p]===3) && !insideBlock(obj,u,v)) continue;
      const d2=u*u+(v+above*.4)**2;
      if(d2<best) { best=d2; chosen=p; }
    }
    return chosen;
  }

  // Build each sprite only once. Map the two street axes into screen
  // coordinates, and texture each visible wall or roof in its own plane.
  function render(kind,variant,winter,portrait,stage) {
    const canvas = document.createElement('canvas');
    canvas.width=canvas.height=224;
    const g = canvas.getContext('2d');
    const pitch = portrait ? .66 : .5, c = angle(portrait), s = Math.sqrt(1-c*c);
    const urban = cityPlot(kind);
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
    const dirt = urban?'#3d36362b':winter?'#5c5d6617':'#8049212b';
    const shade = urban?'#19192380':winter?'#2a355469':'#301b156e';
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
      // The footprint stays fixed while the light crosses the street.
      const corners=[P(-w/2,-d/2),P(w/2,-d/2),P(w/2,d/2),P(-w/2,d/2)];
      canvas.footprint={corners,h,shade};
      stroke('#22181480',2,corners[1],corners[2],corners[3]);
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
        if(side===(portrait?1:2)) {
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
        const count=Math.floor(length/18);
        if(h>=38) {
          rect('#382c2459',0,h-23,length,2);
          rect('#ead9b482',0,h-24,length,1);
        }
        for(let row=0;row<(h>=38?2:1);row++) for(let n=0;n<count;n++) {
          const x=length/count*(n+.5)-7, y=h-20-row*16;
          rect('#272323',x,y,14,12);
          rect(winter?'#90a0b1':'#665448',x+1,y+2,12,5);
          rect(dark,x+6,y,1,12);
          rect(dark,x,y+5,14,1);
          rect('#dac295',x-1,y+12,16,1);
          if(!n && variant && !row) stroke('#956845',2,[x-1,y],[x+14,y+10]);
        }
      }
      base();
    }
    // Soot-streaked terraces, workshops and mills. Firing positions
    // alternate between the upper windows and the street-level shopfront.
    function block() {
      const [w,d,h]=dimensions(kind,variant,portrait);
      const x=-w/2,y=-d/2, wall=masonry[variant],peak=peaks[variant];
      const factory=variant===2 || variant===4 || variant===6;
      const stone=['#c2b499','#968574','#665849'];
      const flashing=['#9e9786','#575450','#353437'];
      const stack=['#ad806d','#794a38','#492d28'];
      const glass=['#34404b','#514f4c','#28303b','#6a767b'];
      footing(w,d,h);
      box(x,y,0,w,d,h,wall);
      // Cache the surviving panes and their spill separately. They shine
      // through the blue night tint and go dark when the walls give way.
      function lamp(x,y,width,height) {
        if(stage===2) return;
        const spot=document.createElement('canvas');
        spot.width=spot.height=48;
        const {a,b,c,d,e,f}=g.getTransform().translate(x+width/2,y+height/2);
        canvas.lamps??=[];
        canvas.lamps.push({spot,x:Math.round(e)-anchor,y:Math.round(f)-anchor});
        const light=spot.getContext('2d');
        light.setTransform(a,b,c,d,24,24);
        const glow=light.createRadialGradient(0,0,1,0,0,22);
        glow.addColorStop(0,'#ffc36f99');glow.addColorStop(.42,'#ff892d44');glow.addColorStop(1,'#fc5c1100');
        light.fillStyle=glow;
        light.fillRect(-22,-22,44,44);
        light.fillStyle='#ffc270cb';
        light.fillRect(-width/2,-height/2,width,height);
        if(height>5) {
          light.clearRect(-.7,-height/2,1.4,height);
          light.clearRect(-width/2,-1,width,1.2);
        }
      }
      function pane(center,top,width,height,lit) {
        const a=center-width/2;
        rect('#342b2a95',a-1,top-1,width+2,height+3);
        rect('#251f22',a,top,width,height);
        rect(lit?'#e59a44':glass[Math.floor(rand()*4)],a+1,top+1,width-2,height-2);
        rect(lit?'#ffd487':'#bacdda60',a+1,top+1,width-2,2);
        rect('#221e1e',center-.7,top,1.4,height);
        rect('#211e20',a,top+height*.44,width,1);
        rect('#ddc8a7',a-1,top+height,width+2,1.3);
        if(lit) lamp(a+1,top+1,width-2,height-2);
        if(!lit && rand()<.22) stroke('#4c392b',2,[a,top+2],[a+width,top+height-2]);
      }
      for(const side of [1,2]) {
        const len=side===1?w:d;
        plane(side===1?x:-x,side===1?-y:y,h,side);
        for(let row=0;row<h;row+=4) {
          rect('#21181426',0,row,len,.75);
          for(let k=(row%8?2:6);k<len-5;k+=8) {
            rect(rand()<.5?'#f4e8c822':'#17121a26',k,row+.6,7,3);
          }
        }
        // Vertical rain marks and shell pitting at street level.
        for(let k=0;k<60;k++) {
          rect(k%3?'#17141a3b':'#efe0bd32',rand()*(len-3),rand()*(h-4),2+rand(),1+3*rand());
        }
        rect('#1e19197a',0,h-5,len,5);
        rect('#221c19a0',0,0,len,4);
        rect('#ddc4a878',1,2,2,h-2);
        rect('#41353089',len-4,2,3,h-2);
        rect('#31242580',0,h-22,len,2);
        rect('#deb997aa',0,h-23,len,1);
        for(const f of [.22,.5,.78]) pane(len*f,h-36,f===.5&&!factory?10:14,12,f===.5&&rand()<.27);
        if(variant===5) {
          rect('#453933',0,2,len,2);
          for(let a=1;a<len-1;a+=6) rect('#af9b83',a,1,3,4);
        }
        for(const fraction of [.22,.78]) {
          const u=len*fraction;
          pane(u,h-20,15,12,false);
          rect('#d2b898',u-9,h-22,18,2);
          rect('#211e2066',u-9,h-7,18,2);
        }
        const wide=factory&&side===2, dw=wide?16:11, door=(len-dw)/2;
        rect('#2b2322',door-2,h-21,dw+4,21);
        rect(wide?'#485055':'#4b3930',door,h-18,dw,18);
        rect('#171514',door+dw*.5,h-18,1.4,18);
        if(wide) for(let b=3;b<18;b+=3) rect('#1d2225',door,h-b,dw,1);
        else {
          rect('#261b18',door,h-17,dw,5);
          rect(variant%3?'#717c7d':'#eead50',door+2,h-16,dw-4,3);
          if(variant%3===0) lamp(door+2,h-16,dw-4,3);
          rect('#c78e46',door+dw-2,h-8,1,2);
        }
        rect('#d1b896',door-2,h-22,dw+4,2);
        rect('#262126',len-4,2,1.5,h-3);
        if(variant===1 || variant===7) {
          // Faded metal canopies and iron shop brackets.
          rect('#241b1888',door-2,h-20,dw+5,5);
          rect(variant===7?'#314e4b':'#78362d',door-3,h-21,dw+6,4);
          rect('#e6c18e',door-3,h-18,dw+6,1);
        }
        base();
      }
      box(x-1,y-1,h-1,w+2,d+2,3,variant===5?stone:flashing);
      if(variant===4) {
        // North-light sawtooth roof with an iron grid over each glass face.
        for(let k=0;k<3;k++) {
          const a=y+k*d/3;
          poly('#52433c',P(-x,a,h+1),P(-x,a,h+peak),P(-x,a+d/3,h+1));
          const [u,v]=P(x,a,h+peak);
          g.setTransform(c,s*pitch,-s,c*pitch+(peak-1)*3/d,anchor+u,anchor+v);
          rect('#404448',0,0,w,d/3);
          for(let j=1;j<w-4;j+=7) rect(j%3?'#889497':'#555f67',j,2,6,d/5);
          rect('#d3cbb7',0,0,w,2);
          base();
        }
      } else if(peak) {
        const tile=variant===1 || variant===7;
        poly(wall[2],P(-x,y,h),P(-x,0,h+peak),P(-x,-y,h));
        for(const sign of [-1,1]) {
          const [u,v]=P(x-2,0,h+peak+2);
          g.setTransform(c,s*pitch,-s*sign,c*pitch*sign+peak/(2-y),anchor+u,anchor+v);
          const dark=sign===1;
          rect(tile?(dark?'#7f4234':'#b36d50'):(dark?'#44474a':'#767776'),0,0,w+4,2-y);
          for(let j=0;j<w+3;j+=4) rect('#1916193d',j,0,1,2-y);
          for(let row=0;row<-y;row+=5) {
            rect('#18171d77',0,row,w+4,1);
            for(let k=0;k<4;k++) rect('#fde7c343',rand()*(w-4),row+1,5,1);
          }
          rect('#222023',0,-y,w+4,2);
          if(dark && variant%2===0) {
            for(let k=14;k<w-7;k+=26) {
              rect('#242227',k,7,10,12);
              rect('#87929a',k+1,9,8,8);
              rect('#363337',k+4,9,1,9);
            }
          }
        }
        base();
        stroke(tile?'#c5865f':'#a09f96',2,P(x-2,0,h+peak+2),P(-x+2,0,h+peak+2));
      } else {
        plane(x,y,h+2,0);
        rect('#504d4a',0,0,w,d);
        for(let i=1;i<w;i+=8) rect('#6d6862',i,0,1,d);
        for(let i=0;i<35;i++) rect('#1a151638',rand()*(w-7),rand()*(d-5),7,5);
        for(let k=0;k<2;k++) {
          box(x,y+k*(d-3),h+2,w,3,4,stone);
          box(x+k*(w-3),y,h+2,3,d,4,stone);
        }
        box(x+8,y+8,h+2,17,15,8,wall);
        box(x+7,y+7,h+10,19,17,2,flashing);
        for(let k=0;k<3;k++) box(x+10+k*4,y+11,h+12,3,9,1,iron);
        if(variant===5) {
          // A riveted water tank and its cradle on the corner hotel.
          box(5,-3,h+2,18,16,5,iron);
          const [a,b]=P(14,5,h+7);
          for(let j=0;j<16;j++) {
            g.beginPath(); g.ellipse(a,b-j,10,10*pitch,0,0,2*Math.PI);
            g.fillStyle=j===15?'#929086':j%8?'#494e50':'#242629'; g.fill();
          }
          rect('#d6cca155',a-7,b-11,2,12);
        }
      }
      for(let k=0;k<(factory?1:2);k++) {
        const a=x+10+k*(w-25), b=k?9:-5, z=h+Math.max(peak-7,1);
        const width=factory?9:6,height=factory?22:12;
        box(a,b,z,width,7,height,stack);
        box(a-1,b-1,z+height,width+2,9,2,stone);
        box(a+1,b+1,z+height+2,width-2,5,1,flashing);
      }
      box(-8,-y,0,16,5,2,stone);
    }

    function adobe() {
      const [w,d,h]=dimensions(kind,variant,portrait);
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
      const hall=kind==='hall',[w,d,h]=dimensions(kind,variant,portrait);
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
        const p=x+w*(i+.5)/(hall?3:1)-3;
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
    function fractures() {
      const [w,d,h]=dimensions(kind,variant,portrait);
      // Fractures start on the gable and spread onto the facade under fire.
      for(let n=0;n<stage;n++) {
        const side=n?1:2;
        plane(n?-w/2:w/2,n?d/2:-d/2,h,side);
        const x=n?w*.34:d*.24,y=h*.4;
        for(let i=0;i<6;i++) {
          const a=i*Math.PI/3;
          stroke('#231f1dbd',1,[x,y],[x+rand()*5-2,y+rand()*6-3],
            [x+Math.cos(a)*9,y+Math.sin(a)*11]);
        }
        for(let i=0;i<28;i++) {
          const u=rand()*14-7,v=rand()*16-8;
          rect(i%4?'#221d1ce0':'#463734a0',x+u,y+v,2+rand()*2,2);
        }
      }
      base();
      if(stage===2) {
        plane(-w*.28,-d*.25,h+(urban?peaks[variant]+2:winter?5:0),0);
        for(let i=0;i<45;i++) {
          const u=rand()*27,v=rand()*18;
          rect(i%3?'#241d1bf2':'#634e43',u,v,6,6);
        }
        for(let i=0;i<5;i++) rect('#161416',i*6,2+rand()*8,2,14);
        base();
      }
    }
    // Keep a recognizable foundation, rough broken wall ends and exposed
    // beams. The same cached debris remains when the final dust settles.
    function ruins() {
      const size=dimensions(kind,variant,portrait);
      if(!size) {
        footing(15,12,0);
        box(-3,-3,0,6,6,6,wood);
        stroke('#dbc58b',2,[-2,-5],[-3,-9]);
        stroke('#573824',2,[1,-5],[3,-8]);
        return;
      }
      const [w,d]=size;
      const wall=urban?masonry[variant]:winter?wood:stucco;
      const burnt=['#745f52','#43342e','#252023'];
      footing(w,d,7);
      plane(-w*.5,-d*.5,0,0);
      rect('#302623ae',0,0,w,d);
      if(urban) {
        rect('#3d3431',3,3,w-6,d-6);
        for(let i=5;i<w;i+=7) rect('#8f767050',i,5,4,d-10);
      }
      for(let i=0;i<90;i++) {
        rect(i%4?'#3a3029ab':'#181921ba',rand()*(w+24)-12,rand()*(d+20)-10,rand()*9+1,3);
      }
      for(let i=0;i<w-6;i+=6) {
        const remnant=urban?Math.max(0,23-i+rand()*8):0;
        box(i-w/2,-d/2,0,6,6,remnant+(i<12?15:4+rand()*8),wall);
      }
      for(let i=6;i<d-6;i+=6) {
        box(-w/2,i-d/2,0,6,6,i<d*.55?6+rand()*9:3+rand()*3,wall);
      }
      for(let k=0;k<70;k++) {
        const x=(rand()-.5)*w,y=(rand()-.5)*d;
        box(x,y,0,3+rand()*6,2+rand()*4,2+rand()*5,k%3?burnt:wall);
      }
      for(let i=0;i<6;i++) {
        const x=(rand()-.5)*w*.7,y=(rand()-.5)*d*.6;
        const a=P(x,y,4),b=P(x-12+rand()*26,y+16,10+rand()*7);
        stroke('#241b19',4,a,b);
        stroke('#ae8862',1,[a[0],a[1]-1],[b[0],b[1]-1]);
      }
      for(let i=0;i<w-6;i+=6) {
        if(i>12 && i<w*.7) continue;
        box(i-w/2,d/2-6,0,6,6,4+rand()*6,wall);
      }
      if(urban) {
        // Exposed floor joists, burnt lintel and the remains of one chimney.
        box(-w/2+2,-d/2+12,0,7,7,23+variant*2,burnt);
        stroke('#262122',3,P(-w/2,-d/2,22),P(-w/2,-d/2+19,18),P(-w/2,-d/2+27,10));
        for(let k=0;k<4;k++) {
          const a=-w/2+k*7;
          stroke('#1e1b1b',2,P(a,-d/2,16),P(a+8,-d/2+28,4));
        }
        for(let k=0;k<42;k++) {
          const [a,b]=P(rand()*w-w/2,rand()*d-d/2,4);
          rect(k%2?'#d0ba9885':'#17131aa6',a,b,1+3*rand(),2);
        }
      }
    }
    // Cache the upright silhouette separately from the dirt at its base.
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
      if(stage===4) return; // Upright silhouette, ready to tip around the stump.
      if(stage && !pole) {
        stroke('#1b1614',5,[0,-6],[lean*.28,-16]);
        stroke('#d7ae73',2,[-1,-9],[lean*.25,-14]);
      }
      const shadow=document.createElement('canvas');
      shadow.width=shadow.height=224;
      const cast=shadow.getContext('2d');
      cast.drawImage(canvas,0,0);
      cast.globalCompositeOperation='source-in';
      cast.fillStyle=shade;
      cast.fillRect(0,0,224,224);
      canvas.shadow=shadow;
      g.globalCompositeOperation='destination-over';
      footing(10,8,0);
    }
    base();
    if(stage===3 || kind==='ruins') ruins();
    else if(kind==='block') block();
    else if(kind==='house') adobe();
    else if(kind==='hall'||kind==='shed') depot();
    else if(kind==='rubble'||kind==='stores') debris();
    else foliage();
    if((stage===1 || stage===2) && dimensions(kind,variant)) fractures();
    if(stage<=2 && dimensions(kind,variant)) {
      // Capture the actual silhouette once per sprite. An analytic box
      // would hide troops above pitched roofs and beside a chimney.
      const size=canvas.width, pixels=g.getImageData(0,0,size,size).data;
      const top=canvas.top=new Int8Array(size).fill(anchor);
      const bottom=canvas.bottom=new Int8Array(size).fill(-anchor);
      for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
        if(pixels[4*(y*size+x)+3]<172) continue;
        if(top[x]===anchor) top[x]=y-anchor;
        bottom[x]=y-anchor;
      }
    }
    return canvas;
  }

  // Extents are half width, height above origin and depth below origin.
  const bounds={
    block:[51,88,34], ruins:[49,56,26],
    house:[52,72,32], hall:[63,78,40], shed:[42,56,26], rubble:[32,21,8],
    stores:[16,14,6], date:[21,69,1], fir:[15,55,2], bare:[20,50,1], pole:[6,50,1]
  };
  // Use ground depth first, then the rendered silhouette, since a high
  // dune can lift a soldier above the roof. A soldier who enters a wall's
  // shadow disappears completely, including when followed or selected.
  function screenedBy(obj,x,y,sx,sy,feet=0) {
    const column=anchor+Math.round(sx)-obj.sx;
    if(column<0 || column>=anchor*2) return false;
    const image=obj.image, v=sy-obj.sy;
    if(v+feet<image.top[column] || v>image.bottom[column]) return false;
    const depth=portrait?((obj.x-x)*.963+(y-obj.y)*.27)*.66:(y-obj.y)*.5;
    return depth<=image.bottom[column];
  }
  function hiddenAt(x,y,sx,sy) {
    for(const obj of walls) {
      if(Math.abs(sx-obj.sx)>66 || Math.abs(sy-obj.sy)>anchor) continue;
      if(screenedBy(obj,x,y,sx,sy)) return true;
    }
    return false;
  }
  // The visible troop list is sorted by foot position. Limit each
  // object's tests to troops within its vertical span.
  function firstRow(live,y) {
    let lo=0, hi=live.length;
    while(lo<hi) {
      const mid=(lo+hi)>>>1;
      if(live[mid].sy<y) lo=mid+1;
      else hi=mid;
    }
    return lo;
  }
  function conceal(obj,live) {
    walls.push(obj);
    const [width,above,below]=bounds[obj.kind];
    for(let i=firstRow(live,obj.sy-above);i<live.length;i++) {
      const a=live[i];
      if(a.sy>obj.sy+below+9) break;
      if(a.occluded || Math.abs(a.sx-obj.sx)>width) continue;
      a.occluded=screenedBy(obj,a.x,a.y,a.sx,a.sy-9,9);
    }
  }
  function opacity(obj,live) {
    const {sx:x,sy:y}=obj;
    const [width,above,below]=bounds[obj.kind];
    let gap=18;
    for(let i=firstRow(live,y+9-above-gap);i<live.length;i++) {
      const a=live[i];
      const dy=a.sy-9-y;
      if(dy>=below+gap) break;
      if(a.occluded) continue;
      const dx=Math.abs(a.sx-x)-width;
      if(dx>gap) continue;
      gap=Math.min(gap,Math.max(dx,dy-below,-dy-above));
      if(gap<=0) break;
    }
    const min=cityPlot(obj.kind) ? (obj.occupants?.length ? .89 : .62)
      : obj.p ? (obj.occupants.length ? .83 : .48) : .26;
    return min+(1-min)*Math.max(0,gap)/18;
  }

  const insignia=[['#294363','#689fcb','#b1dcff'],['#752d23','#d75b3c','#ffb188']];
  // The entrance opens as a soldier crosses the threshold. Inside, show
  // light passing behind the panes on the way to or from the upper floor.
  function passage(g,obj,a,tick,phase,floor) {
    const [w,d]=dimensions(obj.kind,obj.variant,portrait);
    const c=angle(portrait),s=Math.sqrt(1-c*c),pitch=portrait ? .66 : .5;
    const first=obj.kind==='block' ? a.window<2 : portrait;
    const age=tick-state[a.post+3];
    g.save();
    if(phase===1 || phase===4) {
      if(first) g.setTransform(c,pitch*s,0,1,obj.sx-s*d/2,obj.sy+pitch*c*d/2);
      else g.setTransform(-s,pitch*c,0,1,obj.sx+c*w/2,obj.sy+pitch*s*w/2);
      const leavingStairs=phase===4 && upstairs(obj,a.window);
      const k=reduceMotion?1:Math.max(0,Math.min(1,(leavingStairs?age-18:age)/4));
      g.fillStyle='#171618';
      g.fillRect(-5,-17,10,17);
      g.fillStyle='#c68039';
      g.fillRect(-4,-15,1+7*k,14);
      g.fillStyle='#4e3e32';
      g.fillRect(-4,-14,1+7*k,12);
      g.fillStyle='#e8b777';
      g.fillRect(-4,-2,1+7*k,2);
    } else {
      // Do not obscure an existing firing position with the stair light.
      const [u,v]=windowCenter(obj,a.window,portrait);
      const rise=reduceMotion?1:Math.min(1,Math.max(0,floor-1));
      const light=rise<.5?16:0;
      g.translate(obj.sx+u,obj.sy+v+light);
      g.globalAlpha=.26+.55*Math.abs(rise*2-1);
      g.fillStyle='#fdad51';g.fillRect(-3,-4,6,8);
      g.fillStyle='#ffe5a7';g.fillRect(-2,-3,4,5);
      g.fillStyle='#3b2d25';g.fillRect(0,-4,1,8);g.fillRect(-3,-1,6,1);
    }
    g.restore();
  }
  function garrison(g,obj,portrait,tick) {
    const {sx,sy,occupants}=obj;
    const flag=insignia[occupants[0].side];
    const roof=sy-dimensions(obj.kind,obj.variant)[2]-
      (obj.kind==='block'?peaks[obj.variant]:obj.kind==='hall'?12:obj.kind==='shed'?7:0);
    g.save();
    g.globalAlpha=1;
    // This pennant follows the last occupant out of the building.
    g.fillStyle='#211b17';
    g.fillRect(sx-1,roof-20,2,21);
    g.fillRect(sx,roof-20,14,10);
    g.fillStyle=flag[1];
    g.fillRect(sx+1,roof-19,12,8);
    g.fillStyle=flag[2];
    g.fillRect(sx+1,roof-19,12,1);
    g.fillRect(sx+4,roof-16,5,2);
    for(const a of occupants) {
      const [u,v]=windowCenter(obj,a.window,portrait);
      const quarters=quartersAt+4*a.j, transit=state[quarters+1];
      if(transit) {
        passage(g,obj,a,tick,transit,state[quarters]);
        continue;
      }
      // A nearer house can hide this window, even when the soldier is
      // selected. Suppress rifle barrels and follow markers there too.
      for(const other of walls) {
        if(other.sy<=sy || other.sy>sy+112 || Math.abs(sx+u-other.sx)>64) continue;
        if(screenedBy(other,obj.x,obj.y,sx+u,sy+v)) { a.occluded=true; break; }
      }
      if(a.occluded) continue;
      const age=tick-state[a.i+8];
      const recoil=!reduceMotion && age>=0 && age<3 ? 1 : 0;
      const throwing=a.throwAge>=0 && a.throwAge<10 && !(a.wound&1);
      const duck=!throwing && (a.cowering || tick-state[a.i+9]<5);
      const color=insignia[a.side];
      const block=(x,y,w,h,c)=>{ g.fillStyle=c; g.fillRect(x,y,w,h); };
      g.save();
      g.translate(sx+u,sy+v);
      // Clip each helmet and torso to its opening, including narrow
      // side walls. Only a gun barrel or the throwing arm can protrude.
      const c=angle(portrait),s=Math.sqrt(1-c*c),pitch=portrait ? .66 : .5;
      const front=frontWindow(obj,a.window,portrait);
      const dx=7*(front?c:s),dy=7*pitch*(front?s:-c);
      g.save();
      g.beginPath();
      g.moveTo(-dx,-dy-6);g.lineTo(dx,dy-6);
      g.lineTo(dx,dy+6);g.lineTo(-dx,-dy+6);
      g.closePath();g.clip();
      g.scale(a.dir,1);
      block(-8,-10,16,20,'#161315');
      // Peek over the sill. The end of the barrel coincides with windowAt.
      g.translate(-recoil,duck?3:0);
      block(-4,1,8,duck?2:5,color[0]);
      block(-4,1,3,duck?2:4,color[1]);
      block(-2,-3,5,4,'#b18360');
      block(2,-2,1,2,'#f9c992');
      block(-3,-5,6,3,'#595c52');
      block(-2,-5,4,1,'#a7a28b');
      block(-4,-3,8,1,'#282a29');
      block(-3,-2,2,2,color[1]);
      if(a.kind===12 && !duck) {
        block(1,1,3,4,'#ee913b');block(2,1,1,3,'#fff5b2');
      }
      g.restore();
      g.scale(a.dir,1);
      g.translate(-recoil,0);
      if(throwing) {
        const lift=Math.round(5-a.throwAge*.82);
        block(1,-1,5,3,color[1]);
        block(4,-lift-1,3,lift+3,'#473326');
        block(5,-lift-2,3,3,'#e3bd91');
      } else if(!duck && a.kind!==12) {
        const tube=a.kind===9;
        block(0,tube?0:1,9,tube?4:2,'#171818');
        block(1,tube?0:1,7,tube?2:1,tube?'#747661':'#a19d88');
        block(2,2,2,2,'#ba8862');
        if(a.kind===1) block(1,-1,4,2,'#222423');
        if(a.kind===6) block(4,2,2,3,'#675338');
        if(a.kind===4) block(8,0,2,3,'#3f4142');
        if(recoil) {
          block(8,1,4,2,'#ffbc50');
          block(9,0,2,4,'#ffffbb');
        }
      }
      g.restore();
    }
    g.restore();
  }

  function markers(g,obj,soldier,hp,tick) {
    const {p,sx:x,sy:y}=obj;
    const [w,h,foot]=bounds[obj.kind];
    const team=state[p+9], vacancies=state[p+4]-state[p+8];
    g.globalAlpha=1;
    if(soldier && !soldier.occluded && (obj.x>0)===!!soldier.side && eligible(soldier.kind,state[p]) &&
        vacancies>0 && (!team || team===soldier.side+1)) {
      for(const sign of [-1,1]) {
        const left=x+sign*w;
        for(const edge of [-1,1]) {
          const top=edge<0?y-h:y+foot;
          g.fillStyle='#271d12d9';
          g.fillRect(left-(sign>0?9:1),top-1,10,4);
          g.fillRect(left-1,top-(edge>0?9:1),4,10);
          g.fillStyle='#ffda75';
          g.fillRect(left,top,-sign*8,2);
          g.fillRect(left,top,2,-edge*8);
        }
      }
    }
    const inspect=phase==='paused' && state[p]===3 && obj.occupants.length;
    if(hp>0 && (inspect || (hp<1 && (phase==='paused' || tick-state[p+6]<40)))) {
      const top=y-h-(obj.occupants.length && state[p]===3 ? 19 : 6);
      g.fillStyle='#181511';
      g.fillRect(x-13,top,26,4);
      g.fillStyle=hp>.42?'#ffc478':'#e05130';
      g.fillRect(x-12,top+1,Math.ceil(hp*24),2);
    }
  }

  function sprite(obj,winter,portrait,stage) {
    const id=obj.id+'/'+portrait+'/'+stage;
    if(!images.has(id)) images.set(id,render(obj.kind,obj.variant,winter,portrait,stage));
    return images.get(id);
  }

  function collapse(g,obj,winter,portrait,age) {
    const {sx:x,sy:y,p}=obj;
    g.drawImage(obj.image,x-anchor,y-anchor);
    g.save();
    if(state[p]===4) {
      const t=reduceMotion?1:Math.min(1,age/17);
      const angle=(obj.x>0?1:-1)*t*t*1.62;
      g.translate(x,y-4);
      g.scale(1,1-.37*t);
      g.rotate(angle);
      g.globalAlpha*=1-.36*t;
      g.drawImage(sprite(obj,winter,portrait,4),-anchor,-anchor);
    } else if(!reduceMotion && age<12) {
      // Split the roof along its supports. The center drops first.
      const building=sprite(obj,winter,portrait,2);
      const w=bounds[obj.kind][0];
      g.globalAlpha*=1-age/12;
      for(let n=-w;n<=w;n+=8) {
        const drop=Math.floor(age*age*(.42-.25*Math.abs(n)/w));
        const h=Math.max(1,92-drop);
        g.drawImage(building,anchor+n,anchor-86,8,h,
          x+n+Math.round(n*age*.015),y-86+drop,8,h);
      }
    }
    g.restore();
  }

  // Chunks fly on short ballistic paths around the impact. The tick and
  // structure index determine each trajectory, so pausing freezes debris.
  function fragments(g,obj,winter,age,ruined) {
    if(reduceMotion || age>30 || age<0) return;
    const wood=state[obj.p]===4 || winter;
    const spread=ruined?1:.53;
    const count=ruined?30:9;
    g.save();
    for(let n=0;n<count;n++) {
      const a=n*2.4+obj.p;
      const t=age+(n%3);
      const z=(18+t*(1+n%5)-.22*t*t)*spread;
      if(z<0) continue;
      const d=spread*(10+t*(1+n%4));
      const x=obj.sx+Math.cos(a)*d, y=obj.sy+Math.sin(a)*d*.5;
      g.fillStyle='#231a1645';
      g.fillRect(Math.round(x),Math.round(y),5,2);
      g.save();
      g.translate(Math.round(x),Math.round(y-z));
      g.rotate(a+t*.37);
      const w=n%4?3:9;
      g.fillStyle=wood?'#402919':'#654630';
      g.fillRect(-w/2,-1,w,3);
      g.fillStyle=wood?'#b58758':'#ebc894';
      g.fillRect(-w/2,-1,w,1);
      g.restore();
    }
    g.restore();
  }

  function castShadow(ctx,obj,sun) {
    const {sx,sy,image}=obj;
    ctx.globalAlpha=sun.opacity*obj.brightness;
    if(image.shadow) {
      ctx.setTransform(1,0,-sun.x,-sun.y,sx,sy);
      ctx.drawImage(image.shadow,-anchor,-anchor);
      ctx.resetTransform();
    } else if(image.footprint) {
      const {corners,h,shade}=image.footprint;
      const dx=h*sun.x,dy=h*sun.y;
      // Sweep only edges facing away from the sun. Fill the whole shadow
      // once to leave no seam where two walls meet.
      ctx.fillStyle=shade;
      ctx.beginPath();
      for(let k=0;k<4;k++) {
        const [a,b]=corners[k], [c,d]=corners[(k+1)%4];
        if((c-a)*dy >= (d-b)*dx) continue;
        ctx.moveTo(sx+a,sy+b);
        ctx.lineTo(sx+c,sy+d);
        ctx.lineTo(sx+c+dx,sy+d+dy);
        ctx.lineTo(sx+a+dx,sy+b+dy);
        ctx.closePath();
      }
      ctx.fill();
    }
  }

  function draw(ctx,state,winter,portrait,fxTick,live) {
    walls.length=0;
    if(!items.length) return;
    visible.length=0;
    const {width,height}=ctx.canvas;
    const soldier=phase==='setup' && selection.length===1?selection[0]:phase==='paused'?Camera.target:null;
    for(const obj of active) obj.occupants.length=0;
    for(const a of actors) {
      a.occluded=false;
      if(!a.shelter || state[a.i+2]<=0) continue;
      if(state[a.shelter]===3 && state[quartersAt+4*a.j+1]) a.occluded=true;
      active[(a.shelter-structuresAt)/structureStride].occupants.push(a);
    }
    ctx.save();
    // Project shadows onto the ground before painting any upright object.
    // Otherwise a foreground tree could lay its shadow across a roof.
    const sun=Lighting.sun(state);
    for(const obj of items) {
      const [u,v]=screenAt(obj.x,obj.y);
      const x=obj.sx=Math.round(u),y=obj.sy=Math.round(v);
      obj.lamps=null;
      if(x < -anchor || y < -anchor || x>width+anchor || y>height+anchor) continue;
      visible.push(obj);
      const p=obj.p, fallen=p && state[p+7]>0;
      const hp=p && state[p]!==5 ? state[p+5]/(state[p]===3?90:32) : 1;
      const stage=fallen?3:hp===1?0:hp>.46?1:2;
      obj.image=sprite(obj,winter,portrait,stage);
      obj.hp=hp;
      if(p && state[p]===3 && !fallen) conceal(obj,live);
    }
    // Work out which models are behind walls before fading any canopy
    // or ruins. Fading foliage can give away a completely hidden soldier.
    for(const obj of visible) {
      const p=obj.p;
      obj.brightness=p && (state[p]===3 || state[p+7]>0)?1:opacity(obj,live);
      if(!p && cityPlot(obj.kind)) {
        const edge=Math.max(Math.abs(obj.x)-fieldX,Math.abs(obj.y)-fieldY);
        obj.brightness*=Math.max(0,1-edge/540);
      }
      if(sun.opacity) castShadow(ctx,obj,sun);
    }
    visible.sort((a,b)=>a.sy-b.sy);
    for(const obj of visible) {
      const {sx:x,sy:y,p,hp,image}=obj;
      ctx.globalAlpha=obj.brightness;
      if(p && state[p+7]>0) {
        const age=fxTick-state[p+7];
        collapse(ctx,obj,winter,portrait,age);
        fragments(ctx,obj,winter,age,true);
        continue;
      }
      ctx.drawImage(image,x-anchor,y-anchor);
      if(image.lamps && state[36]) obj.lamps=image.lamps;
      if(obj.smoke) Ordnance.smoulder(ctx,x,y,obj.smoke);
      if(!p) continue;
      if(state[p]===3 && obj.occupants.length) garrison(ctx,obj,portrait,fxTick);
      if(hp<1) fragments(ctx,obj,winter,fxTick-state[p+6],false);
      if(soldier || hp<1 || phase==='paused') markers(ctx,obj,soldier,hp,fxTick);
    }
    ctx.restore();
  }
  function lights(ctx) {
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<visible.length;i++) {
      const obj=visible[i];
      if(!obj.lamps) continue;
      ctx.globalAlpha=state[36]*obj.brightness*.84;
      for(const lamp of obj.lamps) {
        const x=obj.sx+lamp.x,y=obj.sy+lamp.y;
        let visible=true;
        for(let k=i+1;k<visible.length;k++) {
          const next=visible[k];
          if(next.sy>y+100) break;
          if(next.kind!=='block' || Math.abs(x-next.sx)>52 || (next.p && !state[next.p+5])) continue;
          if(insideBlock(next,x-next.sx,y-next.sy)) { visible=false; break; }
        }
        if(visible) ctx.drawImage(lamp.spot,x-24,y-24);
      }
    }
    ctx.restore();
  }
  return {prepare,eligible,pick,windowAt,aperture,hiddenAt,draw,lights};
})();
