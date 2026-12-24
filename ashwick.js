'use strict';

// Lay the streets out on two axes thirty degrees from the line of advance.
// The street renderer and the buildings share these ground coordinates on
// both cameras. The order is stable so a turn of the phone never swaps IDs.
const Ashwick=(()=>{
  const world=(u,v)=>[.8660254*u-.5*v,.5*u+.8660254*v];

  function populate(add) {
    // Transform the corners of the expanded battlefield into street
    // coordinates. Carry a few more blocks past the playable edge.
    const maxX=fieldX+540,maxY=fieldY+540;
    const cols=Math.ceil((.8660254*maxX+.5*maxY)/280);
    const rows=Math.ceil((.5*maxX+.8660254*maxY)/238);
    // Place opposite parcels together. The two sides see different
    // facades, but have the same distances to intact and bombed buildings.
    for(let col=-cols;col<cols;col++) for(let row=-rows;row<rows;row++) {
      for(const du of [85,195]) for(const dv of [71,167]) {
        const u=col*280+du,v=row*238+dv;
        const [x,y]=world(u,v).map(Math.round);
        if(x<=0 || x>maxX || Math.abs(y)>maxY) continue;
        // Decorative buildings beyond the boundary must not intrude
        // into the lanes where troops can actually move.
        const outside=Math.max(x-fieldX,Math.abs(y)-fieldY);
        if(outside>0 && outside<50) continue;
        const seed=Math.abs(col*53+row*31+du*7-dv*13);
        if(outside>240 && seed%31<(outside-240)*.1) continue;
        // Keep marshalling yards open where the default lines form up.
        const yard=x>=340 && x<=555 && Math.abs(y)<98;
        const ruined=!yard && ((u===85 && v===-167) || (u===195 && v===167) || seed%5===0);
        for(const side of [-1,1]) {
          const variant=((seed>>2)+col*3+row+(side>0?3:0))&7;
          if(!yard) add(ruined?'ruins':'block',x*side,y*side,variant,
            ruined && (seed%3===0 || v===-167) ? 11+variant*5 : 0);
        }
      }
    }
    // Utility poles along the kerbs, and a few stacks of supplies on
    // sheltered corners. The tram crossing in the middle stays clear.
    for(const side of [-1,1]) {
      for(let n=-7;n<=7;n++) {
        const [x,y]=world(n*280+140,side*34);
        add('pole',x,y,n%3===0?1:0);
      }
      for(const [u,v] of [[237,37],[42,202],[518,-202],[420,270],[700,33],
          [982,-435],[1080,-513],[1260,-31],[1554,-674],[1719,-200]]) {
        const [x,y]=world(side*u,side*v);
        add('stores',x,y,v<0?1:0);
      }
    }
  }

  // Half dimensions keyed by the same footprint codes used in walls.blood.
  const footprint={38:[39,31],42:[55.5,27.5],34:[41,30],33:[32,25.5],32:[34.5,20.5]};
  function insideWall(p,x,y,padding=0) {
    const dx=x-state[p+1],dy=y-state[p+2];
    const radius=state[p+3];
    const [u,v]=footprint[radius] ?? [radius,radius];
    return Math.abs(.8660254*dx+.5*dy)<=u+padding && Math.abs(.8660254*dy-.5*dx)<=v+padding;
  }

  // Keep occupied windows and soldiers on open ground in place. Move
  // overflow and armour to the nearest clear spot on their side. Index
  // walls and troop positions so each probe only checks nearby objects.
  function formUp() {
    if(!state[54]) return false;
    const walls=new Map(), troops=new Map();
    const key=(x,y)=>Math.floor(x/80)+64*Math.floor(y/80);
    function add(grid,x,y,r,item) {
      for(let row=Math.floor((y-r)/80);row<=Math.floor((y+r)/80);row++) {
        for(let col=Math.floor((x-r)/80);col<=Math.floor((x+r)/80);col++) {
          const id=row*64+col;
          if(!grid.has(id)) grid.set(id,[]);
          grid.get(id).push(item);
        }
      }
    }
    for(let n=0;n<state[54];n++) {
      const p=structuresAt+n*structureStride;
      if(state[p]===3 && state[p+5]>0) add(walls,state[p+1],state[p+2],80,p);
    }
    function blocked(x,y,padding) {
      return walls.get(key(x,y))?.some(p=>insideWall(p,x,y,padding));
    }
    const moving=[];
    for(const a of actors) {
      if(state[a.i+14]!==3 && blocked(a.x,a.y,largeUnit(a.kind)?10:3)) moving.push(a);
      else add(troops,a.x,a.y,22,a);
    }
    for(const a of moving) {
      const side=a.side?1:-1;
      search: for(let r=6;r<=600;r+=6) {
        const count=Math.max(12,Math.ceil(r*.9));
        for(let n=0;n<count;n++) {
          const angle=n*2*Math.PI/count;
          const x=a.x+side*r*Math.cos(angle),y=a.y+side*r*Math.sin(angle);
          if(x*side<22 || Math.abs(x)>fieldX || Math.abs(y)>fieldY || blocked(x,y,largeUnit(a.kind)?10:3)) continue;
          if(troops.get(key(x,y))?.some(b=>(b.x-x)**2+(b.y-y)**2<22*22)) continue;
          coord(a,x,y);
          break search;
        }
      }
      add(troops,a.x,a.y,22,a);
    }
    return moving.length>0;
  }
  return {populate,world,formUp,insideWall};
})();
