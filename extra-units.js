// Ruined engines, inert stone and fallen beasts have low, broken silhouettes.
// Do not reuse a living pose here, since its eyes and power cores still glow.
function drawWreck({kind,box,trim}) {
  const sides=[-1,1];
  if (kind===7) {
    for (const end of sides) {
      box(end*6-2,-7,.1,4,7,2,'fur');
      box(end*6-4,-8,.1,4,3,2,'mail');
    }
    box(-10,-3,.2,18,7,5,'fur');
    box(-5,-3.5,1,8,8,5,trim);
    box(-16,1,.2,8,3,3,'mail');
    box(7,-5,.2,7,7,5,'fur');
    box(11,-6,.1,6,4,2,'steel');
    box(16,-6,.1,2,4,2,'black');
  } else if (kind===13) {
    for (const side of sides) {
      for (let n=-8;n<5;n+=4) {
        box(n,side*7-4,.2,2,8,1.5,'mail');
        box(n-2,side*10-1,.1,4,2,1.5,'black');
      }
      box(5,side*6-2,.2,8,4,2,trim);
      box(11,side*9-3,.1,8,6,3,'leather');
      box(18,side*9-3,.1,4,2,2,'iron');
    }
    box(-9,-5,.1,19,10,4,'black');
    for (let i=0;i<4;i++) box(i*4-9,-5,3,3.6,10,2,i===2?trim:'leather');
    for (let n=0;n<6;n++) box(-12-Math.sin(n*.6)*8,n*2-2,.1,4,4,3,'mane');
  } else if (kind===15) {
    for (let n=0;n<8;n++) {
      const x=-20+n*4,y=Math.sin(n*.65)*3;
      box(x,y-5,.2,5,10,5,'mane');
      box(x,y-6,.8,3,12,5,n===4?trim:'leather');
    }
    box(10,-9,.1,8,13,6,trim);
    box(15,-8,.1,5,11,4,'black');
    for (let n=0;n<4;n++) box(18,-8+n*3,.2,4,2,2,'bright');
  } else if (kind===10) {
    for (const side of sides) {
      box(-15,side*4-3,.2,8,6,5,'slate');
      box(2,side*10-3,.2,8,6,4,trim);
      box(12,side*9-3,.1,5,6,4,'steel');
    }
    box(-7,-6,.1,14,12,6,'slate');
    box(-4,-4,6,6,8,1,'black');
    box(8,-4,.2,9,8,5,'mail');
    box(12,-4,4,2,8,2,trim);
  } else {
    const tracked=kind===8 || kind===14;
    for (const side of sides) {
      if (tracked) {
        box(-13,side*8-3,.3,22,6,4,'black');
        for (let n=-12;n<8;n+=4) box(n,side*8-3,3,3,6,2,'mail');
      } else {
        box(-14,side*5-2,.3,11,4,3,'steel');
        box(-17,side*7-3,.2,6,6,4,'mail');
        box(-1,side*9-2,.1,12,4,3,'black');
      }
      if (side===-1 || kind===14) box(3,side*5-1,1,kind===14?20:14,3,2,'mail');
    }
    box(-9,-6,.1,18,12,5,'mail');
    box(-7,-5,4,12,10,3,trim);
    box(-9,2,5,12,4,3,'steel');
    box(-4,-4,6,9,7,2,'black');
    box(1,-3,7,5,2,3,'mail');
    box(9,-7,.2,5,3,3,'steel');
  }
}

