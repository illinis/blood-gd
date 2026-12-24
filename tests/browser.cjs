// Optional end-to-end check for the offline game. Requires Playwright + Chromium.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {pathToFileURL} = require('node:url');
const path = require('node:path');

test('deploy, pan, follow, fight and reset on desktop and touch', async t => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:1366,height:768},hasTouch:true});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href);
  await page.evaluate(() => document.fonts.ready);
  const click = selector => page.click(selector);
  const key = name => page.keyboard.press(name);
  const width = () => page.evaluate(() => canvas.width);
  const counts = () => page.evaluate(() => Array.from(state.slice(27,29)));
  const actorPoint = () => page.evaluate(() => {
    const a = actors.find(a => a.kind === 12 && !a.occluded && state[a.i+2] > 0);
    return [a.sx*innerWidth/canvas.width,(a.sy-10)*innerHeight/canvas.height];
  });
  async function drag([x,y],dx,dy) {
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+dx,y+dy,{steps:6});
    await page.mouse.up();
  }

  assert.deepEqual(await counts(),[48,48]);
  await click('[aria-label="Edit Blue Support"]');
  assert.deepEqual(await page.locator('#editor .variant input').evaluateAll(nodes=>nodes.map(n=>+n.value)),[1,2,2]);
  await click('#editor .close');
  await click('#works');
  await click('[data-work="3"]');
  for(const side of [-1,1]) {
    const [x,y]=await page.evaluate(sign=>{
      const [u,v]=screenAt(sign*65,0);
      return [u*innerWidth/canvas.width,v*innerHeight/canvas.height];
    },side);
    await page.mouse.click(x,y);
  }
  assert.deepEqual(await page.evaluate(()=>[state[minesAt+2],state[minesAt+6]]),[1,2]);
  await key('Escape');
  // The snowfield has prepared trenches. Each map retains its own edits.
  const chooseMap = async map => {
    await click('#map');
    await click('[data-map="'+map+'"]');
  };
  await chooseMap('winter');
  assert.equal(await page.locator('#climate').textContent(),'Snowfall');
  assert.equal(await page.locator('#wind').isVisible(),false);
  const trenches = () => page.evaluate(() =>
    Array.from({length:12},(_,i)=>state[worksAt+3*i]).filter(type=>type===1).length);
  assert.equal(await trenches(),10);
  assert.deepEqual(await page.evaluate(()=>[state[33],state[35],state[minesAt+2]]),[0,0,0]);
  await click('#works');
  await click('#clear-works');
  await click('#close-works');
  await chooseMap('meadow');
  assert.equal(await page.locator('#weather').isVisible(),false);
  await chooseMap('winter');
  assert.equal(await trenches(),0);
  await click('#reset');
  assert.equal(await trenches(),10);
  // Select the front building by its projected roof, then follow the
  // rifleman through a window. A drag to a canopy targets the trunk.
  const shooter = () => page.evaluate(()=>{
    const a=actors.find(a=>a.side===0 && a.kind===3 && !a.shelter && !a.occluded);
    return [a.sx*innerWidth/canvas.width,(a.sy-10)*innerHeight/canvas.height];
  });
  const post = type => page.evaluate(kind=>{
    let p=structuresAt;
    while(p<structuresAt+state[54]*structureStride && (state[p]!==kind || state[p+1]>=0)) p+=structureStride;
    const [x,y]=screenAt(state[p+1],state[p+2]);
    return [x*innerWidth/canvas.width,(y-20)*innerHeight/canvas.height];
  },type);
  await page.mouse.click(...await shooter());
  await page.mouse.click(...await post(3));
  await page.waitForFunction(()=>actors.some(a=>a.side===0 && a.kind===3 && a.muzzle));
  const [x,y]=await shooter(),[tx,ty]=await post(4);
  await drag([x,y],tx-x,ty-y);
  assert.ok(await page.evaluate(()=>actors.some(a=>a.side===0 && a.kind===3 && state[a.i+14]===4)));
  await click('#start');
  await page.waitForFunction(()=>state[26]>8);
  await key('Space');
  const windowPoint=await page.evaluate(()=>{
    const a=actors.find(a=>a.side===0 && a.muzzle && !a.occluded);
    return [a.sx*innerWidth/canvas.width,(a.sy-10)*innerHeight/canvas.height];
  });
  await page.mouse.click(...windowPoint);
  await page.waitForFunction(()=>Camera.target?.muzzle && Math.abs(Camera.target.sx-canvas.width/2)<=2);
  await click('#reset');
  assert.ok(await page.evaluate(()=>actors.some(a=>a.side===0 && a.shelter)));
  await click('#reset');
  // A ruined block is a ground position, even if a nearby roof overlaps
  // it in projection. It must stay occupied when the camera rotates.
  await chooseMap('city');
  assert.equal(await page.locator('#map span').textContent(),'Ashwick');
  assert.ok(await page.evaluate(()=>state[55]===1 && state[54]>250 && state[54]<=400));
  assert.equal(await trenches(),0);
  assert.equal(await page.locator('#wind').isVisible(),false);
  const ruins = await page.evaluate(()=>{
    for(let n=0;n<state[54];n++) {
      const p=structuresAt+n*structureStride;
      if(state[p]!==5 || state[p+1]>=0 || state[p+1]<-180 || Math.abs(state[p+2])>155) continue;
      const [x,y]=screenAt(state[p+1],state[p+2]);
      return [x*innerWidth/canvas.width,(y-5)*innerHeight/canvas.height];
    }
  });
  await page.mouse.click(...await shooter());
  await page.mouse.click(...ruins);
  const inRuins = () => page.evaluate(()=>actors.some(a=>!a.side && a.kind===3 &&
    custom[0].has(a.key) && state[a.i+14]===5 && !a.muzzle));
  assert.ok(await inRuins());
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>portrait);
  assert.ok(await inRuins());
  await page.setViewportSize({width:1366,height:768});
  await page.waitForFunction(()=>!portrait);
  await click('#reset');
  // Play a short action on the actual city map. This checks the shared
  // offsets, window projection and throw sprites in the offline bundle.
  const assault = await page.evaluate(()=>{
    roster.fill(0);
    roster[0]=1;
    roster[3]=4;
    roster[23]=3;
    const random=Math.random;
    Math.random=()=>16/65535;
    try { deploy(); } finally { Math.random=random; }
    [[-57,-13],[-78,-23],[-103,-37],[-74,3],[-92,-4],[95,-17],[375,-9],[435,-60]]
      .forEach(([x,y],j)=>coord(actors[j],x,y));
    // Isolate smoke, grenades and movement from gunfire during the assault.
    for(const a of actors) state[a.i+6]=1000;
    previewShelters();
    const house=actors[5].shelter;
    setPhase('paused');
    Camera.fit();
    let cloud=false, toss=false, flash=false, entered=false, climbed=false;
    for(let t=0;t<270 && phase==='paused';t++) {
      step();
      const q=actors[0].squad;
      if(!q) break;
      if(!(t%4)) draw();
      cloud ||= state[smokeAt+5]>35;
      if(state[q+12] && state[26]-state[q+12]===4) {
        const window=Scenery.aperture(house,state[q+15]);
        toss=window.every(Number.isFinite) && actors[state[q+16]-1].throwAge===4;
        draw();
      }
      if(state[q+22]===state[26]) {
        flash=true;
        draw();
      }
      if(flash && !(t%4)) for(const a of actors) {
        if(a.squad!==q || a.shelter!==house) continue;
        const floor=quartersAt+4*a.j;
        entered ||= state[floor+1]===1 && a.occluded;
        climbed ||= state[floor]===2 && !state[floor+1] && !!a.muzzle && !a.occluded;
      }
    }
    return {cloud,toss,flash,entered,climbed};
  });
  assert.deepEqual(assault,{cloud:true,toss:true,flash:true,entered:true,climbed:true});
  await click('#reset');
  await click('#reset');
  await chooseMap('desert');
  assert.equal(await page.evaluate(()=>state[55]),0);
  assert.ok(await page.evaluate(()=>state[0]>0 && !state[4] && actors.some(a=>a.file)));
  assert.equal(await trenches(),0);
  assert.deepEqual(await page.evaluate(()=>[state[minesAt+2],state[minesAt+6]]),[1,2]);
  await click('#works');
  await click('#undo');
  assert.equal(await page.evaluate(()=>state[minesAt+6]),0);
  await click('#clear-works');
  await click('#close-works');
  await click('[aria-label="Edit Blue Infantry"]');
  const troopCount = page.getByRole('spinbutton',{name:'Blue Signalmen count'});
  await troopCount.fill('120');
  await troopCount.press('Enter');
  assert.deepEqual(await counts(),[163,48]);
  await page.click('[aria-label="Remove Blue Signalmen"]',{modifiers:['Shift']});
  assert.deepEqual(await counts(),[153,48]);
  await click('#editor .close');
  for(const side of ['blue','red']) {
    await click('.army.'+side+' .size');
    await page.getByRole('button',{name:'500',exact:true}).click();
  }
  assert.deepEqual(await counts(),[500,500]);
  // At maximum size every formation spans multiple blocks. Vehicles
  // and overflow units must start on open ground, outside intact walls.
  await chooseMap('city');
  assert.ok(await page.evaluate(()=>{
    const houses=[];
    for(let n=0;n<state[54];n++) {
      const p=structuresAt+n*structureStride;
      if(state[p]===3) houses.push(p);
    }
    return houses.length>0 && actors.length===1000 && actors.every(a=>a.shelter ||
      houses.every(p=>!Ashwick.insideWall(p,a.x,a.y)));
  }));
  await chooseMap('desert');
  await click('[aria-label="Edit Red Armour"]');
  assert.equal(await page.locator('.variant .add:disabled').count(),5);
  await click('#editor .close');
  await click('#start');
  assert.equal(await page.locator('.army:visible, #conditions:visible, .map-tools:visible, h1:visible').count(),0);
  await page.waitForFunction(() => state[26] > 8);
  await key('Space');
  assert.equal(await page.evaluate(() => phase),'paused');
  assert.equal(await page.locator('.order:visible').count(),2);
  // A paused 1,000-soldier battle should stop painting. The depth order
  // must still match a stable sort, including when a row has many ties.
  const frozen = await page.evaluate(async () => {
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
    await nextFrame();
    const painted = ctx.clearRect;
    let clears = 0;
    ctx.clearRect = function(...args) { clears++; painted.apply(this,args); };
    await nextFrame();
    await nextFrame();
    delete ctx.clearRect;
    const expected = actors.filter(a=>state[a.i+2]>0 && !a.muzzle && !airborne(a,state[26]) &&
      a.sx>=-margin && a.sx<=canvas.width+margin && a.sy>=-margin && a.sy<=canvas.height+margin)
      .sort((a,b)=>a.sy-b.sy);
    const order = projectActors(canvas.width,canvas.height,state[26]);
    return [clears,expected.length===order.length && expected.every((a,i)=>order[i]===a)];
  });
  assert.deepEqual(frozen,[0,true]);
  const wide = await width();
  await page.mouse.move(680,380);
  await page.mouse.wheel(0,-220);
  await page.waitForFunction(w => canvas.width < w,wide);
  const left = await page.evaluate(() => cx);
  await drag([620,340],90,30);
  assert.ok(await page.evaluate(() => cx) > left);
  await key('0');
  await page.mouse.click(...await actorPoint());
  await page.waitForFunction(() => Camera.target != null);
  assert.ok(await width() < wide/2);
  await key('Space');
  await page.waitForFunction(() => state[26] > 45);
  assert.ok(await page.evaluate(() => Math.abs(Camera.target.sx-canvas.width/2) <= 2));
  await key('Escape');
  assert.equal(await page.evaluate(() => Camera.target),null);
  await key('r');
  assert.deepEqual(await counts(),[500,500]);
  await key('r');
  assert.deepEqual(await counts(),[48,48]);

  // Verify troop placement in the rotated, flat projection too.
  await click('#map');
  await click('[data-map="meadow"]');
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(() => portrait && !state[33]);
  await page.touchscreen.tap(...await actorPoint());
  assert.equal(await page.evaluate(() => selection.length),1);
  await page.touchscreen.tap(...await page.evaluate(() => {
    const [x,y]=screenAt(-55,70);
    return [x*innerWidth/canvas.width,y*innerHeight/canvas.height];
  }));
  assert.equal(await page.evaluate(() => custom[0].size),1);
  await click('#start');
  await click('#start');
  await page.touchscreen.tap(...await actorPoint());
  assert.ok(await page.evaluate(() => !!Camera.target));
  await click('#fit');
  assert.equal(await page.evaluate(() => Camera.target),null);
  const before = await width();
  const touch = await page.context().newCDPSession(page);
  const pinch = (type,span) => touch.send('Input.dispatchTouchEvent',{type,
    touchPoints:span?[{x:195-span,y:410,id:1},{x:195+span,y:410,id:2}]:[]});
  await pinch('touchStart',40);
  await pinch('touchMove',85);
  await pinch('touchEnd',0);
  assert.ok(await width() < before);

  // Render the casualty layer in isolation several game days later. Blood
  // and a uniform should both remain, then the next deployment clears them.
  await click('#reset');
  const marks = await page.evaluate(() => {
    function pigment() {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      drawAftermath(state[26]+6000);
      const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let blood=0, other=0;
      for(let i=0;i<rgba.length;i+=4) {
        if(!rgba[i+3]) continue;
        if(rgba[i]>rgba[i+1]*2 && rgba[i]>rgba[i+2]) blood++;
        else other++;
      }
      return [blood,other];
    }
    // Enough casualties to exercise the cached, fully dried layer.
    roster.fill(0);
    roster[0]=roster[kindsPerArmy]=500;
    deploy();
    setPhase('paused');
    for(const a of actors.slice(0,300)) state[a.i+10]=1000;
    step();
    draw();
    const fallen=pigment();
    const cached=pigment();
    deploy();
    return [fallen,cached,pigment()];
  });
  assert.ok(marks[0][0]>1000 && marks[0][1]>1000);
  assert.deepEqual(marks[1],marks[0]);
  assert.deepEqual(marks[2],[0,0]);
  assert.deepEqual(errors,[]);
});

