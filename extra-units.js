// Interwar and world-war motor pool. The same chassis gives a wreck the
// silhouette, wheelbase and track width of the vehicle that was destroyed.
function drawVehicle({kind,box,cloth,trim,flash,gait=0,attack=false,wreck=false}) {
  const sides=[-1,1];
  const plate=trim==='wine'?'khaki':'field';
  const paint=wreck?'mail':plate;
  const band=wreck?'black':cloth;
  const bounce=gait===2 || gait===4 ? .5 : 0;

  function wheel(x,y,r,w) {
    box(x-r,y-w/2,r*.46,r*2,w,r*1.08,'black');
    box(x-r*.55,y-w/2,0,r*1.1,w,r*2,'black');
    box(x-r*.56,y-w/2-.2,r*.44,r*1.12,w+.4,r*1.12,'mail');
    const spin=(gait%4)*Math.PI/2;
    box(x-1+Math.cos(spin)*.8,y-w/2-.5,r-1+Math.sin(spin)*.8,2,w+1,2,'steel');
  }
  function track(x,y,len,w,high) {
    box(x+2,y-w/2,0,len-4,w,high,'black');
    box(x,y-w/2,2,len,w,high-3,'mail');
    box(x+1,y-w/2,1,len-2,w,high-3,'black');
    for(let k=3;k<len-1;k+=4) {
      box(x+k-1.5,y-w/2-.25,1,3,w+.5,high-3,'steel');
      box(x+k-1,y-w/2-.5,2,2,w+1,high-5,'mail');
    }
    for(let k=gait%4;k<len-1;k+=4) {
      box(x+k,y-w/2,high-1,1.7,w,1,'steel');
      box(x+k,y-w/2-.5,0,1.9,w+1,.8,'mail');
    }
    // Mudguards with a recognition stripe at each end.
    box(x-1,y-w/2-.4,high,len+2,w+.8,1.3,paint);
    for(const t of [x+1,x+len-4]) box(t,y-w/2-.5,high-.4,3,w+1,2,band);
  }
  function crew(x,y,z) {
    box(x-2,y-2.5,z,5,5,5,trim);
    box(x-2,y-2,z+4,5,4,3,'skin');
    box(x-2.5,y-3,z+6,6,6,1,'black');
    box(x-2,y-2.5,z+7,5,5,2,plate);
    box(x-1,y-2.5,z+8,2,5,1.2,cloth);
  }
  function gun(x,y,z,length,width,brake=false) {
    const end=x+length-(attack?2:0);
    box(x,y-width/2,z-width/2,end-x,width,width,'mail');
    box(x,y-width/2,z+width*.25,end-x,width,.8,'steel');
    box(x,y-width/2-.6,z-width/2-.6,4,width+1.2,width+1.2,paint);
    if(brake) {
      box(end-3,y-width/2-.6,z-width/2-.6,3,width+1.2,width+1.2,'black');
      box(end-2,y-width/2-.5,z+width/2+.4,1.5,width+1,.6,'steel');
    }
    if(attack) flash(end,y,z);
  }
  function burned(x,y,z) {
    box(x-6,y-4,z,11,8,2.5,'black');
    box(x-5,y-4,z+1,3,8,3,'mail');
    box(x-4,y-3,z+2,6,5,1,'black');
    box(x+3,y-3,z,2,6,4,'steel');
    box(x-1,y-5,z+1,3,2,1,'wound');
    box(x-6,y+3,z+1,8,2,4,'black');
  }
  // A motorcycle patrol with a gunner in a low sidecar.
  if(kind===7) {
    for(const x of [-7,7]) wheel(x,3,3.6,2.5);
    wheel(-1,-7,3.2,2);
    box(-8,1,4,15,4,3,paint);
    box(-9,1,6,7,4,2,'leather');
    box(-4,-6,3,8,9,2,'mail');
    box(-6,-6,4,12,6,3,paint);
    box(3,-6,6,4,6,2,band);
    if(wreck) {
      box(-7,-4,5,6,5,4,'black');
      box(4,0,4,8,2,1,'steel');
      return;
    }
    crew(-3,3,8+bounce);
    crew(-3,-3,6+bounce);
    box(-2,-5,9,6,4,2,trim);
    box(-2,.5,11,7,5,2,paint);
    box(4,0,6,1.8,6,6,'mail');
    box(6,2,8,2,2,2,'bright');
    box(-9,1,8,4,4,4,cloth);
    gun(1,-3,10+bounce,13,1.6);
    return;
  }

  // A six-wheel armoured car and a troop carrier share a louvred bonnet.
  if(kind===13 || kind===16) {
    const carrier=kind===16, back=carrier?-15:-12;
    box(back,-5,3,13-back,10,5,paint);
    for(const side of sides) {
      const y=side*6.5;
      if(carrier) track(back,y,17,3.8,6);
      else for(const x of [-9,-2]) wheel(x,y,3.8,3.5);
      wheel(9,y,4,3.5);
      box(back,y-2,7,14-back,4,1.4,paint);
      box(7,y-2,7.2,4,4,1.5,band);
      box(12,y-1,8,2,2,1.6,wreck?'black':'bright');
      box(back,y-1.2,8,4,2.4,3,'leather');
    }
    box(5,-4.5,7,9,9,4,paint);
    box(13.6,-3,6,1,6,4,'black');
    box(8,-4.5,11,2,9,.6,band);
    for(const y of [-2,0,2]) box(14,y,6,1,1,4,'steel');
    if(wreck) { burned(-4,0,7);return; }
    box(-6,-5.5,7,12,11,6,paint);
    box(5.7,-4,10,.75,8,1.4,'black');
    box(-4,-5.7,9,6,11.4,2,cloth);
    if(carrier) {
      box(back,-5.5,6,13,11,6,paint);
      box(back+1,-4.5,10,11,9,2.4,'black');
      for(const y of [-2.5,2.5]) crew(-10,y,10+bounce);
      box(-5,-6,13,11,12,1,'mail');
      box(-3,-5,14,4,10,1,cloth);
      box(3,-4,13,2,8,6,paint);
      box(-7,5,12,1,1,10,'mail');
      gun(2,0,17,15,1.6);
    } else {
      box(-9,-4,7,7,8,4,paint);
      box(-6,-4,13,9,8,4,trim);
      box(-5,-3,17,7,6,1.7,paint);
      box(-4,-2,18,4,4,1,cloth);
      gun(2,0,15+bounce,17,2);
    }
    return;
  }

  const heavy=kind===10, light=kind===11;
  const destroyer=kind===14, assault=kind===15;
  const len=heavy?32:light?21:27;
  const half=heavy?10:light?6:8;
  const high=light?6:heavy?8:7;
  const x=-len/2;
  box(x+1,1-half,3,len-2,half*2-2,high-1,'mail');
  for(const side of sides){
    const y=side*half;
    track(x,y,len,heavy?5:4,high);
    if(heavy || assault) {
      // Segmented side skirts hang down over the road wheels.
      for(let k=2;k<len-5;k+=6) {
        box(x+k,y+side*2.6-.65,3,5.5,1.3,high-1,k===8?band:paint);
        box(x+k+1,y+side*2.7-.7,high+.2,1.5,1.4,1,'iron');
      }
    }
    box(x-1,y*.63-1,6,3,2,5, 'mail');
  }
  const z=high+1+bounce;
  box(x+2,-half+.5,z-2,len-4,half*2-1,4,paint);
  box(x+4,-half+1,z+1,len-8,half*2-2,1.5,paint);
  for(let i=0;i<3;i++) box(x+2+i*1.6,-half+2,z+2,1,half*2-4,1,'mail');
  box(-x-4,-half+2,z,3,4,1.4,'black');
  for(const y of [-half+2,half-4]) box(-x-3,y,z+.6,2,2,1.7,wreck?'black':'bright');
  if(wreck) {
    burned(-1,0,z+1);
    box(0,-half+1,high-1,len*.75,2,2,'mail');
    return;
  }
  // Spare kit on the rear deck, a viewing slit in the glacis.
  box(x,-half+1,z+2,4,half-1,2.8,'khaki');
  box(x+1,-half+3,z+2,2,1.4,3.2,'leather');
  box(-x-2,-4,z-1,1,5,1.5,'black');
  if(!light)box(x+2,half-2,z+1,1,1,11,'mail');
  if(assault || destroyer) {
    // Low enclosed assault howitzer versus an open gun shield and long barrel.
    const d=destroyer?8:6;
    box(-7,-7,z+1,14,14,d,paint);
    box(-6,-7.2,z+3,5,14.4,2,cloth);
    if(destroyer) {
      box(-7,-5.5,z+5,11,11,4.5,'black');
      crew(-4,1,z+6);
      box(3,-7,z+7,3,14,4,paint);
    } else {
      box(-5,-5,z+6,10,10,2,paint);
      box(-3,0,z+8,5,5,1,'mail');
    }
    box(5,-4,z+1,4,8,d,trim);
    gun(8,0,z+(destroyer?6:4),destroyer?21:14,destroyer?3:4,true);
    return;
  }
  // Riveted light turret, stepped medium turret or a broad heavy turret.
  const r=light?4:heavy?7:6, base=z+2;
  box(-r,-r,base,2*r+1,2*r,4,trim);
  box(-r+.5,-r-.2,base+1,3,2*r+.4,3.2,cloth);
  box(-r+1,-r+1,base+4,r*2-1,r*2-2,2,paint);
  box(-r+2,-2,base+6,4,4,1.5,'mail');
  box(-r+2,-2,base+7,4,4,1,paint);
  box(-r+2,-1.4,base+8,4,1.8,.65,trim);
  box(r,1,base+1,4,1,1.5,'black');
  box(r-4,-r,base+2,2,1,1.5,'iron');
  if(heavy) {
    box(-8,-5,base,4,10,4,paint);
    box(-4,2,base+6,3,2,3,'mail');
    box(-5,2,base+8,11,1.5,1.4,'black');
  }
  gun(r,0,base+2,light?12:heavy?18:16,light?2:heavy?3.6:2.7,heavy);
}
