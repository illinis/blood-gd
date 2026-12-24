'use strict';

// Lay the streets out on two axes thirty degrees from the line of advance.
// The street renderer and the buildings share these ground coordinates on
// both cameras. The order is stable so a turn of the phone never swaps IDs.
const Ashwick=(()=>{
  const world=(u,v)=>[.8660254*u-.5*v,.5*u+.8660254*v];

  function populate(add) {
    // Place opposite parcels together. The two sides see different
    // facades, but have the same distances to intact and bombed buildings.
    for(let col=-5;col<=6;col++) for(let row=-7;row<=6;row++) {
      for(const du of [85,195]) for(const dv of [71,167]) {
        const u=col*280+du,v=row*238+dv;
        const [x,y]=world(u,v).map(Math.round);
        if(x<=0 || x>1440 || Math.abs(y)>950) continue;
        const seed=Math.abs(col*53+row*31+du*7-dv*13);
        // Keep marshalling yards open where the default lines form up.
        const yard=x>=235 && x<=410 && Math.abs(y)<80;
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
      for(let n=-3;n<=3;n++) {
        const [x,y]=world(n*280+140,side*34);
        add('pole',x,y,n%3===0?1:0);
      }
      for(const [u,v] of [[237,37],[42,202],[518,-202],[420,270],[700,33]]) {
        const [x,y]=world(side*u,side*v);
        add('stores',x,y,v<0?1:0);
      }
    }
  }

  // A regular formation can overlap several city blocks. Keep occupied
  // windows and the soldiers on open ground in place. Fit the overflow
  // and heavy units into nearby gaps in the streets, on their own side.
  function formUp() {
    const walls=[];
    for(let n=0;n<state[54];n++) {
      const p=structuresAt+n*structureStride;
      if(state[p]===3) walls.push({x:state[p+1],y:state[p+2],r:state[p+3]});
    }
    function indoors(x,y) {
      for(const w of walls) {
        const dx=x-w.x;
        if(Math.abs(dx)<=w.r && dx*dx+(y-w.y)**2<=w.r*w.r) return true;
      }
      return false;
    }
    const moving=[],fixed=[];
    for(const a of actors) {
      if(!state[a.post] && indoors(a.x,a.y)) moving.push(a);
      else fixed.push(a);
    }
    for(const a of moving) {
      const side=a.side?1:-1;
      search: for(let r=6;r<=300;r+=6) {
        const count=Math.max(12,Math.ceil(r*.65));
        for(let n=0;n<count;n++) {
          const angle=n*2*Math.PI/count;
          const x=a.x+side*r*Math.cos(angle),y=a.y+side*r*Math.sin(angle);
          if(x*side<22 || Math.abs(x)>fieldX || Math.abs(y)>fieldY || indoors(x,y)) continue;
          if(fixed.some(b=>Math.abs(b.x-x)<17 && (b.x-x)**2+(b.y-y)**2<289)) continue;
          coord(a,x,y);
          break search;
        }
      }
      fixed.push(a);
    }
    return moving.length>0;
  }
  return {populate,world,formUp};
})();