// The same cuboid renderer draws the occult corps and armored divisions.
// Local X points forward, Y runs across the model and Z is height above sand.
function drawSpecial({kind, box, gait, attack, cloth, trim, bob, stride}) {
  const sides = [-1, 1];
  const brass = 'brass';

  if (kind === 6 || kind === 9) {
    const fire = kind === 9, glow = fire ? 'ember' : 'aether';
    const z = bob, reach = attack ? 3 : 0;
    for (const side of sides) {
      box(-2+stride*side,side*2-1.5,0,5,3,3,'black');
    }
    // Long, bifurcated coat, leather girdle and brass clasps.
    box(-5,-4.5,z+1,9,9,2,trim);
    box(-4.5,-4,z+2,8,8,5,cloth);
    box(-3.5,-3.5,z+5,7,7,7,trim);
    box(-4,-4,z+6,8,8,2,'leather');
    box(3,-1,z+1,1,2,10,'black');
    box(4,-1.5,z+6,1,3,2,brass);
    box(-4,-5,z+9,8,10,3,cloth);
    box(0,-5,z+8,4+reach,2.5,2.5,trim);
    box(3+reach,-5,z+8,2.5,2.5,3,brass);
    box(1,2,z+8,8+reach,2.5,2.5,'leather');
    box(-4,-4,z+11,8,8,6,'black');
    for (const y of [-2.8,1.2]) box(4,y,z+13,1,1.7,1.5,glow);
    box(1,-3.5,z+10,3.5,7,2,'mail');
    if (fire) {
      // An iron circlet with three tongues of fire over a charcoal cowl.
      box(-5,-4.5,z+12,7,9,6,trim);
      box(-4,-4,z+16,9,8,3,cloth);
      box(-4.5,-4.5,z+17,9,9,1,brass);
      for (const x of [-3,0,3]) {
        box(x,-1.5,z+18,2,3,3,'ember');
        box(x-1,-1,z+20,2,2,x===0?4:2,'gold');
      }
    } else {
      // A swept-back storm hat with a gilt band and a luminous jewel.
      box(-6,-6,z+16,12,12,2,'mail');
      box(-5,-4,z+18,8,8,3,cloth);
      box(-5,-4.1,z+18,8,8.2,1,brass);
      box(-6,-3,z+21,6,6,2,trim);
      box(-8,-2,z+23,5,4,2,cloth);
      box(-10,-1,z+24,3,2,2,'steel');
      box(-1,-4.5,z+18,2,1,2,glow);
    }
    // Pivot the casting rod through the hand and project the spell forward.
    for (let i=-7;i<=9;i++) {
      box(8+reach+(attack?i*.55:0),2,z+9+i,1.8,2,1.3,i===6?brass:'oak');
    }
    const x=8+reach+(attack?5:0);
    box(x-1,1,z+18,4,4,2,brass);
    if (fire) {
      box(x-1,1,z+20,4,4,3,'ember');
      box(x,2,z+22,3,2,3,'gold');
      box(x-1,2,z+24,2,2,2,'ember');
    } else {
      for (const side of sides) box(x+side*3,2,z+19,1.5,2,4,'iron');
      box(x-.5,1.5,z+20,3,3,4,glow);
      box(x,2,z+23,2,2,2,'bright');
    }
    if (attack) {
      box(x+4,1,z+19,2,2,2,glow);
      box(x+6,2,z+17,2,1.5,2,fire?'gold':'bright');
      box(6+reach,-5,z+10,2,2,2,glow);
    }
    return;
  }

  if (kind === 7) {
    // The near foreleg and far hind leg advance as a diagonal pair.
    const z=bob, lean=attack?3:0;
    for (const side of sides) for (const end of sides) {
      const x=end*6+stride*side*end, y=side*3-1.5;
      const lift=attack && end>0 ? 3 : 0;
      box(x-1+lift,y,lift,4,3,2,'mail');
      box(x-1+lift,y,1+lift,2.5,3,5+z,'fur');
      box(end*6-2,y,4+z,4.5,3,5,'fur');
    }
    box(-9,-3,z+5,17,6,6,'fur');
    box(-12,-2,z+7,5,4,4,'fur');
    box(-15,-1.5,z+9+stride*.5,4,3,4,'mail');
    box(-17,-1,z+12+stride*.5,3,2,2,'aether');
    box(-5,-4,z+5,8,8,7,trim);
    box(-5,-4.5,z+6,7,9,6,cloth);
    box(-2,-5,z+8,2,10,2,brass);
    box(3,-4.5,z+6,4+lean,9,7,'mail');
    box(5+lean,-4.5,z+7,2,9,6,cloth);
    box(6+lean,-4,z+8,6,8,6,'fur');
    for (const side of sides) {
      const y=side*3;
      box(5+lean,y-1,z+13,3.5,2,4,'mail');
      box(5+lean,y-1,z+17,1.5,2,2,'fur');
      box(10+lean,y-1.25,z+11,2.5,2.5,1.5,'aether');
      box(12+lean,side*2-0.6,z+6.8,1.5,1.2,2.5,'bright');
    }
    box(11+lean,-2.5,z+8,6,5,2.5,'steel');
    box(16+lean,-2,z+9,1.5,4,2,'black');
    box(10+lean,-2,z+(attack?4.5:6),5,4,1.5,'mail');
    for (let j=0;j<3;j++) {
      box(1+j*2,-1,z+11+j,2,2,3,'aether');
    }
    return;
  }

  if (kind === 10) {
    // A hollow granite giant. Light leaks between the suspended slabs.
    for (const side of sides) {
      const y=side*4-3, step=side*stride*1.35;
      box(step-4,y,0,9,6,4,'slate');
      box(step-3,y+.5,3,7,5,5,'mail');
      box(step-3,y,5,6,6,1.25,'aether');
      box(-3,y,7,6,6,4+bob,'slate');
    }
    box(-4,-6,9+bob,9,12,4,'black');
    box(-5,-7,11+bob,10,14,4,trim);
    box(-6,-8,14+bob,12,16,7,'slate');
    box(-5,-7,20+bob,10,14,3,'mail');
    box(6,-3,15+bob,1.5,6,6,'black');
    box(7,-2,16+bob,1.5,4,4,'aether');
    box(8,-1,17+bob,1,2,2,'bright');
    for (const side of sides) {
      const y=side*10-3, punch=side<0 && attack;
      box(-4,y,14+bob,8,6,6,'mail');
      box(-5,y-.5,17+bob,10,7,5,cloth);
      box(-4,y,21+bob,8,6,2,'slate');
      box(-3,side*13-1,17+bob,6,2,3,trim);
      box(-2,y+1.5,22+bob,4,3,2,'aether');
      const x=punch?11:1+side*stride, z=punch?14:7+bob;
      if (punch) box(3,y,14,9,6,5,'mail');
      box(x-3,y,z+4,6,6,4,'aether');
      box(x-4,y-.5,z,9,7,6,'slate');
      box(x-4,y-1,z+3,9,8,1.5,brass);
      box(x+4,y,z-.5,2,6,3,'mail');
      for (const k of [0,2,4]) box(x+5,y+k,z+1,2,1.4,1.5,'steel');
    }
    box(-4,-5,22+bob,9,10,6,'slate');
    box(-3,-4,28+bob,7,8,2,'mail');
    box(4,-4,24+bob,1.5,8,3,'black');
    box(5,-3,25+bob,1,6,1.5,'aether');
    box(-4.5,-5.4,26+bob,10,10.8,2,cloth);
    return;
  }

  if (kind===13) {
    // Eight jointed legs, scythe-like claws and a striking segmented tail.
    const bite=attack?4:0, z=bob+3;
    for (const side of sides) {
      for (let k=0;k<4;k++) {
        const x=k*4-7, step=side*stride*(k%2?1:-1);
        const y=side*(10+Math.sin(k)*2);
        box(x-1,side*7-4,z+2,2,8,2,'leather');
        box(x-1+step*.6,y-1,2,2,2,z+2,'mail');
        box(x-1+step,y+side-1,0,2,2,3,'black');
      }
      const y=side*(attack?6:10);
      box(4,side*6-2,z+2,10+bite,4,3,trim);
      box(10+bite,y-3,z+1,7,6,5,'leather');
      box(11+bite,y-3,z+4,5,6,3,cloth);
      box(15+bite,y-3,z+3,8,2,2,'black');
      box(15+bite,y+1,z+2,6,2,2,'black');
      box(21+bite,y-2,z+3,2,2,2,'iron');
    }
    box(-9,-5,z,19,10,5,'black');
    for (let i=0;i<4;i++) box(i*4-9,-5.5,z+2,3.6,11,4,i===2?cloth:'leather');
    box(9,-3,z+3,2,6,1,'ember');
    const tail = attack ? [[-8,6],[-8,10],[-6,14],[-2,16],[2,17],[6,17],[10,16],[13,13]]
                        : [[-9,5],[-12,8],[-14,12],[-14,16],[-12,20],[-8,22],[-4,22],[-1,20]];
    for(let k=0;k<tail.length;k++) {
      const [x,h]=tail[k];
      box(x-2,-2,z+h-3,5,4,5,k===4?cloth:k%2?'mane':'leather');
    }
    const [x,h]=tail[tail.length-1];
    box(x+1,-1.5,z+h-4,4,3,5,'black');
    box(x+3,-1,z+h-7,2,2,4,'ember');
    return;
  }

  if (kind===15) {
    // A rearing, plated burrower. A second loop breaks the surface astern.
    for(let n=0;n<4;n++) {
      const h=7-Math.abs(n-1)*2+bob, y=Math.sin(n+gait)*2;
      box(-24+n*3,y-4,0,3,8,h,'mane');
      box(-24+n*3,y-5,h-3,2,10,4,'leather');
      box(-24+n*3,y-3,h,2,6,2,n===1?trim:'oak');
    }
    for(let n=0;n<7;n++) {
      const x=-6+n*n*(attack ? .42 : .18), y=stride*.16*n;
      const z=n*(attack?2:3)+bob;
      box(x-6,y-6,z,12,12,4,'mane');
      box(x-7,y-7,z+.5,12,14,2,n===3 || n===4?cloth:'leather');
      box(x+4,y-4,z+1,3,8,2,'oak');
      if(n%2===0) {
        box(x-10,y-2,z+1,4,4,4,'mane');
        box(x-11,y-1,z+4,3,2,2,'oak');
      }
    }
    const x=attack?9:1, y=stride, z=(attack?15:21)+bob;
    box(x-6,y-8,z-5,11,16,12,trim);
    box(x-4,y-8.5,z-5,4,17,11,cloth);
    box(x-5,y-5,z+6,6,10,2,trim);
    box(x+1,y-7,z-6,6,14,13,'mane');
    box(x+6,y-5,z-5,2,10,10,'black');
    for (const side of sides) {
      box(x+2,y+side*6-1,z+3,6,2,2,'ember');
      box(x+5,y-7,z+side*6-1,4,14,3,'leather');
      for(let i=-5;i<=5;i+=3) {
        const reach=attack?3:2;
        box(x+9,y+i,z+side*5-2,reach,2,4,'bright');
      }
      box(x+7,y+side*6-1,z-2,4,2,4,'iron');
      box(x,y+side*8-1,z+1,7,2,2,'black');
      box(x+3,y+side*8-1.5,z+1,3,3,1.5,'ember');
    }
    return;
  }

  // Broad iridescent energy channels separate the black casings of the
  // machines. Twin fins slide back into the housing when a gun fires.
  function emitter(x,y,z,length) {
    const end=x+length-(attack?2:0);
    box(x,y-1.5,z-1.5,end-x,3,3,'black');
    box(x,y-1.6,z-.5,end-x,3.2,1,attack?'bright':'aether');
    box(x,y-1.5,z+1,end-x-2,3,1,'steel');
    box(end-2,y-2,z-2,3,4,4,'mail');
    box(end+1,y-1.5,z-1,1,3,2,'aether');
    if (attack) {
      box(end+2,y-1,z-1,5,2,2,'aether');
      box(end+3,y-.5,z-2,1,1,5,'bright');
    }
  }

  function track(x,y,length) {
    box(x+1,y-2,0,length-2,4,6,'black');
    box(x,y-2,2,length,4,3,'mail');
    for(let i=2;i<length;i+=4) box(x+i-(gait%4)*.5,y-2.5,1,2,5,3,'black');
    box(x,y-3,4,length,6,2,'steel');
    box(x+2,y-3,6,length-4,6,2,cloth);
  }

  if (kind===8) {
    // Split caterpillar tracks flank a low wedge with a sensor slit.
    box(-12,-6,3,26,12,5,'mail');
    box(-10,-6,8,20,12,2,trim);
    box(12,-4,5,3,8,2,'aether');
    for(const side of sides) {
      const y=side*8;
      track(-14,y,12);
      track(1,y,14);
      box(-4,y-2,3,7,4,2,'aether');
      box(-11,y-2,7,5,4,4,'black');
      box(-11,y-2,10,3,4,2,'aether');
    }
    const z=9+bob;
    box(-10,-5,z,15,10,4,'black');
    box(-9,-6,z+2,12,12,3,cloth);
    box(-7,-5,z+5,8,10,2,'mail');
    box(2,-4,z+4,3,8,1,'aether');
    box(-9,-1,z+5,9,2,2,trim);
    emitter(5,0,z+2,15);
    return;
  }

  if (kind===14) {
    // A long rail pair and exposed induction coils on a siege crawler.
    for(const side of sides) {
      const y=side*7;
      track(-14,y,24);
      box(-14,y-2,8,13,4,4,'black');
      for(let x=-12;x<=-4;x+=4) box(x,y-2.5,8,2,5,6,'aether');
      box(-16,y-1,9,4,2,10,trim);
      box(-17,y-1,17,4,2,6,cloth);
    }
    const z=13+bob;
    box(-11,-5,4,20,10,7,'mail');
    box(-9,-5,z-3,13,10,8,cloth);
    box(-8,-3,z+5,8,6,2,'black');
    const recoil=attack?4:0;
    for(const side of sides) {
      const y=side*3;
      box(2,y-1.5,z-1,25-recoil,3,4,'mail');
      box(4,y-1.6,z,23-recoil,3.2,1,attack?'bright':'aether');
      box(3,y-1.5,z+3,19-recoil,3,1,'iron');
      for(let x=6;x<=15;x+=4) box(x,y-2,z-2,2,4,6,'steel');
    }
    if(attack) box(2,-1,z,31,2,2,'aether');
    return;
  }

  if (kind===16) {
    // A tripod. An exposed pulse core hangs between vertical emitter vanes.
    for(const [x,y] of [[-7,-7],[-7,7],[9,0]]) {
      const step=x+stride*(y?1:-1);
      box(step-2,y-2,0,5,4,3,'black');
      box(step-1,y-1,2,2,2,8+bob,'steel');
      box(x-2,y-2,8+bob,4,4,4,cloth);
      box(x*.5-5,y*.5-3,10+bob,10,6,2,'mail');
    }
    const z=12+bob;
    box(-4,-6,z,8,12,3,'black');
    box(-4,-3,z+2,8,6,7,'mail');
    box(-2,-3,z+4,7,6,6,'aether');
    box(4,-2,z+5,2,4,4,'bright');
    for(const side of sides) {
      const y=side*(attack?8:6);
      box(-4,y-2,z+1,7,4,15,trim);
      box(-5,y-2,z+7,9,4,9,cloth);
      box(-3,y-1,z+15,4,2,6,'mail');
      box(3,y-2,z+3,1,4,11,'aether');
    }
    emitter(5,0,z+7,attack?15:7);
    return;
  }

  // Reverse-jointed biped with recessed cockpit and swept shoulder fins.
  for (const side of sides) {
    const y=side*5-2, step=side*stride*1.7;
    box(step-3,y-.5,0,8,5,3,'black');
    box(step-4,y,2,4,4,5,'steel');
    box(step-6,y-.5,6,7,5,4,'mail');
    box(step-5,y-1,7,3,6,2,'aether');
    box(step-3,y,9,6,4,4,'steel');
    box(-2,y,12,6,4,4+bob,'black');
  }
  const z=14+bob;
  box(-5,-6,z,10,12,5,'mail');
  box(-5,-6,z+3,11,12,7,'black');
  box(-4,-5,z+10,10,10,2,cloth);
  box(4,-5,z+5,3,10,4,'mail');
  box(6,-4,z+6,1.5,8,1.5,'aether');
  for (const side of sides) {
    const y=side*8;
    box(-4,y-2.5,z+1,9,5,6,'mail');
    box(-4,y-3,z+4,9,6,5,cloth);
    box(-7,y-1,z+5,4,2,11,'mail');
    box(-8,y-1,z+14,3,2,5,cloth);
    emitter(4,y,z+2,12);
  }
}
