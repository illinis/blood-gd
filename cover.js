// Fieldworks follow the same projected line as the protection test in Blood.
// Ground height is sampled along that line so even the center of a long wall
// can rise and sink independently of the ends as the sand shifts.
const Cover = (() => {
  const slope=.36;
  const fabric=['#28191a','#523022','#834e30','#ac7546','#d4a364','#f0c787'];
  const sacks=[
    [
      '.000000000.....',
      '04555555440....',
      '034444454440...',
      '0234344455430..',
      '.023334445440..',
      '.0132334445430.',
      '..022223333330.',
      '...01122333220.',
      '....001122210..',
      '......000000...'
    ],[
      '..0000000000..',
      '.045555554440.',
      '04544444434540',
      '03334344443330',
      '01233323333210',
      '.012222222210.',
      '..0000000000..'
    ]
  ];
  function sack(rows,tone) {
    const sprite=document.createElement('canvas');
    sprite.width=rows[0].length;
    sprite.height=rows.length;
    const g=sprite.getContext('2d');
    rows.forEach((row,y)=>{
      for(let x=0;x<row.length;x++) {
        if(row[x]==='.') continue;
        const shade=Number(row[x]);
        g.fillStyle=fabric[shade>2?shade-tone:shade];
        g.fillRect(x,y,1,1);
      }
    });
    return sprite;
  }
  const bags=sacks.map(rows=>[sack(rows,0),sack(rows,1)]);

  function sandbags(g,point,portrait) {
    const sprites=bags[Number(portrait)];
    g.fillStyle='#26141233';
    for(let t=-29;t<=29;t+=2) {
      const [x,y]=point(0,t);
      g.fillRect(x-4,y-1,11,5);
    }
    // Stagger middle-course joints and use darker canvas on the bottom row.
    for(let row=0;row<3;row++) {
      for(let i=0;i<5+row%2;i++) {
        const cap=row===1 && (i===0 || i===5);
        const [x,y]=point(0,cap?(i===0?-27:27):i*12-24-(row%2)*6);
        const worn=row===0 || (row===1 && i%2===0);
        const offset=portrait ? 0 : row;
        const bag=sprites[Number(worn)];
        const width=cap && portrait ? 8 : bag.width;
        g.drawImage(bag,x-Math.floor(width/2)+offset,y-5*row-(portrait?5:7),width,bag.height);
      }
    }
  }

  const dirt=['#301a19','#573b2e','#78573e','#a77b52','#cda575','#e7c79a'];
  const frost=['#29211f','#463e36','#776958','#9a9080','#c7c6be','#f2f3ee'];
  const jitter=[0,1,1,0,-1,-2,-2,-1,0,2,1,0,-1];
  function trench(g,point,portrait,snow) {
    const bank=snow?frost:dirt;
    // Each slice is a cross section through the dirt lip, timber support,
    // duckboards and the deep shadow on the opposite wall.
    for(let t=-31;t<=31;t+=portrait?1:2) {
      const [x,y]=point(0,t);
      const j=t+31;
      const turn=jitter[Math.floor(j/3)%13];
      const left=turn-11-jitter[j%13], right=turn+11+jitter[(j+5)%13];
      const cross=(a,b,color)=>{
        g.fillStyle=color;
        if(portrait) g.fillRect(x,y+Math.round(a*.66),2,Math.ceil((b-a)*.66));
        else g.fillRect(x+a,y,b-a,2);
      };
      // Dragged earth and flecks of spoil soften the cut edge of the bank.
      const scatter=3+(j*31%11);
      cross(left-scatter,right+scatter,snow?'#514c4439':'#4632234f');
      cross(left-5,right+7,snow?'#6f5e4a57':'#26171a47');
      cross(left-scatter-3,left-scatter,'#463d3657');
      cross(right+scatter,right+scatter+2,bank[j%3+2]);
      cross(left-3,right+3,bank[1]);
      cross(left-3,left+2,bank[j%4===0?3:4]);
      cross(left-1,left+1,bank[j%5===0?3:5]);
      cross(right-2,right+2,bank[j%3===0?2:3]);
      cross(right-2,right,bank[4]);
      if(j<3 || j>59) continue;
      cross(turn-9,turn+9,'#1c1216');
      cross(turn-8,turn-5,bank[1]);
      cross(turn+4,turn+8,bank[1]);
      // Gaps between planks and piles interrupt the dark retaining walls.
      if(j%6>=2) cross(turn-4,turn+2,j%12<6?bank[1]:bank[0]);
      if(j%6===2) cross(turn-4,turn+1,bank[2]);
      if(j%12<3) {
        cross(turn-9,turn-6,bank[2]);
        cross(turn+5,turn+9,bank[3]);
        cross(turn+6,turn+8,bank[4]);
      }
      if(j%5===0) cross(left-5,left-3,bank[2]);
      if(j%7===0) cross(right+4,right+6,bank[4]);
    }
  }

  function footprint(g,point,valid) {
    g.fillStyle=valid?'#ffeab0':'#ff5141';
    for(const side of [-1,1]) {
      for(let t=-34;t<=34;t+=4) {
        const [x,y]=point(side*16,t);
        g.fillRect(x-1,y-1,2,2);
      }
      for(let d=-16;d<=16;d+=4) {
        const [x,y]=point(d,side*34);
        g.fillRect(x-1,y-1,2,2);
      }
    }
  }

  function section(g,type,point,snow) {
    if(type===1) trench(g,point,portrait,snow);
    if(type===2) sandbags(g,point,portrait);
  }

  // A trench costs hundreds of small paint operations. Keep one tightly
  // cropped sprite per placed section, rebuilding only on edits, rotation
  // or a new sand bed. The camera translates by whole projected pixels.
  const placed=[];
  function stamp(index,screen,type,x,y,snow,version,seed) {
    const item=placed[index]??={canvas:document.createElement('canvas')};
    if(item.type===type && item.x===x && item.y===y && item.snow===snow &&
       item.vertical===portrait && item.version===version && item.seed===seed) return item;
    const line=[];
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(let t=-31;t<=31;t++) {
      const [u,v]=screen(x+slope*t,y+t);
      const px=Math.round(u)-cx, py=Math.round(v)-cy;
      line.push([px,py]);
      left=Math.min(left,px);
      right=Math.max(right,px);
      top=Math.min(top,py);
      bottom=Math.max(bottom,py);
    }
    // Allow room on both sides for the bank and scattered spoil.
    const dx=portrait?9:34, dy=portrait?24:19;
    left-=dx;
    top-=dy;
    Object.assign(item,{type,x,y,snow,vertical:portrait,version,seed,left,top});
    item.canvas.width=right+dx-left;
    item.canvas.height=bottom+dy-top;
    const g=item.canvas.getContext('2d');
    g.imageSmoothingEnabled=false;
    g.translate(-left,-top);
    section(g,type,(_,along)=>line[along+31],snow);
    return item;
  }

  function draw(ctx,state,screen,preview) {
    const snow=isWinter(), version=state[33]?state[38]:0, seed=state[33]?state[24]:0;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    for(let i=worksAt;i<worksAt+36;i+=3) {
      if(!state[i]) continue;
      const item=stamp((i-worksAt)/3,screen,state[i],state[i+1],state[i+2],snow,version,seed);
      ctx.drawImage(item.canvas,cx+item.left,cy+item.top);
    }
    if(preview) {
      const {type,x,y,valid}=preview;
      const point=(across,along)=>{
        const [px,py]=screen(x+across+slope*along,y+along);
        return [Math.round(px),Math.round(py)];
      };
      ctx.save();
      ctx.globalAlpha*=valid ? .64 : .3;
      section(ctx,type,point,snow);
      ctx.restore();
      footprint(ctx,point,valid);
    }
    ctx.restore();
  }
  return {draw};
})();
