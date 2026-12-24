// Small, palette-matched HUD glyphs and animated standards.
const Art = (() => {
  const ink = '#141416', white = '#ffedc7', gold = '#e6b766';
  const fabric = [
    ['#162f40','#264764','#39678c','#5084ab','#81b4d7'],
    ['#441d1d','#722826','#a73d30','#c8533c','#eb8665']
  ];
  function icon(canvas, type, team=0) {
    const g = canvas.getContext('2d');
    const w=canvas.width, h=canvas.height;
    g.clearRect(0,0,w,h);
    const rect=(x,y,b,d,c=white) => { g.fillStyle=c; g.fillRect(x,y,b,d); };
    if (type==='badge') {
      const palette=fabric[team];
      rect(0,0,18,21,ink);
      rect(1,1,16,19,palette[4]);
      rect(1,2,16,17,palette[1]);
      rect(2,2,14,16,palette[2]);
      rect(3,16,12,1,palette[4]);
      for(let i=0;i<12;i++) {
        const y=4+Math.floor(Math.abs(i-5.5)*.57);
        rect(i+3,y,1,3,white);
        rect(i+3,y+5,1,3,white);
      }
    }
    if (type==='advance') {
      for(let i=0;i<16;i++) {
        const x=2+Math.floor((7.5-Math.abs(i-7.5))*.82);
        rect(x,4+i,5,1,gold);
        rect(x+9,4+i,5,1,white);
      }
    }
    if (type==='crest') {
      // A winged skull in a steel field helmet.
      for(let j=0;j<4;j++) {
        rect(2*j,10+j*4,32-4*j,6,ink);
        rect(1+2*j,11+j*4,30-4*j,2,gold);
        rect(2+2*j,13+j*4,28-4*j,1,'#a57042');
      }
      rect(7,8,18,14,ink); rect(9,20,14,5,ink); rect(11,24,10,5,ink);
      rect(9,14,14,7,'#fff2d2'); rect(11,21,10,2,'#e3c194'); rect(12,22,8,5,'#e3c194');
      rect(10,17,5,3,ink); rect(17,17,5,3,ink); rect(15,20,2,3,ink);
      for(let x=13;x<20;x+=2) rect(x,25,1,2,ink);
      rect(6,12,20,4,ink); rect(8,7,16,7,ink); rect(11,5,10,6,ink);
      rect(9,8,14,5,'#535953'); rect(12,6,8,6,'#93978a'); rect(17,7,4,6,'#535953');
      rect(7,13,18,2,'#b5b5a0'); rect(15,8,2,4,'#981b20'); rect(14,9,4,2,'#c42d20');
    }
    if (type==='chevron') {
      for(let i=0;i<14;i++) {
        const y=2+Math.floor(Math.abs(i-6.5)*.65);
        rect(i+2,y,1,4,gold); rect(i+2,y+6,1,4,white);
      }
    }
    if (type==='spade') {
      rect(11,1,4,2); rect(14,2,2,4); rect(10,3,2,3); rect(11,5,4,2);
      for(let i=0;i<7;i++) rect(5+i,11-i,2,2,gold);
      rect(3,9,4,6); rect(2,11,7,4); rect(1,13,5,4);
      rect(7,12,3,2,'#ab946e'); rect(3,15,4,1,'#ab946e');
    }
    if (type==='squad') {
      for(const [x,y,c] of [[0,5,white],[14,5,white],[7,1,gold]]) {
        rect(x-1,y+2,10,11,'#181a19');
        rect(x+2,y,4,2,c); rect(x+1,y+1,6,3,c); rect(x,y+3,8,2,c);
        rect(x+2,y+6,4,2,c); rect(x+1,y+9,6,3,c); rect(x,y+10,8,2,c);
      }
    }
    if (type==='map') {
      for(let i=1;i<17;i++) {
        const y=i<6?5-i*.5:i<11?2+(i-6)*.5:4-(i-11)*.5;
        rect(i,Math.round(y),1,12,i<6?gold:i<11?'#a37747':white);
      }
      rect(12,5,3,3,'#ae3621'); rect(13,8,1,1,'#ae3621');
    }
    if (type==='wind') {
      rect(1,8,15,2); rect(15,5,2,4); rect(12,4,4,2); rect(11,5,2,2);
      rect(3,5,5,2); rect(7,2,2,4); rect(5,1,3,2);
      rect(4,11,9,2); rect(12,12,2,4); rect(9,15,4,2);
    }
    if (type==='move') {
      for(let i=0;i<4;i++) {
        rect(8,1,2,9); rect(7,2,4,2); rect(5,4,8,1);
        g.translate(w,0); g.rotate(Math.PI/2);
      }
    }
    if (type==='formation') {
      const layouts=[
        [[2,3],[7,3],[12,3],[2,8],[7,8],[12,8],[2,13],[7,13],[12,13]],
        [[0,4],[5,4],[10,4],[15,4],[0,10],[5,10],[10,10],[15,10]],
        [[7,1],[4,7],[10,7],[1,13],[7,13],[13,13]],
        [[4,0],[10,0],[4,5],[10,5],[4,10],[10,10],[4,15],[10,15]]
      ];
      for(const [x,y] of layouts[team]) rect(x,y,3,3,gold);
    }
    if (type==='sound' || type==='mute') {
      rect(1,7,4,5); rect(4,6,2,7); rect(6,4,2,11); rect(8,3,1,13);
      if (type==='mute') {
        for (let i=0;i<5;i++) { rect(11+i,6+i,2,2); rect(11+i,10-i,2,2); }
      } else {
        rect(11,7,2,5); rect(14,4,2,3); rect(16,7,2,5); rect(14,12,2,3);
      }
    }
    if (type==='expand' || type==='shrink') {
      for (let i=0;i<4;i++) {
        if (type==='expand') { rect(1,1,7,2); rect(1,3,2,5); }
        else { rect(1,6,7,2); rect(6,1,2,5); }
        g.translate(w,0); g.rotate(Math.PI/2);
      }
    }
    if (type==='reset') {
      rect(6,2,7,2); rect(4,4,3,2); rect(2,5,2,3);
      rect(12,3,3,2); rect(14,5,2,3); rect(15,7,2,6);
      rect(13,12,3,2); rect(11,14,3,2); rect(5,15,7,2); rect(3,13,3,2);
      for(let i=0;i<6;i++) rect(1,3+i,1+i,1);
    }
    if (type==='pause') { rect(5,4,5,16); rect(14,4,5,16); }
    if (type==='play') for(let i=0;i<15;i++) rect(6,4+i,2+Math.min(i,14-i)*1.45|0,1);
  }

  function banner(ctx, x, y, team, t) {
    const rect=(x,y,b,h,c) => { ctx.fillStyle=c; ctx.fillRect(x,y,b,h); };
    const p=fabric[team];
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(team ? -1 : 1,1);
    rect(-6,0,13,2,'#27321266');
    rect(-2,-56,4,57,ink); rect(-1,-55,2,55,'#a55d35');
    rect(-1,-54,1,51,'#ffcd6f');
    rect(-3,-52,6,3,ink); rect(-2,-52,4,2,gold);
    for(let i=-3;i<=3;i++) {
      const b=3-Math.abs(i);
      rect(-b,-56+i,2*b+1,1,ink);
      if(b) rect(-b+1,-56+i,2*b-1,1,i<0?white:gold);
    }
    // Cloth hangs from a fixed hoist. The free end curls in the wind.
    for (let i=0;i<32;i++) {
      const wave=t*3.4-i*0.25;
      const top=-48+Math.round((2+Math.sin(wave)*2.8)*i/31);
      const notch=i>21 ? Math.floor((i-21)*.84) : 0;
      const h=23-2*notch;
      const shade=Math.round(1.8+1.25*Math.cos(wave));
      rect(-i-2,top+notch,1,h,p[0]);
      rect(-i-2,top+notch+1,1,h-3,p[shade+1]);
      rect(-i-2,top+notch+2,1,h-4,p[shade]);
      if (i<22) {
        rect(-i-2,top+2,1,1,gold); rect(-i-2,top+19,1,1,'#fdb949');
        const d=Math.abs(11-i);
        if(d<=6) {
          const stripe=top+5+Math.floor(d*.63);
          rect(-i-2,stripe,1,3,white); rect(-i-2,stripe+5,1,3,gold);
        }
      }
    }
    rect(-2,-49,2,2,gold); rect(-2,-27,2,2,gold);
    ctx.restore();
  }
  return {icon, banner};
})();
