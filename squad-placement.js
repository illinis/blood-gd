'use strict';

// Coordinates are relative to the squad's centre. The first member
// leads the file. Mirroring both axes gives Red the same arrangement.
const SquadPlacement=(()=>{
  function pattern(list,shape) {
    const n=list.length;
    const gap=list.some(a=>largeUnit(a.kind))?40:32;
    const spread=i=>Math.ceil(i/2)*(i%2?1:-1);
    const slots=list.map((a,i)=>{
      if(shape==='line') return [0,spread(i)];
      if(shape==='column') return [i,0];
      if(shape==='wedge') return [Math.ceil(i/2),spread(i)*.75];
      const front=Math.ceil(n/2);
      return i<front?[0,spread(i)]:[1,i-front+(front===2?.5:-.5)];
    });
    const x=slots.reduce((sum,p)=>sum+p[0],0)/n;
    const y=slots.reduce((sum,p)=>sum+p[1],0)/n;
    return slots.map(([u,v])=>({x:(u-x)*gap,y:(v-y)*gap}));
  }

  // Test small corrections nearest first, keeping the entire formation
  // together when a single translation clears an obstruction.
  const shifts=[];
  for(let x=-48;x<=48;x+=6) for(let y=-48;y<=48;y+=6) {
    const d=x*x+y*y;
    if(d<=48*48) shifts.push({x,y,d});
  }
  shifts.sort((a,b)=>a.d-b.d);

  function plan(list,centerX,centerY,shape='loose') {
    const side=list[0]?.side;
    if(!list.length || list.length>5 || list.some(a=>a.side!==side) ||
       !Number.isFinite(centerX) || !Number.isFinite(centerY)) return null;
    const sign=side?1:-1, slots=pattern(list,shape);
    const xs=slots.map(p=>p.x), ys=slots.map(p=>p.y);
    const cx=clamp(sign*centerX,22-Math.min(...xs),fieldX-Math.max(...xs));
    const cy=clamp(sign*centerY,-fieldY-Math.min(...ys),fieldY-Math.max(...ys));

    // Index fixed neighbours once per preview. Each cell contains every
    // exclusion circle touching it, including cover with limited capacity.
    const cells=[];
    const col=x=>Math.floor((x+fieldX)/64);
    const row=y=>Math.floor((y+fieldY)/64)*64;
    function index(x,y,r,p=0,free=0) {
      const obstacle={x,y,r2:r*r,p,free};
      for(let b=row(y-r);b<=row(y+r);b+=64) {
        for(let i=b+col(x-r);i<=b+col(x+r);i++) (cells[i]??=[]).push(obstacle);
      }
    }
    for(const a of actors) if(a.side===side && !list.includes(a)) index(a.x,a.y,17);
    for(let n=0;n<state[54];n++) {
      const p=structuresAt+n*structureStride;
      if(state[p]!==5 && state[p+5]<=0) continue;
      let free=state[p+4]-state[p+8];
      // During a drag, the original occupied windows are still in Blood.
      for(const a of list) if(state[a.post]===n+1) free++;
      if(state[p+9] && state[p+9]!==side+1) free=0;
      index(state[p+1],state[p+2],state[p]===3?80:state[p+3],p,free);
    }

    function fit(u,v,flexible) {
      const result=[];
      for(let i=0;i<slots.length;i++) {
        const base=slots[i];
        search: for(const shift of shifts) {
          if(!flexible && shift.d) break;
          const x=Math.fround(sign*(u+base.x+shift.x));
          const y=Math.fround(sign*(v+base.y+shift.y));
          if(sign*x<22 || Math.abs(x)>fieldX || Math.abs(y)>fieldY) continue;
          if(result.some(a=>(x-a.x)**2+(y-a.y)**2<22**2)) continue;
          for(const b of cells[row(y)+col(x)] || []) {
            const distance=(x-b.x)**2+(y-b.y)**2;
            if(!b.p) {
              if(distance<b.r2) continue search;
            } else if(state[b.p]===3 ? Ashwick.insideWall(b.p,x,y,largeUnit(list[i].kind)?10:3) : distance<=b.r2) {
              if(!Scenery.eligible(list[i].kind,state[b.p])) continue search;
              const taken=result.filter(a=>state[b.p]===3 ? Ashwick.insideWall(b.p,a.x,a.y) : (a.x-b.x)**2+(a.y-b.y)**2<=b.r2).length;
              if(taken>=b.free) continue search;
            }
          }
          result.push({x,y});
          break;
        }
        if(result.length<=i) return null;
      }
      return result;
    }

    for(const {x,y,d} of shifts) {
      if(d>18*18) break;
      const group=fit(cx+x,cy+y,false);
      if(group) return group;
    }
    // Allow local adjustments around walls and occupied windows. A dense
    // column may require a new staging point outside the existing ranks.
    const nearby=fit(cx,cy,true);
    if(nearby) return nearby;
    for(let r=24;r<fieldX*2;r+=12) {
      const steps=Math.ceil(r*.52);
      for(let k=0;k<steps;k++) {
        const angle=k*2*Math.PI/steps;
        const group=fit(cx+r*Math.cos(angle),cy+r*Math.sin(angle),false);
        if(group) return group;
      }
    }
    return null;
  }
  return {plan};
})();