test('clock changes preview in place, follow battle speed and survive a reset to deployment', async t => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href);
  const settings = () => page.evaluate(()=>[state[22], state[23], state[36], $('#timer').textContent]);
  const deployment = () => page.evaluate(()=>[state[24],state[26],cx,cy,...state.slice(header,header+stride*state[25])]);
  const initial = await deployment();
  assert.deepEqual(await settings(),[0,72,.5,'06:00']);
  await page.tap('#clock');
  await page.tap('[data-hour="0"]');
  await page.tap('[data-seconds="300"]');
  assert.equal(await page.locator('#duration').textContent(),'150s of daylight · 150s of night');
  await page.tap('#time-done');
  assert.deepEqual(await settings(),[-6,300,1,'00:00']);
  assert.deepEqual(await deployment(),initial);
  await page.click('#map');
  await page.click('[data-map="winter"]');
  assert.deepEqual(await settings(),[-6,300,1,'00:00']);
  await page.setViewportSize({width:1366,height:768});
  await page.click('#clock');
  await page.click('[data-hour="18"]');
  await page.click('[data-seconds="144"]');
  await page.keyboard.press('Escape');
  assert.deepEqual(await settings(),[12,144,.5,'18:00']);
  await page.click('[data-speed="4"]');
  await page.click('#start');
  await page.waitForFunction(()=>state[26]>=36);
  await page.click('#start');
  assert.equal(await page.locator('#clock').isDisabled(),true);
  const paused = await page.evaluate(()=>[phase,state[26],state[39]]);
  assert.equal(paused[0],'paused');
  assert.ok(Math.abs(paused[2]-(.5+paused[1]/(30*144)))<1e-6);
  await page.click('#reset');
  assert.deepEqual(await settings(),[12,144,.5,'18:00']);
  await page.click('#reset');
  assert.deepEqual(await settings(),[0,72,.5,'06:00']);
  assert.deepEqual(errors,[]);
});

