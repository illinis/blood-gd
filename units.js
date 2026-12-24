// Models use x forward, y across the shoulders, z up. Rasterize each pose
// once at game resolution. The depth buffer also lets weapons pass behind
// the rider and reappear in front as the arm swings.
const Troops = (() => {
  const size = 64, origin = 28, ground = 50;
  // Reuse the same iron, earth and hide ramps across the army. Most of
  // the colour belongs to the blue-grey and oxide-red field insignia.
  const iron=['c4c4b9','989e9c','646b70'], steel=['929899','6b7376','4a5057'];
  const hide=['8d755b','655440','473b33'], sand=['d5bb8f','a58a63','73583e'];
  const palette = {
    iron, steel, bright: ['f1e6ca','dcd5bf','a69e8a'], mail: ['65676a','3f454c','272d35'],
    wound: ['932637','6b1926','46151d'],
    black: ['343134','222226','15151a'], leather: hide, oak: sand, gold: sand,
    skin: ['e3c199','c4966c','976849'], mane: ['473b33','30272a','211b1e'],
    coat: hide, muzzle: sand, brass: sand,
    blue: ['96b5c4','527998','335675'], navy: ['405e75','2c4155','1c2d3f'],
    red: ['d58d74','ac513e','83372b'], wine: ['884035','62312a','442420'],
    slate: steel, fur: steel, olive: ['89856a','625e4d','474437'],
    sage: ['9ec6b4','578275','325650'], gilt:['f3d791','be9550','8e6335'],
    aether: ['daf7eb','a1dcdb','4c8d9e'], ember: ['fff5b9','ffb334','ef6020']
  };
  const poses = new Map();
  // Decode the shared palette once, in the byte order used by ImageData.
  for(const [name,ramp] of Object.entries(palette)) {
    palette[name]=ramp.map(hex=>{
      const rgb=parseInt(hex,16);
      return 0xff000000 | (rgb & 255)<<16 | (rgb & 65280) | rgb>>16;
    });
  }
  // Only the occupied rectangle of a pose reaches the canvas. Keeping its
  // offset from the feet also anchors mirrored sprites and projected shadows.
  function draw(ctx,image,x=0,y=0) {
    ctx.drawImage(image,x+image.left,y+image.top);
  }
  const yawFor = view => view === 0 ? 0.63 : view > 0 ? 1.22 : -0.52;
  const tilt = .46, up = Math.sqrt(1-tilt*tilt);
  const torchX=10, torchY=3, torchZ=26;
  // Ground and flame use the same projection as the brazier in the model.
  function torchOffset(view) {
    const c=Math.cos(yawFor(view)), s=Math.sin(yawFor(view));
    const x=Math.round(c*torchX+s*torchY), y=Math.round(tilt*(s*torchX-c*torchY));
    return {x,y,flame:y-Math.round(up*torchZ)};
  }

  // A wounded rider retains the uniform but leaves the horse to crawl.
  const ARM=1, LEG=2, HEAD=4;
  const colors=new Uint32Array(size*size), depths=new Float32Array(size*size);
  const normals=new Int8Array(size*size);
  function render(team, kind, gait, attack, view, wound, crawling, detached=0, cowering=false, dead=false, flight=-1, toss=0) {
    // Reuse the rasterizer's full-size scratch buffers for every pose.
    colors.fill(0);
    depths.fill(-Infinity);
    // Horizontal surface normals for side lighting. Zero is unpainted,
    // -1 and 1 are side faces, 2 is a horizontal face.
    normals.fill(0);
    let minX=size,minY=size,maxX=0,maxY=0;
    const yaw = yawFor(view);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const project = (x, y, z) => [
      origin + c*x + s*y, ground + tilt*(s*x - c*y) - up*z,
      up*(s*x - c*y) + tilt*z
    ];

    // A projected rectangle is a parallelogram. Its local coordinates also
    // interpolate the depth at each pixel center.
    function face(a, b, d, ink, normal) {
      const ux=b[0]-a[0], uy=b[1]-a[1], vx=d[0]-a[0], vy=d[1]-a[1];
      const det = ux*vy - vx*uy;
      if (Math.abs(det) < 0.001) return;
      const left=Math.max(0,Math.floor(a[0]+Math.min(ux,0)+Math.min(vx,0)));
      const right=Math.min(size,Math.ceil(a[0]+Math.max(ux,0)+Math.max(vx,0)));
      const top=Math.max(0,Math.floor(a[1]+Math.min(uy,0)+Math.min(vy,0)));
      const bottom=Math.min(size,Math.ceil(a[1]+Math.max(uy,0)+Math.max(vy,0)));
      for (let y=top; y<bottom; y++) for (let x=left; x<right; x++) {
        const dx=x+0.5-a[0], dy=y+0.5-a[1];
        const u=(dx*vy-dy*vx)/det, v=(dy*ux-dx*uy)/det;
        if (u < 0 || u > 1 || v < 0 || v > 1) continue;
        const z = a[2]+(b[2]-a[2])*u+(d[2]-a[2])*v;
        const p=y*size+x;
        if (z >= depths[p]) {
          depths[p]=z; colors[p]=ink; normals[p]=normal;
          minX=Math.min(x,minX); maxX=Math.max(x,maxX);
          minY=Math.min(y,minY); maxY=Math.max(y,maxY);
        }
      }
    }

    const cloth = team ? 'red' : 'blue', trim = team ? 'wine' : 'navy';
    const dragoon = kind === 5, mounted = kind === 2 || dragoon;
    const gunner = kind === 3 || dragoon, archer = kind === 1, crossbow = kind === 4;
    const mage=kind===6 || kind===9;
    const lostArm=wound&ARM, lostLeg=wound&LEG, lostHead=wound&HEAD;
    const pants=mounted?'leather':mage?trim:'olive';
    const bob = gait === 2 || gait === 4 ? 1 : 0;
    const stride = gait === 1 ? 1.5 : gait === 3 ? -1.5 : 0;
    let ox = 0, oy = 0, oz = 0, scale = 1, rotatedBox;

    // Width, breadth and height are measured from the lower corner.
    function box(x, y, z, w, b, h, paint) {
      const x0=ox+x*scale, x1=x0+w*scale, near=oy+y*scale, far=near+b*scale;
      const floor=oz+z*scale, top=floor+h*scale;
      if (rotatedBox) return rotatedBox(x0,near,floor,x1,far,top,palette[paint]);
      const front=s>0?x1:x0;
      const [light,mid,shade] = palette[paint];
      const a=project(x0,near,top), u=project(x1,near,top), v=project(x0,far,top);
      face(a,u,v,light,2);
      face(a,u,project(x0,near,floor),shade,s>0?-1:1);
      face(project(front,near,top),project(front,far,top),project(front,near,floor),mid,s>0?1:-1);
    }

    function horse() {
      const hide = dragoon ? 'fur' : 'coat';
      for (const x of [-6,4]) for (const y of [-4,1]) {
        const step = x + stride * (y < 0 ? 1 : -1) * (x < 0 ? -1 : 1);
        box(step,y,0,3,3,2,'black');
        box(step,y,2,2.5,2.5,5+bob,hide);
      }
      oz = bob;
      box(-11,-1.5,5,3,3,5,'mane');
      box(-13,-1.5,3+stride*.5,3,3,4,'mane');
      box(-8,-4,5,16,8,7,hide);
      // Saddle blanket, followed by the neck, eyes and bridle.
      box(-7,-4.5,6,12,9,6,trim);
      box(-7,-4.7,7,12,9.4,4,cloth);
      box(-6,-3.5,11,10,7,2,'leather');
      box(4,-3.5,8,5,7,7,hide);
      box(4,-2,12,3,4,5,'mane');
      box(6,-3,12,7,6,6,hide);
      box(11,-2.5,11,4,5,3,dragoon?'mail':'muzzle');
      box(14.8,-2,12,0.5,1,1,'black');
      box(7,-2.6,17,2,1.5,3,hide);
      box(7,1,17,2,1.5,3,hide);
      box(9.8,-3.2,15,2,6.4,2,'black');
      box(10.6,-3.4,15.8,1,6.8,1,'bright');
      box(12,-1,13,1.2,2,5,'iron');
      box(8,-3.3,12,1.3,6.6,6,'leather');
      box(12,-2.8,11,1.1,5.6,3,'mane');
      ox=-1; oz+=7; scale=0.92;
    }

    function uniform() {
      if (mounted) horse();
      for (let leg=0; leg<2; leg++) {
        const x=mounted ? 0 : (leg ? stride : -stride);
        const y=mounted ? (leg ? 3.5 : -6.5) : (leg ? 0.5 : -3.5);
        if (leg===0 && lostLeg) {
          box(-1.5,y,3+bob,3,3,1.5,'wound');
          continue;
        }
        box(x-1.6,y,0,4,3,2.6,'black');
        box(x-1.6,y,1.5,3,3,3.6+bob,pants);
      }
      if (!mounted) oz+=bob;
      if (attack && kind!==12) ox+=gunner?-0.7:1.3;
      box(-3,-3.6,4,6,7.2,6,trim);
      box(-3,-3.8,5,6.2,7.6,5,cloth);
      box(-3,-4,6,6.5,8,1.4,'leather');
      box(-4,-3.5,4,1.4,7,7,cloth);
      if (lostLeg) box(-3,-4,3,3,1,2,'wound');
      if (lostArm) {
        box(0,3,7,3,2,4,trim);
        box(-1,-4,9,4,1,2,'wound');
      } else {
        box(0,-4.5,7,3,9,3,trim);
        box(-1,-5,9,4,10,2,cloth);
      }
    }

    function faceMask() {
      box(-3.5,-4,10,7.5,8,7.6,'black');
      // Recessed eyes in the shadow of the brim.
      box(3.7,-3.5,11,1.1,7,5,gunner?'black':'skin');
      for (const y of [-2.6,.8]) {
        box(4.2,y,13.2,1.1,1.8,2,gunner?'gold':'black');
      }
      box(2.5,-4,10,2.7,8,2.8,gunner?'mail':trim);
      if (gunner) box(4.9,-1.5,10,2,3,2.8,'black');
    }

    function helmet() {
      faceMask();
      // Rolled steel rim, a dark lower lip and a shallow domed crown.
      const steel = gunner ? 'olive' : 'steel';
      oz+=1.5;
      box(-5.6,-5.7,14.7,11.6,11.4,1,'black');
      box(-6,-5,15.4,12.6,10,1,steel);
      box(-5,-6,15.4,10,12,1,steel);
      box(-4.6,-4.7,16,9.5,9.4,2.7,gunner?'olive':'mail');
      box(-3.7,-3.8,18,7.6,7.6,2,steel);
      box(-2.5,-2.5,19.6,5,5,1,steel);
      box(-5,-1.4,18.2,10,2.8,1,trim);
      box(-4,-1.4,19.5,8,2.8,1.2,cloth);
      box(4.8,-1.4,16,1,2.8,2.8,cloth);
      if (mounted && !dragoon) {
        // A horsehair crest and pennon mark a lancer at a glance.
        box(-5,-1.7,20,7,3.4,3,cloth);
        box(-7,-1.5,18,3,3,4,trim);
        box(-8.5,-1.3,17,2.2,2.6,3,cloth);
      }
      oz-=1.5;
    }

    function hood() {
      box(-5,-5,10,9,10,8,trim);
      box(-4.5,-4.5,12,9,9,7,cloth);
      box(-4,-3.6,18,7,7.2,2,cloth);
      box(-5,-2,17,3,4,2,trim);
      box(3.5,-4,11,1,8,6,'black');
      faceMask();
      if (crossbow) {
        // Armoured leather coif, steel brow plate, horizontal visor slit.
        box(-5,-5.2,14,10,10.4,3,'leather');
        box(-3,-4.4,17,6,8.8,3,'leather');
        box(4,-4.5,12,1.5,9,4,'black');
        box(4.4,-5,14.5,1.8,10,2,'steel');
        box(4.6,-4,10,1,8,3,'mail');
        box(-1,-5.5,14,1.5,1,2,'brass');
      }
    }

    // The throwing hand opens above the shoulder, follows through and
    // folds back towards the belt. The other hand carries the weapon.
    function release() {
      oy=0;
      const shoulder=1.08-.54*(toss-1);
      const elbow=shoulder+.22+.82*Math.max(0,toss-3);
      let x=1,z=10;
      for(let n=0;n<6;n++) {
        const angle=n<3?shoulder:elbow;
        x+=1.68*Math.cos(angle);
        z+=1.68*Math.sin(angle);
        box(x-1.5,-7,z-1.5,3,3,3,n<3?cloth:n<5?'leather':'skin');
      }
    }

    function bow() {
      // Quiver with three fletched shafts, and the bow in the near hand.
      box(-6.8,-3,6,3,4.5,8,'leather');
      for (let n=0;n<3;n++) {
        box(-7,-3+n*1.5,12,1,1,5+n%2,'oak');
        box(-7.5,-3+n*1.5,16+n%2,1.5,1,2,'bright');
      }
      if (lostArm || toss) oy=7;
      box(1,-5,7,4,2,2,'leather');
      box(4,-4.5,8,7,2.5,2,'skin');
      for (let h=-7;h<=7;h++) {
        const curve=Math.round(h*h/11);
        box(12-curve,-4,10+h,1.6,1.3,1.5,'oak');
        box(attack ? 8 : 3+Math.abs(h)*.7,-3.3,10+h,.8,.8,1.1,'iron');
      }
      if (!attack) {
        box(1,-4.2,10,14,.8,1,'leather');
        box(14,-4.4,9.5,2,1,1.8,'iron');
      }
    }

    function arbalest() {
      if (lostArm || toss) oy=7;
      box(1,-5,7,4,2.5,2.3,'leather');
      box(4,-4,8,5,2,2,'muzzle');
      box(3,-4,9,11,3,2,'oak');
      box(5,-4.1,9,2,3.2,2.2,'brass');
      for(let n=-8;n<=8;n++) {
        box(12-n*n*.06,-3+n,10.5,2,1.6,2,'steel');
        box(attack ? 8 : 4+Math.abs(n)*.5,-2.5+n,11.5,.8,1.5,.8,'bright');
      }
      if (!attack) {
        box(3,-3,11,12,1,1,'brass');
        box(14,-3.5,10.8,3,2,1.5,'iron');
      }
    }

    function rifle() {
      // Canvas haversack with a rolled blanket and brass clasp.
      box(-6.5,-4,5,3.5,8,7,trim);
      box(-7,-4.2,10,3,8.4,2,cloth);
      box(-7,-4.6,12,3,9.2,2.6,'muzzle');
      if (lostArm || toss) oy=7;
      box(-2,-5.7,6,5,3,5,cloth);
      box(3,-5,8,5,2,2,'muzzle');
      // Lower from a diagonal carry to the aim line. The longer barrel,
      // front sight and bayonet stay clear of the horse's head.
      const offset = dragoon?3:0;
      const z=attack?11:8;
      const rise=attack ? 0 : (dragoon ? .82 : .87);
      for(let n=0;n<19+offset;n++) {
        const wooden=n<12, height=n<5?3:wooden?2:1.4;
        box(n,-4.5,z+n*rise,1.7,wooden?2:1.5,height,
          wooden?'leather':'mail');
        if(n>6) box(n,-4.4,z+n*rise+height,1.5,1.2,.7,'steel');
      }
      box(17+offset,-4.5,z+(17+offset)*rise,1.2,2,3,'black');
      if (attack) {
        box(20+offset,-5,11,5,3,1.7,'ember');
        box(21+offset,-4,10,2,1,4,'bright');
      }
    }

    function guard() {
      box(0,3,7,6,3,3,'steel');
      box(4,2,7,3,3,3,'leather');
      if (mounted) {
        for (let n=0;n<22;n++) {
          const h=attack ? 0 : n*.97;
          box(4+n,2,8+h,2,1.5,1.5,n>=18?'iron':'oak');
        }
        if (!attack) {
          box(13,2,23,7,1,3.5,cloth);
          box(11,2,23,3,1,1.8,trim);
        }
      } else {
        for (let n=0;n<12;n++) {
          const x=6+(attack?n:n*.58), z=9+(attack?0:n);
          box(x,2,z,2,2,1.8,'iron');
          box(x+1,1.9,z,1,1,1.4,'bright');
        }
        if (attack) box(7,2,7,1.5,2,6,'brass');
        else box(4.6,1.7,10,5.5,2,1.5,'brass');
      }
      if (lostArm) return;
      // Trench shield with a steel rim and the unit's chevron.
      if(toss) {
        box(-6,-4,3,2,8,10,'steel');
        box(-6.3,-3,4,1,6,8,cloth);
        return;
      }
      ox-=.8;
      box(-1,-5,7,4,2,3,'steel');
      box(-3,-6,4,10,1.6,9,'steel');
      box(-2,-6,3,8,1.6,3,'mail');
      box(-2,-6.3,5.5,8,.8,6.6,cloth);
      box(-1,-6.3,4.5,6,.8,2,trim);
      box(1,-6.6,5,2,.8,7,'iron');
      ox+=.8;
    }

    function torchbearer() {
      // A heavy mantle, fighting knife and a caged oil torch held high.
      box(-5,-4,2,3,8,9,trim);
      box(-5.5,-4.5,9,7,9,3,cloth);
      if (!lostArm && !toss) {
        box(0,-5,7,6,3,3,'leather');
        box(5,-5,6,2,3,4,'black');
        if (attack) box(7,-4.5,8,9,1.5,2,'iron');
        else box(6,-4.5,9,2,1.5,6,'iron');
      }
      box(1,2,8,6,3,3,cloth);
      box(6,2,9,5,3,4,'leather');
      const x=torchX,y=torchY;
      box(x-1,y-1,4,2,2,17,'oak');
      box(x-2,y-2,18,4,4,5,'black');
      box(x-3,y-3,21,6,6,2,'iron');
      box(x-2,y-2,23,4,4,5,'ember');
      box(x-2,y-1,27,2,2,4,'ember');
    }

    function serviceCap() {
      faceMask();
      box(3,-4,10,2.5,8,1.8,'steel');
      box(-4.5,-4.5,15,9.5,9,3,trim);
      box(-5,-5,16,10,10,1,'gilt');
      box(-4.5,-5.5,17,10.5,11,3,cloth);
      box(-5,-6,19,12,12,2,'mail');
      box(-4,-5,21,10,10,1,trim);
      box(5,-4.5,15,4,9,1,'black');
      box(5,-1.5,16,2,3,3,'gilt');
      box(6,-1,17,1.8,2,1.5,'bright');
    }

    function medicHelmet() {
      faceMask();
      box(-5,-5,15,12,10,1.5,'mail');
      box(-5.5,-5,16,11,10,2,'sage');
      box(-5,-4.7,17,10,9.4,3,'bright');
      box(-4,-4,19,8,8,2,'bright');
      box(-1,-4,21,2,8,1,'sage');
      box(-4,-1,21,8,2,1,'sage');
      box(-1,-5,17,2,1,4,'sage');
    }

    // The standard stays on a back harness so losing an arm does not
    // remove the commander's silhouette, even viewed from behind.
    function support() {
      if (kind===18) {
        box(-6,-4,4,4,8,8,'olive');
        for (const y of [-3,0,3]) box(-6,y-1,9,2,2,6,'brass');
        const shoulder=gait && !attack;
        if (!shoulder) {
          box(4,-5,-bob,10,9,1.6,'mail');
          for (const side of [-1,1]) for (let n=0;n<5;n++) {
            box(12-n*.3,side*(5-n*.7)-1,n*1.6-bob,2,2,2,'steel');
          }
        }
        for (let n=0;n<11;n++) {
          const x=shoulder ? -8+n*1.65 : 5+n*.64;
          const z=shoulder ? 8+n*.65 : 1+n*1.32-bob;
          const y=shoulder ? -7 : -2;
          const ring=n===1 || n===5 || n===10;
          const extra=ring ? .7 : 0;
          box(x-extra,y-extra,z,4+2*extra,4+2*extra,2.1,ring?'steel':'mail');
          if (n===10) {
            box(x+.6,y+.6,z+2,3,3,.5,'black');
            if (attack) box(x+1,y+.5,z+2,2.5,3,4,'ember');
          }
        }
        if (!lostArm) box(0,-5,6,7,2,3,'leather');
        box(1,2,7,6,3,3,trim);
        return;
      }
      if (kind===17) {
        box(-4,-4,2,3,8,7,trim);
        box(-5,-3,5,2,2,31,'oak');
        box(-5.5,-3.5,34,3,3,3,'gilt');
        for (let n=0;n<6;n++) {
          const z=24+Math.round(Math.sin(gait+n*.7));
          box(-7-n*2,-3,z+n*.5,2.1,1.5,10-n*.5,cloth);
          box(-7-n*2,-3.3,z+9,2.1,2,1,'gilt');
          if (n>=1 && n<=4) box(-7-n*2,-3.4,z+4+Math.abs(3-n),2.1,2,2,'bright');
        }
        for (const side of [-1,1]) {
          if (side<0 && lostArm) continue;
          box(-2,side*4.8-1.6,10,6,3.2,2,'gilt');
          box(-1,side*5-1,7,2,2,4,'gilt');
        }
      } else {
        box(-7,-4.5,4,4,9,9,'sage');
        box(-7.4,-4,8,1,8,2,'bright');
        box(-7.4,-1,5,1,2,8,'bright');
        box(-7,-5,12,4,10,2,'bright');
        if (!lostArm) box(-1,-5.7,7,4,2,3,'bright');
      }
      const y=lostArm?3:-4.5;
      box(1,y,7,6,2.4,3,trim);
      box(6,y,7,2.5,2.4,3,'leather');
      box(7,y,8,2,2,4,'black');
      box(7,y,10,attack?9:6,2,2.5,'steel');
      if (attack) box(16,y,10,4,2.5,2.5,'ember');
    }

    // The head is a submodel shared by upright, prone and detached poses.
    function head() {
      if (mage) {
        const fire=kind===9, glow=fire?'ember':'aether';
        box(-4,-4,11,8,8,6,'black');
        for (const y of [-2.8,1.2]) box(4,y,13,1,1.7,1.5,glow);
        box(1,-3.5,10,3.5,7,2,'mail');
        if (fire) {
          box(-5,-4.5,12,7,9,6,trim);
          box(-4,-4,16,9,8,3,cloth);
          box(-4.5,-4.5,17,9,9,1,'brass');
          for (const x of [-3,0,3]) {
            box(x,-1.5,18,2,3,3,'ember');
            box(x-1,-1,20,2,2,x===0?4:2,'gold');
          }
        } else {
          box(-6,-6,16,12,12,2,'mail');
          box(-5,-4,18,8,8,3,cloth);
          box(-5,-4.1,18,8,8.2,1,'brass');
          box(-6,-3,21,6,6,2,trim);
          box(-8,-2,23,5,4,2,cloth);
          box(-10,-1,24,3,2,2,'steel');
          box(-1,-4.5,18,2,1,2,glow);
        }
      } else if (kind===17) serviceCap();
      else if (kind===19) medicHelmet();
      else if (archer || crossbow) hood();
      else helmet();
    }

    function prone() {
      // Plant one elbow, reach with the other, then draw the opposite
      // knee up under the hip. All poses are built flat on the ground.
      const lift=bob*.7, pull=(gait===2?1:gait===4?-1:0);
      for (const side of [-1,1]) {
        const bend=side*stride;
        if (side<0 && lostLeg) {
          box(-7,-4,1,3,3,2,'leather');
          box(-8,-4,1,1,3,2,'wound');
        } else {
          const knee=-9+bend, spread=side*(2.3+Math.max(bend,0));
          box(knee,spread-1.5,.6,-4-knee,3,3,pants);
          box(knee-4,spread-1.5,.1,5,3,2.3,'leather');
          box(knee-6,spread-1.5,.1,3,3,3,'black');
        }
        if (side<0 && lostArm) {
          box(0,-5,1.5+lift,3,2,2,trim);
          box(1,-5.5,1.5+lift,2,1,2,'wound');
        } else {
          const elbow=5-bend*2;
          const y=side*(6.5+bend*.6);
          box(0,side*4-1.5,1+lift,4,3,3,cloth);
          box(1,y-1.5,.2,elbow+1,3,2.8,trim);
          box(elbow,y-1.5,.1,6,3,2,'leather');
          box(elbow+5,y-1.5,.1,3,3,1.8,mage?'brass':'muzzle');
        }
      }
      box(-6,-3.5,.6,10,7,3.6+lift,trim);
      box(-5,-3.5,2,9,7,2.7+lift,cloth);
      box(-4,-3.7,.6,2,7.4,4.5+lift,'leather');
      box(-4,0,4.8+lift,2,1.3,.8,'brass');
      if (gunner) box(-3,-2.8,4.4+lift,4,5.6,1.6,'olive');
      if (lostHead) {
        box(4,-1.5,1,1.4,3,2.4,'wound');
      } else {
        scale=mage ? .65 : .74;
        ox=6+pull*.55;
        oz=.2+lift-10*scale;
        head();
      }
    }

    // Drop to one knee, hunch into the shoulders and shield the helmet.
    // Mounted riders bend forward over the saddle instead.
    function duck() {
      if (mounted) horse();
      else oz=-4;
      if (!lostLeg) {
        box(-7,-4,4,9,3,2,pants);
        box(-8,-4,4,3,3,3,'black');
      }
      box(-2,1,5,8,3,3,pants);
      box(3,1,4,5,3,1.8,'black');
      box(-4,-4,5,8,8,4,trim);
      box(-2,-4.5,7,8,9,4,cloth);
      if (!lostArm) {
        box(-2,-6,8,6,2.5,3,trim);
        box(2,-6,9,2.5,2.5,5,'leather');
      } else box(-1,-5,9,3,2,2,'wound');
      box(1,3,8,6,3,3,trim);
      if (kind===12) {
        box(6,2,7,5,3,4,'leather');
        box(torchX-1,torchY-1,4,2,2,15,'oak');
        box(torchX-2,torchY-2,16,4,4,5,'black');
        box(torchX-3,torchY-3,19,6,6,2,'iron');
        box(torchX-2,torchY-2,21,4,4,5,'ember');
      }
      ox+=3.5;
      oz-=2.5;
      head();
    }

    // Each collapsed pose has its own ground contacts. Fallen cavalry lie
    // beside the mount, and a missing limb stays absent in the final pose.
    function remains() {
      if ([7,8,10,11,13,14,15,16].includes(kind)) {
        drawWreck({kind,box,trim});
        return;
      }
      if (mounted) {
        const hide=dragoon?'fur':'coat';
        box(-11,2,.3,19,8,6,hide);
        box(-6,2,1,10,9,6,trim);
        box(-6,6,6,10,2,1,'leather');
        for (const x of [-8,4]) {
          box(x,7,0,3,8,3,hide);
          box(x-2,13,0,4,3,2,'black');
        }
        box(6,4,1,8,6,4,hide);
        box(12,3,1,5,5,4,'leather');
        box(-15,5,0,5,3,3,'mane');
        oy=-5;
      }
      const faceUp=view!==1;
      const bent=view===-1;
      for (const side of [-1,1]) {
        const y=side*2-1.5;
        if (side<0 && lostLeg) {
          box(-8,y,.1,4,3,2,pants);
          box(-9,y,.1,1,3,2,'wound');
        } else {
          const offset=bent && side>0 ? 3 : 0;
          box(-11+offset,y,.2,7-offset,3,2.5,pants);
          box(-15+offset,y+side*1.4,.2,6,3,2,pants);
          box(-16+offset,y+side*2,.1,3,3,3,'black');
        }
        if (side<0 && lostArm) {
          box(1,-5,.3,2,2,1.5,'wound');
          continue;
        }
        const raised=faceUp && side<0;
        const armY=side*(raised?7:6)-1.4;
        box(0,side*4-1.5,.1,3,3,2.8,trim);
        box(raised?1:-4,armY,.2,6,2.8,2,'leather');
        box(raised?6:-6,armY,.1,3,2.6,2,'muzzle');
      }
      box(-6,-3.5,.1,11,7,3.3,trim);
      box(-5,-3.4,3,9,6.8,1.5,cloth);
      box(-4,-3.7,.2,2,7.4,4.6,'leather');
      if (faceUp) {
        box(-4,-1,4.7,2,2,1,'brass');
        box(1,-2,4,2,3,1,'wound');
      } else box(-2,-3,4,5,6,1.2,'olive');
      // A few distinctive pieces of equipment at the body's side.
      if (kind===17) {
        box(-16,7,.1,25,1,1,'oak');
        box(-15,7.5,.1,10,6,1,trim);
        box(-14,8,.8,2,5,.8,'gilt');
      } else if (kind===18) {
        box(-6,8,.1,15,4,3,'mail');
        box(7,7.5,.1,2,5,4,'steel');
      } else if (kind===12 || gunner || archer || crossbow) {
        box(-9,8,.1,13,2,1.3,'leather');
        box(3,8,.1,kind===12?4:7,2,2,'mail');
      }
      if (lostHead) box(4,-2,.2,2,4,3,'wound');
      else {
        scale=mage ? .58 : .64;
        ox=7;
        oy+=faceUp ? -1.4 : 1;
        oz=.1-10*scale;
        head();
      }
    }

    // Rotate the model about its centre of mass. The visible faces and
    // lighting change as the helmet, torso and loose limbs turn in flight.
    function tumble() {
      const prone=flight>=16, t=(flight%16)/15;
      const pitch=Math.PI*(prone?2*t-.5:1.5*t);
      const roll=1.35*Math.sin(Math.PI*t);
      const sp=Math.sin(pitch),cp=Math.cos(pitch),sr=Math.sin(roll),cr=Math.cos(roll);
      const point=(x,y,z)=>{
        const u=x*cr-y*sr, v=x*sr+y*cr;
        return project(cp*u+sp*(z-9),v,9-sp*u+cp*(z-9));
      };
      const centre=point(0,0,9);
      const axes=[point(1,0,9),point(0,1,9),point(0,0,10)];
      const near=axes.map(p=>p[2]>=centre[2]);
      const tones=axes.map((p,i)=>{
        const sign=near[i]?1:-1;
        const z=tilt*(p[2]-centre[2])-up*(p[1]-centre[1]);
        return z*sign>.52 ? 0 : (p[0]-centre[0])*sign>0 && z*sign>-.4 ? 1 : 2;
      });
      rotatedBox=(x,y,z,X,Y,Z,colours)=>{
        if(!near[0]) [x,X]=[X,x];
        if(!near[1]) [y,Y]=[Y,y];
        if(!near[2]) [z,Z]=[Z,z];
        const a=point(x,y,z),b=point(X,y,z),d=point(x,Y,z),e=point(x,y,Z);
        face(a,d,e,colours[tones[0]],1);
        face(a,b,e,colours[tones[1]],-1);
        face(a,b,d,colours[tones[2]],2);
      };
      box(-3,-4,4,6,8,7,cloth);
      box(-3.1,-4.2,5,6.2,8.4,1.5,'leather');
      if(gunner) box(-5,-3,6,3,6,6,'olive');
      if(lostHead) box(-1.5,-1.5,10,3,3,2,'wound');
      else head();

      // The elbows and knees trail the trunk and fold back on descent.
      function segment(x,y,z,angle,length,colour,spread=0) {
        const dx=Math.cos(angle)*length, dz=Math.sin(angle)*length;
        for(let n=0;n<=3;n++) box(x+dx*n/3-1.5,y+spread*n/3-1.5,z+dz*n/3-1.5,3,3,3,colour);
        return [x+dx,z+dz];
      }
      for(const side of [-1,1]) {
        const lag=Math.sin(t*6+side*1.2);
        if(side<0 && lostArm) box(-1,-5,8,3,2,2,'wound');
        else {
          const arm=lag*.98+.58*roll-.55,spread=side*(.85+roll*1.8);
          const [x,z]=segment(0,side*5,9,arm,4,trim,spread);
          segment(x,side*5+spread,z,arm+.82,4,'leather',spread*.66);
        }
        if(side<0 && lostLeg) box(-1,-3,3,3,3,2,'wound');
        else {
          const hip=-1.35-lag*.81+.35*roll;
          const [x,z]=segment(0,side*2,4,hip,4,pants,side*roll);
          const [u,v]=segment(x,side*(2+roll),z,hip-.45-roll*.5,4,pants,side);
          box(u-1.5,side*(3+roll)-1.5,v-1.5,4,3,3,'black');
        }
      }
    }

    function detachedPart() {
      if (detached===HEAD) head();
      else if (detached===LEG) {
        box(-1.6,-1.5,0,4,3,2.6,'black');
        box(-1.6,-1.5,1.5,3,3,4,pants);
        box(-1,-1,5.4,2,2,1,'wound');
      } else {
        box(-4,-1.5,2,4,3,3,cloth);
        box(-1,-1.5,2,3.5,3,2.5,'leather');
        box(2,-1.5,2,2.5,3,2.5,mage?'brass':'muzzle');
        box(-5,-1,2.5,1,2,2,'wound');
      }
    }

    if (flight>=0) tumble();
    else if (dead) remains();
    else if (detached) detachedPart();
    else if (crawling) prone();
    else if (cowering) duck();
    else if (kind>=6 && kind<=16 && kind!==12 && !(mage && (wound || toss))) {
      drawSpecial({kind,box,gait,attack,view,cloth,trim,bob,stride});
    } else {
      uniform();
      if (lostHead) box(-1.5,-1.5,10.5,3,3,1.5,'wound');
      else head();
      if (mage) {
        box(-4,-3.5,3,7.5,7,3.5,trim);
        box(1,2,8,8,2.5,2.5,'leather');
        box(8,2,2,2,2,17,'oak');
        box(7,1,18,4,4,2,'brass');
        box(7,1,20,4,4,4,kind===9?'ember':'aether');
        if (!lostArm && !toss) box(1,-5,7,5,2.5,3,'brass');
      } else if (kind===12) torchbearer();
      else if (kind>=17) support();
      else if (archer) bow();
      else if (crossbow) arbalest();
      else if (gunner) rifle();
      else guard();
      if(toss) release();
    }

    // Allow one pixel for the inked outline around the visible faces.
    const left=Math.max(0,minX-1), top=Math.max(0,minY-1);
    const image=document.createElement('canvas');
    const w=image.width=Math.min(size,maxX+2)-left;
    const h=image.height=Math.min(size,maxY+2)-top;
    image.left=left-origin;
    image.top=top-ground;
    const ctx=image.getContext('2d',{willReadFrequently:true});
    const pixels=ctx.createImageData(w,h), output=new Uint32Array(pixels.data.buffer);
    // Keep compact source pixels for torchlight. No canvas readback when
    // a troop changes direction or is illuminated for the first time.
    if(!dead && !detached && flight<0) {
      image.pixels=pixels;
      image.normals=new Int8Array(w*h);
    }
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const p=(top+y)*size+left+x, q=y*w+x;
      const c=colors[p];
      if(!c) {
        if(colors[p-1] || colors[p+1] || colors[p-size] || colors[p+size]) output[q]=0xff281a1d;
      } else if(dead) {
        // Fade sunlit faces on the ground to distinguish the fallen.
        const r=12+Math.floor((c&255)*.49);
        const g=7+Math.floor(((c>>>8)&255)*.46);
        const b=9+Math.floor(((c>>>16)&255)*.46);
        output[q]=0xff000000 | b<<16 | g<<8 | r;
      } else {
        output[q]=c;
        if(image.normals) image.normals[q]=normals[p];
      }
    }
    ctx.putImageData(pixels,0,0);
    return image;
  }

  function pose(team, kind, gait=0, attack=false, view=0, wound=0, crawling=false, cowering=false, throwAge=-1) {
    if (kind===7 || kind===8 || kind===10 || kind===11 || (kind>=13 && kind<=16)) {
      wound=0;
      crawling=cowering=false;
    }
    if (wound&HEAD) gait=0;
    let toss=0;
    if(throwAge>=0 && throwAge<10 && !crawling && !(wound&(ARM|HEAD))) {
      toss=1+Math.floor(throwAge/2);
      gait=0;
      cowering=attack=false;
    }
    if (crawling || (wound&HEAD)) cowering=false;
    if (cowering) gait=0;
    if (crawling || cowering || (wound&HEAD)) attack=false;
    // Both feet meet at the same height twice per stride. Tracks, flags,
    // burrowers and prone head movements use the full four-frame cycle.
    if(gait===4 && !crawling && kind!==8 && kind!==14 && kind!==15 && kind!==17) gait=2;
    const key=team | (kind<<1) | (gait<<6) | (attack<<9) | ((view+1)<<10) |
      (wound<<12) | (crawling<<15) | (cowering<<16) | (toss<<17);
    let image=poses.get(key);
    if(!image) {
      if(poses.size>=1536) poses.delete(poses.keys().next().value);
      image=render(team,kind,gait,attack,view,wound,crawling,0,cowering,false,-1,toss);
      poses.set(key,image);
    }
    return image;
  }

  const bodies=new Map();
  function fallen(team,kind,view,wound) {
    const key=team | (kind<<1) | ((view+1)<<10) | (wound<<12);
    if (!bodies.has(key)) bodies.set(key,render(team,kind,0,false,view,wound,false,0,false,true));
    return bodies.get(key);
  }

  // A short strip of voxel poses is shared by simultaneous blasts.
  const tumbles=new Map();
  function thrown(team,kind,wound,progress,prone) {
    const frame=Math.round(progress*15)+(prone?16:0);
    const key=team | (kind<<1) | (wound<<6) | (frame<<9);
    if (!tumbles.has(key)) {
      if (tumbles.size>=512) tumbles.delete(tumbles.keys().next().value);
      tumbles.set(key,render(team,kind,0,false,0,wound,false,0,false,false,frame));
    }
    return tumbles.get(key);
  }

  const parts = new Map();
  function part(team, kind, bit) {
    const key=team | (kind<<1) | (bit<<6);
    if (parts.has(key)) return parts.get(key);
    const source=render(team,kind,0,false,0,0,false,bit);
    const {width:w,height:h}=source;
    const image=document.createElement('canvas');
    image.width=image.height=16;
    const ctx=image.getContext('2d');
    ctx.imageSmoothingEnabled=false;
    const scale=Math.min(1,16/Math.max(w,h));
    const width=Math.round(w*scale), height=Math.round(h*scale);
    ctx.drawImage(source,Math.floor((16-width)/2),Math.floor((16-height)/2),width,height);
    parts.set(key,image);
    return image;
  }

  function portrait(canvas, team, kind) {
    const ctx=canvas.getContext('2d');
    const image=pose(team,kind);
    const {width:w,height:h}=image;
    const zoom=.9*Math.min(canvas.width/w,canvas.height/h);
    ctx.save();
    ctx.resetTransform();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingEnabled=false;
    if (team) { ctx.translate(canvas.width,0); ctx.scale(-1,1); }
    ctx.drawImage(image,Math.round((canvas.width-w*zoom)/2),
      Math.round((canvas.height-h*zoom)/2),Math.round(w*zoom),Math.round(h*zoom));
    ctx.restore();
  }
  return {pose, fallen, thrown, part, portrait, torchOffset, draw};
})();
