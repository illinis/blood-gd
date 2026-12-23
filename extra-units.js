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

  function barrel(x, y, z, length) {
    const end=x+length-(attack?1:0);
    box(x,y-1,z,length-1,2,2,'mail');
    for (let i=4;i<length-2;i+=3) box(x+i,y-1.15,z,1,2.3,2.3,'steel');
    box(end-2,y-1.5,z-.5,3,3,3,'black');
    if (attack) {
      box(end+1,y-1,z,3,2,2,'gold');
      box(end+2,y-.5,z-1,1.5,1,4,'ember');
      box(end+4,y-.5,z+.5,2,1,1,'bright');
    }
  }

  if (kind === 8) {
    // Riveted tracked gun carrier. Treads scroll while the hull stays low.
    for (const side of sides) {
      const y=side*7-2;
      box(-11,y,0,22,4,6,'black');
      box(-13,y,2,26,4,4,'mail');
      box(-12,y-.25,1,24,4.5,4,'black');
      for (let i=-10;i<=10;i+=4) {
        box(i-1.5,y-.5,1.5,3,5,3,'slate');
        box(i-.6,y-1,2,1.3,6,1.5,'mail');
      }
      for (let i=-10;i<=10;i+=4) box(i-(gait%4),y,5,1.5,4,1,'steel');
      box(-11,y-.5,6,23,5,1.5,'olive');
      box(3,y-.7,6,4,5.4,2,cloth);
    }
    box(-12,-5,3,24,10,6,'olive');
    box(-10,-6,7,19,12,4,'olive');
    box(-8,-6.3,8,6,12.6,2,trim);
    box(-6,-6.5,8,3,13,3,cloth);
    for (const side of sides) box(11,side*4-1,6,2,2,1.5,'gold');
    const z=10+bob*.5;
    box(-7,-5,z,13,10,5,'olive');
    box(-5,-5.3,z+1,8,10.6,4,cloth);
    box(-2,-5.7,z+1,1.5,11.4,4,brass);
    box(-5,-4,z+5,9,8,2,'olive');
    box(-4,-3,z+7,5,6,1,'mail');
    box(-8,3,z+2,1,1,10,'black');
    box(-13,3,z+9,6,1,4,cloth);
    box(-13,3,z+9,2,1,4,trim);
    box(5,-3,z+1,3,6,4,'steel');
    barrel(7,0,z+2.5,14);
    return;
  }

  // Bipedal foundry walker with a sealed observation slit and twin guns.
  for (const side of sides) {
    const y=side*5-2, step=side*stride*1.6;
    box(step-3,y-.5,0,8,5,3,'mail');
    box(step-2,y,2,4,4,5,'steel');
    box(step-4,y-.5,6,6,5,4,'olive');
    box(step-3,y-1,7,3,6,2,brass);
    box(-2,y,9,4,4,5+bob,'mail');
    box(-6,y,15+bob,2,2,11,'mail');
    box(-6.5,y-.5,24+bob,3,3,2,'black');
  }
  const z=12+bob;
  box(-5,-6,z,10,12,5,'mail');
  box(-5,-6,z+3,11,12,7,'olive');
  box(-4,-5,z+10,8,10,2,'steel');
  box(4,-5,z+5,3,10,4,'black');
  box(6,-4,z+6,1.5,8,1.5,'ember');
  box(-2,-6,z+9,5,12,3,cloth);
  box(-1,-4,z+11,3,8,2,trim);
  for (const side of sides) {
    const y=side*8;
    box(-4,y-2.5,z+1,9,5,6,'mail');
    box(-4,y-3,z+4,9,6,4,cloth);
    box(0,y-3.5,z+4,2,7,4,brass);
    barrel(4,y,z+2,11);
  }
}