test('a bazooka rocket hits an Ashwick facade, removes the garrison and leaves passable ruins', async t => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:1152,height:648}});
  const errors=[];
  page.on('pageerror', error=>errors.push(error.message));
  await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href);
  const outcome=await page.evaluate(()=>{
    document.querySelector('[data-map="city"]').click();
    roster.fill(0);
    roster[9]=roster[23]=1;
    state[22]=6;
    deploy();
    const [gunner,defender]=actors;
    coord(gunner,-39,-19);
    coord(defender,109,-19);
    previewShelters();
    const house=defender.shelter;
    setPhase('paused');
    Camera.fit();
    state[defender.brain+1]=300;
    const hp=[state[house+5]];
    let hits=0,arc=false;
    for(let k=0;k<100 && phase==='paused';k++) {
      step();
      draw();
      if(state[gunner.i+11]<0) {
        const point=impactPoint(gunner);
        arc=Number.isFinite(point.sx+point.sy) && point.sx<defender.sx;
      }
      if(state[gunner.impact]===state[26]) {
        hp.push(state[house+5]);
        hits++;
      }
    }
    return {hp,hits,arc,window:!!defender.muzzle,cover:state[defender.i+14]};
  });
  assert.deepEqual(outcome,{hp:[90,43,0],hits:2,arc:true,window:false,cover:5});
  assert.deepEqual(errors,[]);
});

test('organize, place and retain distinct squads on desktop and touch', async t => {
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href);
  await page.evaluate(()=>document.fonts.ready);
  const click=selector=>page.click(selector);
  const tap=selector=>page.tap(selector);
  const point=(x,y)=>page.evaluate(([x,y])=>{
    const [u,v]=screenAt(x,y);
    return [u*innerWidth/canvas.width,v*innerHeight/canvas.height];
  },[x,y]);
  const placed=side=>page.evaluate(side=>[...custom[side]].map(([key,{x,y}])=>[key,x,y]),side);
  const groups=()=>page.evaluate(()=>Array.from({length:state[0]},(_,n)=>{
    const q=squadsAt+n*squadStride;
    return Array.from(state.slice(q,q+5)).filter(Boolean).map(id=>{
      const a=actors[id-1];
      return a.side+'/'+a.key;
    });
  }));
  const transfer=type=>click('#squad-roster button[aria-label^="Add '+type+' #1 from"]');
  const chooseMap=async map=>{await click('#map');await click('[data-map="'+map+'"]');};
  await chooseMap('meadow');
  await click('#squads');
  assert.ok(await page.locator('#squad-list button').count()>1);
  await click('#squad-new');
  for(const type of ['Assault soldier','Rifleman','Medic','Marksman','Medium tank']) await transfer(type);
  assert.equal(await page.locator('#squad-roster button:enabled').count(),0);
  await click('[aria-label="Detach Marksman #1"]');
  await click('[aria-label="Make Rifleman #1 leader"]');
  await page.selectOption('#squad-shape','column');
  const expected=['0/3-0','0/0-0','0/19-0','0/8-0'];
  assert.deepEqual((await groups()).find(g=>g[0]===expected[0]),expected);
  await click('#squad-position');
  assert.equal(await page.evaluate(()=>selection.length),4);
  // A misplaced click cannot move the squad to the other side.
  await page.mouse.click(...await point(110,0));
  assert.deepEqual(await placed(0),[]);
  await page.mouse.click(...await point(-120,90));
  const blue=await placed(0);
  assert.equal(blue.length,4);
  assert.ok(blue.every(([,x,y])=>x<0 && Math.abs(y-90)<3));
  assert.ok(blue.slice(1).every(([,x],i)=>x<blue[i][1]-20));
  assert.deepEqual(await placed(1),[]);
  await click('#squad-next');
  await click('#squad-prev');
  assert.deepEqual(await page.evaluate(()=>selection.map(a=>a.side+'/'+a.key)),expected);
  await click('#squad-done');

  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>portrait);
  await tap('#squads');
  await tap('[data-army="1"]');
  await tap('#squad-new');
  await page.selectOption('#squad-filter','3');
  await tap('#squad-roster button');
  await tap('#squad-roster button');
  await tap('#squad-position');
  await page.touchscreen.tap(...await point(100,75));
  assert.equal((await placed(1)).length,2);
  assert.deepEqual(await placed(0),blue);
  await tap('#squad-done');
  await page.setViewportSize({width:1366,height:768});
  await page.waitForFunction(()=>!portrait);

  // Roster insertions change WASM indices. Manual membership, rank and
  // placements still belong to the same people after a rematch.
  await click('[aria-label="Edit Blue Cavalry"]');
  await click('[aria-label="Add Blue Mounted scouts"]');
  await click('#editor .close');
  for(const map of ['winter','city','desert','meadow']) {
    await chooseMap(map);
    assert.deepEqual((await groups()).find(g=>g[0]===expected[0]),expected);
    assert.deepEqual(await placed(0),blue);
  }
  await click('#start');
  await page.waitForFunction(()=>state[26]>6);
  await page.keyboard.press('Space');
  assert.ok(await page.evaluate(()=>actors.filter(a=>a.side===0 && custom[0].has(a.key)).every(a=>
    a.squad && a.squad===actors.find(b=>!b.side && b.key==='3-0').squad)));
  assert.equal(await page.locator('#squad-place:visible,#squads:visible').count(),0);
  await click('#reset');
  assert.deepEqual(await placed(0),blue);
  assert.deepEqual((await groups()).find(g=>g[0]===expected[0]),expected);
  await click('#squads');
  await click('[data-army="0"]');
  await click('#squad-disband');
  assert.ok((await groups()).every(g=>g.every(k=>!expected.includes(k))));
  await click('#squad-auto');
  assert.ok((await groups()).some(g=>g.includes('0/3-0')));
  await click('#squad-close');
  await click('#reset');
  assert.deepEqual(await placed(0),[]);
  assert.deepEqual(await placed(1),[]);
  assert.deepEqual(errors,[]);
});

test('a solid house hides the followed soldier, lamp and markers until the wall falls', async t => {
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  t.after(()=>browser.close());
  for(const [width,height] of [[1152,648],[390,844]]) {
    const page=await browser.newPage({viewport:{width,height}});
    await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href);
    await page.evaluate(()=>document.fonts.ready);
    const point=await page.evaluate(()=>{
      roster.fill(0); roster[12]=roster[23]=1;
      state[22]=-6;
      deploy();
      const p=structuresAt;
      const x=state[p+1],y=state[p+2];
      const [a,b]=actors;
      coord(a,x-(portrait?60:0),y+(portrait?17:62));
      coord(b,240,150);
      previewShelters();
      setPhase('paused');
      Camera.fit(); draw();
      return [a.sx*innerWidth/canvas.width,(a.sy-10)*innerHeight/canvas.height];
    });
    await page.mouse.click(...point);
    const result=await page.evaluate(()=>{
      const a=actors[0],p=structuresAt;
      coord(a,state[p+1]+(portrait?60:0),state[p+2]-(portrait?17:62));
      Camera.update(0); draw();
      const followed=Camera.target===a;
      const hidden=a.occluded && !pick({sx:a.sx,sy:a.sy-10},false).length;
      // Compare the entire frame to an empty street, with the camera fixed.
      const pixels=()=>ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const rear=pixels();
      canvas.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
      const hp=state[a.i+2];
      state[a.i+2]=0;
      draw();
      const empty=pixels();
      state[a.i+2]=hp;
      state[p+5]=0; state[p+7]=1; state[26]=40;
      draw();
      return {followed,hidden,identical:rear.every((v,i)=>v===empty[i]),visible:!a.occluded};
    });
    assert.deepEqual(result,{followed:true,hidden:true,identical:true,visible:true});
    await page.close();
  }
});
