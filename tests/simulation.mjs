import assert from 'node:assert/strict';
import test from 'node:test';
import '../battle.js';

const module = new WebAssembly.Module(Buffer.from(globalThis.battleWasm, 'base64'));
const countsAt = 60, header = 100, stride = 24, capacity = 124858;
const works = 24100, mine = 24136, sand = 24576, shell = 63538, brain = 67538;
const structuresAt = 108858, shelterAt = 74538, impulseAt = 78538;
const impactsAt = structuresAt + 400 * 10;
const membersAt = 82538, squadsAt = 84538, squadStride = 24, smokeAt = 108538;
const house = (x, y) => [3, x, y, 34, 3];
const tree = (x, y) => [4, x, y, 19, 2];
const rubble = (x, y) => [5, x, y, 34, 3];
const blueSlot = header, redSlot = header + stride; // One-on-one scenarios.
const kinds = 20, hz = 30;
const sum = counts => counts.reduce((a, b) => a + b, 0);
const army = (...counts) => counts.concat(Array(kinds - counts.length).fill(0));
const mixed = Array(kinds).fill(2);
const full = Array.from({length:kinds}, (_,i) => Math.floor((500+i)/kinds));
const platoon = (...types) => {
  const result=army();
  for(const kind of types) result[kind]++;
  return result;
};

function deploy(blue, red, seed = 1, formations = [0, 0], field = {}) {
  const {desert = false, storm = false, city = false, structures = []} = field;
  const api = new WebAssembly.Instance(module, {}).exports;
  api.__wasm_call_ctors?.();
  const ptr = api.blood_alloc(capacity * Float32Array.BYTES_PER_ELEMENT, 16) >>> 0;
  const state = new Float32Array(api.memory.buffer, ptr, capacity);
  state.set([...blue, ...red], countsAt);
  state[22] = (field.hour ?? 6) - 6;
  state[23] = field.seconds ?? 0;
  state[24] = seed;
  state.set(formations, 30);
  state[33] = Number(desert);
  state[34] = Number(storm);
  state[54] = structures.length;
  state[55] = Number(city);
  structures.forEach((record, i) => state.set(record, structuresAt + 10 * i));
  assert.equal(api.battle(ptr, capacity, 0), 0);
  assert.equal(state[25], sum(blue) + sum(red));
  assert.equal(state[26], 0);
  assert.deepEqual(inspect(state), [...blue, ...red]);
  return {
    state,
    step: () => api.battle(ptr, capacity, 1),
    reset: () => api.battle(ptr, capacity, 0),
    preview: () => api.battle(ptr, capacity, 2),
    organize: () => api.battle(ptr, capacity, 3),
  };
}

// Recount independently from individual soldiers, including the last slot.
function inspect(state) {
  const living = Array(2 * kinds).fill(0);
  const buried = [0, 0];
  for (let i = 0; i < state[25]; i++) {
    const at = header + i * stride;
    const [x, y, hp, maxHp, team, kind] = state.subarray(at, at + 6);
    assert.ok(Math.abs(x) <= 1830 && Math.abs(y) <= 858, `Invalid position for soldier ${i}`);
    assert.ok(maxHp > 0 && Number.isFinite(maxHp) && hp >= 0 && hp <= maxHp);
    assert.ok(team === 0 || team === 1);
    assert.ok(Number.isInteger(kind) && kind >= 0 && kind < kinds);
    const status = state[at + 16];
    assert.ok(hp > 0 ? status <= 2 : status === 4 || status === 5);
    if (hp > 0) living[team * kinds + kind]++;
    else if (status === 5) buried[team]++;
  }
  assert.equal(state[27], sum(living.slice(0, kinds)));
  assert.equal(state[28], sum(living.slice(kinds)));
  assert.deepEqual([...state.subarray(40, 42)], buried);
  return living;
}

function fight(blue, red, seed, formations, field) {
  const { state, step } = deploy(blue, red, seed, formations, field);
  // Scattered survivors can now spend several days behind separate ridges.
  const limit = field?.desert ? 420 : 180;
  for (let tick = 1; tick <= limit * hz; tick++) {
    const result = step();
    if (!result && tick % hz !== 0) continue;
    assert.equal(state[26], tick);
    inspect(state);
    const b = state[27], r = state[28];
    assert.equal(result, b ? (r ? 0 : 1) : (r ? 2 : 3));
    if (result) return { result, state };
  }
  assert.fail(`Battle stalled for ${blue} vs ${red} with ${state[27]} blue and ${state[28]} red survivors`);
}

function positions(state) {
  const teams = [[], []];
  for (let i = 0; i < state[25]; i++) {
    const at = header + i * stride;
    const [x, y] = state.subarray(at, at + 2);
    const team = state[at + 4];
    assert.ok(team ? x >= 22 : x <= -22);
    teams[team].push(`${x},${y}`);
  }
  assert.equal(new Set(teams.flat()).size, state[25], 'Units overlap on deployment');
  return teams.map(team => team.sort().join('|'));
}

test('each side can choose any of four distinct formations independently', () => {
  const shapes = [new Set(), new Set()];
  for (let f = 0; f < 4; f++) {
    const [blue, red] = positions(deploy(mixed, mixed, 19, [f, f]).state);
    shapes[0].add(blue);
    shapes[1].add(red);
    assert.equal(positions(deploy(mixed, mixed, 19, [f, 0]).state)[0], blue);
    assert.equal(positions(deploy(mixed, mixed, 19, [0, f]).state)[1], red);
  }
  assert.deepEqual(shapes.map(s => s.size), [4, 4]);
});

test('armies of 1 through 500 deploy with unique positions and start fighting', () => {
  for (let n = 1; n <= 500; n++) {
    const game = deploy(army(n), army(501 - n), n, [n % 4, (n + 1) % 4]);
    positions(game.state);
    assert.equal(game.step(), 0);
    inspect(game.state);
  }
});

test('manually positioned assault troops move from the player-selected coordinates', () => {
  const {state, step} = deploy(army(1), army(1));
  state.set([-74, 45], header);
  state.set([74, 45], header + stride);
  assert.equal(step(), 0);
  assert.ok(state[header] > -74 && state[header] < -73);
  assert.ok(state[header + stride] < 74 && state[header + stride] > 73);
  assert.equal(state[header + 1], 45);
  assert.equal(state[header + stride + 1], 45);
});

test('enemy reports resolve ties by roster order even after a flank', () => {
  // All three units are at sector centers. The two enemies are outside
  // the local 3x3 search and the first in the roster is scanned last.
  for (const side of [0, 1]) {
    const {state:s, step} = side ? deploy(army(2), army(1)) : deploy(army(1), army(2));
    const scout = header + (side ? 2 : 0) * stride;
    const first = header + (side ? 0 : 1) * stride;
    const sign = side ? -1 : 1;
    s.set([-40 * sign, 40], scout);
    s.set([120 * sign, 40], first);
    s.set([-200 * sign, 40], first + stride);
    step();
    assert.equal(s[scout + 7], side ? 0 : 1);
  }
});

test('neighboring allied sectors still supply collisions, officers, lights and patients', () => {
  const {state:s, step} = deploy(platoon(0, 0, 12, 17, 19), army(1));
  // The first pair straddles a sector boundary. The support units are
  // outside collision range but within 80 units of the wounded soldier.
  s.set([-85, -35, 30], header);
  s.set([-75, -25], header + stride);
  s.set([-135, 10], header + 2 * stride);
  s.set([-120, 21], header + 3 * stride);
  s.set([-50, -85], header + 4 * stride);
  step();
  assert.ok(s[header + 1] < -35 && s[header + stride + 1] > -25);
  assert.ok(s[header + 23] > 0 && s[brain] > 0);
  assert.ok(s[header + 4 * stride] < -50, 'Medic should move toward the wounded ally in the next sector');
});

test('identical rosters, formations and seed reproduce the entire final state', () => {
  const replay = () => fight(mixed, mixed, 732, [2, 3]);
  assert.deepEqual(replay(), replay());
});

test('500 vs 500 use every slot and fight to complete defeat in each formation', () => {
  for (let f = 0; f < 4; f++) {
    positions(deploy(full, full, 65535, [f, f]).state);
    const storm = f === 0;
    const {state} = fight(full, full, 65535, [f, f], {desert: storm, storm});
    assert.equal(state[25], 1000);
    assert.equal(state[39],Math.fround(state[26]/(72*hz)));
    assert.ok(state[39]>=1, 'Expected a full day and night');
    if (storm) {
      assert.ok(state[39]>=2, 'Expected a multi-day desert battle');
      assert.ok(state[40] > 0 && state[41] > 0);
    }
  }
});

test('invalid rosters and formation choices are rejected', () => {
  const {state, reset} = deploy(army(500), army(1));
  for (const [at, value] of [[79, 1], [99, 501], [80, -1], [60, 2.5], [30, 4], [31, -1]]) {
    const previous = state[at];
    state[at] = value;
    assert.equal(reset(), -1, `Accepted value ${value} at index ${at}`);
    state[at] = previous;
  }
});

test('reset reuses the browser buffer without retaining hits or rockets', () => {
  const game = deploy(mixed, mixed, 145, [1, 2]);
  const initial = game.state.slice();
  for (let i = 0; i < 180; i++) game.step();
  assert.equal(game.reset(), 0);
  assert.deepEqual(game.state, initial);
  const smaller = [...army(0, 1), ...army(1)];
  game.state.set(smaller, countsAt);
  assert.equal(game.reset(), 0);
  assert.equal(game.state[25], 2);
  assert.deepEqual(inspect(game.state), smaller);
});

test('all twenty classes resolve duels against every opposing class', () => {
  for (let blue = 0; blue < kinds; blue++) {
    for (let red = 0; red < kinds; red++) {
      const b = army(), r = army();
      b[blue] = r[red] = 1;
      fight(b, r, 1 + blue * kinds + red);
    }
  }
});

test('cavalry and marksmen can close the distance from either side', () => {
  fight(army(0, 0, 6), army(0, 9), 42);
  fight(army(0, 9), army(0, 0, 6), 42);
});

test('overwhelming numbers can win on either side', () => {
  assert.equal(fight(army(20), army(1), 123).result, 1);
  assert.equal(fight(army(1), army(20), 123).result, 2);
});

// Give the blue rifleman a single shot with fixed positions and RNG so
// differences come from the weather, injury or cover being compared.
function shot({storm = false, distance = 80, cover = 0, wound = 0, tick = 1, roll = 0, hour = 12} = {}) {
  const {state: s, step} = deploy(army(0, 0, 0, 1), army(1), 42, [0, 0], {desert: true, storm, hour});
  // Isolate weather and cover from the dune at the center of Dustfall.
  s.fill(0, sand, sand + 161 * 121);
  s.set([-distance / 2, 0], blueSlot);
  s.set([distance / 2, 0], redSlot);
  s.set([cover, distance / 2, 0], works);
  s[blueSlot + 6] = 0;
  s[blueSlot + 13] = wound;
  s[26] = tick - 1;
  s[29] = roll;
  assert.equal(step(), 0);
  return s;
}

test('storm limits target acquisition and causes misses at close range', () => {
  const clear = shot({distance: 140});
  const storm = shot({storm: true, distance: 140});
  assert.ok(storm[35] > clear[35] && storm[37] < clear[37]);
  assert.equal(clear[blueSlot + 7], 1);
  assert.equal(storm[blueSlot + 7], -1);
  assert.equal(storm[44], 0);
  const near = shot({storm: true});
  assert.equal(near[44], 1);
  assert.equal(near[45], 1);
  assert.equal(near[blueSlot + 17], near[26]);
  assert.equal(clear[45], 0);
  assert.ok(clear[redSlot + 2] < clear[redSlot + 3]);
});

test('the default 72-second cycle fades through twilight and changes sight and accuracy', () => {
  const at = tick => shot({hour: 6, tick, roll: 10});
  const night = at(1620), day = at(540);
  assert.equal(at(900)[36],0);
  assert.ok(at(1000)[36] > 0 && at(1000)[36] < .5);
  assert.equal(at(1080)[36],.5);
  assert.equal(at(2025)[36],1);
  assert.equal(at(2160)[36],.5);
  assert.equal(at(2160)[39],1);
  assert.equal(at(2295)[36],0);
  assert.ok(night[36] > day[36] && night[37] < day[37]);
  assert.equal(night[45], 1);
  assert.equal(day[45], 0);
  assert.equal(day[39], .25);
});

test('the chosen starting light and day length persist through a rematch on every map', () => {
  for (const field of [{}, {structures:[house(0,0)]}, {city:true}, {desert:true,storm:true}]) {
    for (const seconds of [36,72,144,300]) {
      const {state:s,step,reset,preview} = deploy(army(1), army(1), 2, [0,0], {...field,hour:0,seconds});
      assert.equal(s[36],1);
      assert.equal(s[39],-.25);
      s[26]=seconds*hz/2-1;
      step();
      assert.equal(s[39],.25);
      assert.equal(s[36],0);
      reset();
      assert.equal(s[39],-.25);
      s[22]=12;
      preview();
      assert.equal(s[26],0);
      assert.equal(s[39],.5);
      assert.equal(s[36],.5);
    }
  }
});

test('a nearby signal lamp restores night sight and aim until its carrier falls', () => {
  function fire(distance, offset, crawling = false) {
    const blue = army(), red = army();
    blue[12] = blue[14] = red[10] = 1;
    const {state: s, step} = deploy(blue, red);
    const lamp = header, destroyer = header + stride, tank = header + 2 * stride;
    s.set([-90, offset], lamp);
    s.set([-90, 0], destroyer);
    s.set([-90 + distance, 0], tank);
    if (crawling) {
      s[lamp + 2] = 1;
      s[lamp + 16] = 2;
    }
    s[destroyer + 6] = 0;
    s[26] = 1619;
    s[29] = 10;  // The same roll misses in darkness and hits in lamplight.
    assert.equal(step(), 0);
    return {light:s[destroyer + 23], target:s[destroyer + 7], missed:s[45], damage:s[tank + 3] - s[tank + 2]};
  }
  assert.equal(fire(180, 100).target, -1);
  const lit = fire(180, 24);
  assert.equal(lit.target, 2);
  assert.ok(lit.damage > 0);
  assert.ok(lit.light > fire(180, 56).light);
  assert.equal(fire(180, 24, true).target, -1);
  assert.equal(fire(120, 100).missed, 1);
  assert.equal(fire(120, 24).missed, 0);
});

test('dune crests screen rifles but permit indirect mortar fire and elevated shots', () => {
  function opening(kind, ridge, height = 0) {
    const {state:s, step} = deploy(platoon(kind), platoon(0), 23, [0,0], {desert:true,hour:12});
    s.fill(0,sand,sand+161*121);
    s.set([-60,0],blueSlot);
    s.set([60,0],redSlot);
    s[sand+60*161+80] = ridge;
    s[sand+60*161+78] = height;
    s[blueSlot+6] = 0;
    step();
    return s;
  }
  const hidden = opening(3,24);
  assert.equal(hidden[blueSlot+7],-1);
  assert.equal(hidden[44],0);
  assert.ok(hidden[blueSlot]>-60);
  assert.equal(opening(3,0)[44],1);
  assert.equal(opening(3,24,48)[44],1);
  const battery = opening(18,24);
  assert.equal(battery[blueSlot+7],-1);
  assert.equal(battery[56],1);
  assert.notEqual(battery[shell],60,'An unseen target should cause mortar scatter');
});

test('a screened enemy gives way to an exposed target within rifle range', () => {
  for (const desert of [false,true]) {
    const structures = desert ? [] : [house(0,0)];
    const {state:s, step} = deploy(platoon(3), platoon(0,0), 23, [0,0], {desert,structures,hour:12});
    s.fill(0,sand,sand+161*121);
    if(desert) s[sand+60*161+80] = 48;
    s.set([-60,0],blueSlot);
    s.set([50,0],redSlot);
    s.set([-60,120],redSlot+stride);
    s[blueSlot+6] = 0;
    step();
    assert.equal(s[blueSlot+7],2);
    assert.equal(s[redSlot+2],s[redSlot+3]);
    assert.ok(s[redSlot+stride+2]<s[redSlot+stride+3]);
  }
});

test('advancing troops skirt a deep hollow, slow on a steep climb and keep pace on a plateau', () => {
  function advance(base, ahead, width) {
    const {state:s, step} = deploy(platoon(0),platoon(0), 24, [0,0], {desert:true,storm:true,hour:12});
    s.set([-30,0],blueSlot);
    s.set([115,0],redSlot);
    s.fill(base,sand,sand+161*121);
    for(let y=60-width;y<=60+width;y++) s.fill(ahead,sand+y*161+80,sand+y*161+82);
    step();
    return [s[blueSlot]+30,s[blueSlot+1]];
  }
  const flat=advance(0,0,0);
  assert.deepEqual(advance(80,80,0),flat);
  const climb=advance(0,30,3);
  assert.ok(climb[0]>0 && climb[0]<flat[0]);
  const bend=advance(0,-20,0);
  assert.ok(bend[0]>0 && Math.abs(bend[1])>.2);
});

test('both earthwork types reduce damage from incoming fire', () => {
  const open = shot();
  for (const cover of [1, 2]) {
    const protectedUnit = shot({cover});
    assert.equal(protectedUnit[redSlot + 14], cover);
    assert.equal(protectedUnit[46], 1);
    assert.ok(protectedUnit[redSlot + 2] > open[redSlot + 2]);
    assert.ok(protectedUnit[redSlot + 2] < protectedUnit[redSlot + 3]);
  }
});

test('a deployed garrison uses distinct windows and admits neither armor nor enemies', () => {
  const {state:s, preview} = deploy(platoon(8,3,3,3,3), platoon(3), 1, [0,0], {structures:[house(-50,0)]});
  // The tank deploys first. Fill the house before bringing up the enemy.
  for (let j=0; j<5; j++) s.set([-50,0],header+j*stride);
  assert.equal(preview(),0);
  assert.equal(s[shelterAt],0);
  const occupants = [1,2,3,4].filter(j=>s[shelterAt+4*j]===1);
  assert.equal(occupants.length,3);
  assert.deepEqual(occupants.map(j=>s[shelterAt+4*j+1]).sort(),[0,1,2]);
  // Leave a free window. A hostile soldier cannot share the garrison.
  for (const j of [3,4]) s.set([-180,0],header+j*stride);
  s.set([-50,0],header+5*stride);
  assert.equal(preview(),0);
  assert.equal(s[shelterAt+20],0);
  assert.equal(s[shelterAt+12],0);
  assert.equal(s[shelterAt+16],0);
  assert.equal(s[header+3*stride+14],0);
  assert.equal(s[structuresAt+8],2);
  assert.equal(s[26],0);
});

test('riflemen shoot from shelter while buildings and trees reduce return fire', () => {
  function exchange(structures) {
    const {state:s,step} = deploy(platoon(3),platoon(3),1,[0,0],{structures});
    s.set([-60,0],blueSlot);
    s.set([60,0],redSlot);
    s[blueSlot+6]=s[redSlot+6]=0;
    s[29]=0;
    step();
    assert.equal(s[44],2);
    assert.equal(s[blueSlot+8],1);
    assert.ok(s[redSlot+2]<s[redSlot+3]);
    return s;
  }
  const open=exchange([]), inside=exchange([house(-60,0)]), behind=exchange([tree(-60,0)]);
  assert.equal(inside[blueSlot+14],3);
  assert.equal(behind[blueSlot+14],4);
  assert.ok(inside[blueSlot+2]>behind[blueSlot+2]);
  assert.ok(behind[blueSlot+2]>open[blueSlot+2]);
  assert.ok(inside[blueSlot+2]<inside[blueSlot+3]);
});

test('riflemen detour to nearby cover and do not wait forever in distant buildings', () => {
  for (const cover of [house,tree]) {
    const {state:s,step} = deploy(platoon(3),platoon(0),1,[0,0],{structures:[cover(-180,40)]});
    s.set([-225,0],blueSlot);
    s.set([100,0],redSlot);
    for (let i=0; i<150 && !s[shelterAt]; i++) assert.equal(step(),0);
    assert.equal(s[shelterAt],1);
    assert.ok(s[blueSlot+1]>0);
  }
  fight(platoon(3),platoon(3),42,[0,0],{structures:[house(-315,0),house(315,0)]});
});

test('tank fire releases occupants, leaving usable rubble only where buildings stood', () => {
  for (const cover of [house,tree]) {
    const {state:s,step,reset} = deploy(platoon(8),platoon(17),1,[0,0],{structures:[cover(40,0)]});
    const hp=structuresAt+5, destroyed=structuresAt+7, initial=s[hp];
    s.set([-40,0],blueSlot);
    s.set([40,0],redSlot);
    for (let n=0; n<3 && !s[destroyed]; n++) {
      const before=s[hp];
      s[blueSlot+6]=0;
      assert.equal(step(),0);
      assert.ok(s[hp]<before);
    }
    assert.equal(s[hp],0);
    assert.equal(s[destroyed],s[26]);
    assert.equal(s[redSlot+14],0);
    assert.equal(s[shelterAt+4],0);
    assert.equal(step(),0);
    assert.equal(s[redSlot+14],cover===house?5:0);
    assert.equal(s[shelterAt+4],cover===house?1:0);
    assert.equal(reset(),0);
    assert.equal(s[hp],initial);
    assert.equal(s[destroyed],0);
  }
});

test('starting ruins shelter foot troops, exclude armor and stay ruined after reset', () => {
  const {state:s,preview,reset}=deploy(platoon(0,8,12,18),platoon(3),1,[0,0],
    {city:true,structures:[rubble(-100,0)]});
  for(let j=0;j<4;j++) s.set([-100,0],header+j*stride);
  assert.equal(preview(),0);
  assert.equal(s[structuresAt+5],0);
  assert.equal(s[structuresAt+8],3);
  for(let j=0;j<4;j++) {
    const i=header+j*stride;
    assert.equal(s[i+14],s[i+5]===8?0:5);
  }
  assert.equal(reset(),0);
  assert.equal(s[structuresAt],5);
  assert.equal(s[structuresAt+5],0);
  assert.equal(s[structuresAt+8],0);
});

test('rubble absorbs some rifle and blast damage while intact walls absorb more', () => {
  function remaining(cover,blast) {
    const {state:s,step}=deploy(platoon(3),platoon(17),1,[0,0],
      {city:true,structures:cover?[cover(60,0)]:[]});
    s.set([-60,0],blueSlot);
    s.set([60,0],redSlot);
    // Keep the mine off center so even the unprotected target survives.
    if(blast) s.set([77,0,1,0],mine);
    else s[blueSlot+6]=0;
    assert.equal(step(),0);
    assert.equal(s[blast?57:44],1);
    return s[redSlot+2];
  }
  for(const blast of [false,true]) {
    const exposed=remaining(null,blast), partial=remaining(rubble,blast), sheltered=remaining(house,blast);
    assert.ok(exposed<partial && partial<sheltered);
  }
});

test('Ashwick walls block rifle shots but mortars can fire over them', () => {
  function opening(kind,cover) {
    const battle=deploy(platoon(kind),platoon(3),13,[0,0],{city:true,structures:[cover(0,0)]});
    const s=battle.state;
    s.set([-68,0],blueSlot);
    s.set([68,0],redSlot);
    s[blueSlot+6]=s[redSlot+6]=0;
    battle.step();
    return battle;
  }
  const {state:s,step}=opening(3,house);
  assert.equal(s[44],0);
  assert.equal(s[blueSlot+2],s[blueSlot+3]);
  assert.equal(s[redSlot+2],s[redSlot+3]);
  for(let n=0;n<10*hz && !s[44];n++) step();
  const moved=(i,x)=>Math.hypot(s[i]-x,s[i+1])>1;
  assert.ok(moved(blueSlot,-68) || moved(redSlot,68));
  assert.ok(s[44]>0,'The riflemen should find a firing position');
  assert.equal(opening(3,rubble).state[44],2);
  assert.equal(opening(18,house).state[56],1);
});

test('Ashwick riflemen move between houses and seek nearby ruins on the advance', () => {
  for(const next of [house,rubble]) {
    // Walking directly towards the enemy would miss the second position.
    const {state:s,step}=deploy(platoon(3),platoon(0),7,[0,0],
      {city:true,structures:[house(-420,0),next(-325,40)]});
    s.set([-420,0],blueSlot);
    s.set([420,0],redSlot);
    assert.equal(step(),0);
    assert.equal(s[shelterAt],1);
    for(let n=0;n<20*hz && s[shelterAt]!==2;n++) assert.equal(step(),0);
    assert.equal(s[shelterAt],2);
    assert.equal(s[blueSlot+14],next===house?3:5);
    assert.equal(s[structuresAt+8],0);
  }
});

test('Ashwick groups nearby infantry after deployment and replaces a fallen squad leader', () => {
  const {state:s,preview,step}=deploy(platoon(0,0,0,0,0,0,2,17,18,19),army(4),17,[0,0],{city:true});
  // Interleave the two clusters in roster order so the last manual positions
  // must determine who advances together. Put the support crew right beside them.
  const groups=[[],[]];
  for(let j=0;j<s[32];j++) {
    const i=header+j*stride, group=j%2;
    if(s[i+5]===0) groups[group].push(j);
    s.set([-400+12*j,group?145:-145],i);
  }
  assert.equal(preview(),0);
  assert.equal(step(),0);
  const squad=j=>s[membersAt+2*j];
  for(const group of groups) {
    const id=squad(group[0]);
    assert.ok(id>0);
    const q=squadsAt+(id-1)*squadStride;
    for(const j of group) {
      assert.equal(squad(j),id);
      assert.equal(s[q+s[membersAt+2*j+1]],j+1);
    }
  }
  assert.notEqual(squad(groups[0][0]),squad(groups[1][0]));
  for(let j=0;j<s[32];j++) if(s[header+j*stride+5]!==0) assert.equal(squad(j),0);
  const q=squadsAt+(squad(groups[0][0])-1)*squadStride;
  const leader=s[q+5]-1;
  assert.ok(groups[0].includes(leader));
  s[header+leader*stride+10]=100;
  step();
  step();
  assert.notEqual(s[q+5]-1,leader);
  assert.ok(groups[0].includes(s[q+5]-1));
});

test('squads close gaps on the march on open ground, in the desert, at the depot and in town', () => {
  for(const field of [{},{desert:true},{structures:[tree(280,230),house(-220,-300)]},{city:true}]) {
    const {state:s,step}=deploy(army(2),army(1),9,[0,0],field);
    s.set([-340,-50],header);
    s.set([-340,50],header+stride);
    for(let n=0;n<100;n++) assert.equal(step(),0);
    const gap=Math.hypot(s[header]-s[header+stride],s[header+1]-s[header+stride+1]);
    assert.ok(gap>=18 && gap<70,`Gap after advancing was ${gap}`);
    assert.ok(s[header]>-340 && s[header+stride]>-340);
    assert.equal(s[0],1);
    assert.equal(s[membersAt],s[membersAt+2]);
  }
});

function assign(s,id,indices) {
  indices.forEach((j,rank)=>s.set([id,rank],membersAt+2*j));
}

function checkSquad(s,indices) {
  const id=s[membersAt+2*indices[0]];
  assert.ok(id>=1 && id<=s[0]);
  const q=squadsAt+(id-1)*squadStride;
  assert.deepEqual([...s.slice(q,q+5)].filter(Boolean),indices.map(j=>j+1));
  indices.forEach((j,rank)=>assert.deepEqual([...s.slice(membersAt+2*j,membersAt+2*j+2)],[id,rank]));
  assert.equal(s[q+5],indices[0]+1);
  assert.equal(s[q+6],indices.length);
  return q;
}

test('automatic groups separate infantry, cavalry, recon vehicles and armour on each side', () => {
  const roster=platoon(0,3,2,5,7,13,8,11,17,18,19);
  const {state:s,organize}=deploy(roster,roster);
  for(let j=0;j<s[25];j++) {
    const sign=j<s[32]?-1:1;
    s.set([sign*(300+18*(j%4)),18*Math.floor(j/4)],header+j*stride);
  }
  assert.equal(organize(),0);
  assert.equal(s[0],8);
  for(const start of [0,s[32]]) {
    const units=Array.from({length:s[32]},(_,j)=>start+j);
    for(const kinds of [[0,3],[2,5],[7,13],[8,11]]) {
      const pair=units.filter(j=>kinds.includes(s[header+j*stride+5]));
      checkSquad(s,pair);
    }
    for(const j of units) if(s[header+j*stride+5]>=17) assert.equal(s[membersAt+2*j],0);
  }
});

test('editing both armies previews mixed squads, independent units and leaders without advancing time', () => {
  const {state:s,organize,preview,step,reset}=deploy(platoon(0,0,0,0,0,6,17,19),army(2));
  const initial=s.slice();
  const plan=order=>{
    s.fill(0,membersAt,squadsAt);
    assign(s,1000,order);
    assign(s,-1,[3]);
    assign(s,42,[4]);
    assign(s,7,[9,8]);
    assert.equal(organize(),0);
    assert.equal(s[0],4);
    checkSquad(s,order);
    checkSquad(s,[0,2]);
    checkSquad(s,[4]);
    checkSquad(s,[9,8]);
    assert.equal(s[membersAt+6],0);
    assert.deepEqual(s.slice(24,membersAt),initial.slice(24,membersAt));
  };
  plan([6,7,1,5]);
  plan([1,5,7,6]);
  assert.equal(preview(),0);
  assert.equal(step(),0);
  assert.equal(s[0],4);
  checkSquad(s,[1,5,7,6]);
  checkSquad(s,[9,8]);
  assert.equal(s[membersAt+6],0);
  assert.equal(organize(),-1);
  assert.equal(s[26],1);
  assert.equal(reset(),0);
  assert.deepEqual(s,initial);
});

test('a hand-picked squad regroups beyond automatic matching distance', () => {
  const {state:s,organize,step}=deploy(army(2),army(1));
  s.set([-435,-95],header);
  s.set([-435,95],header+stride);
  assign(s,99,[1,0]);
  assert.equal(organize(),0);
  const q=checkSquad(s,[1,0]);
  for(let n=0;n<150;n++) assert.equal(step(),0);
  assert.ok(Math.hypot(s[header]-s[header+stride],s[header+1]-s[header+stride+1])<140);
  assert.equal(s[q+5],2);
  s[header+stride+10]=100;
  step();
  step();
  assert.equal(s[q+5],1);
});

test('a squad plan rejects duplicate or missing ranks, overfilling, invalid IDs and enemy members', () => {
  const {state:s,organize}=deploy(army(6),army(1));
  for(const entries of [
    [[0,1,0],[1,1,0]], [[0,1,0],[1,1,2]], [[0,1,-1]], [[0,1,0.5]],
    [[0,1001,0]], [[0,-2,0]], [[0,1.5,0]], [[0,1,0],[6,1,1]],
    Array.from({length:6},(_,j)=>[j,1,j]),
  ]) {
    s.fill(0,membersAt,squadsAt);
    for(const [j,id,rank] of entries) s.set([id,rank],membersAt+2*j);
    assert.equal(organize(),-1,`Accepted invalid plan ${entries}`);
    assert.equal(s[26],0);
  }
});

test('both 500-unit armies can explicitly organize every slot including the last soldier', () => {
  const {state:s,organize,step}=deploy(full,full);
  for(let j=0;j<1000;j++) assign(s,j+1,[j]);
  assert.equal(organize(),0);
  assert.equal(s[0],1000);
  checkSquad(s,[999]);
  assert.ok(s.subarray(smokeAt).every(v=>v===0));
  for(let j=0;j<1000;j+=5) assign(s,1000-j,[j+4,j+3,j+2,j+1,j]);
  assert.equal(organize(),0);
  assert.equal(s[0],200);
  for(let j=0;j<1000;j+=5) checkSquad(s,[j+4,j+3,j+2,j+1,j]);
  assert.equal(step(),0);
  assert.equal(s[0],200);
  checkSquad(s,[999,998,997,996,995]);
  inspect(s);
});

test('choosing independent deployment for everyone prevents automatic regrouping at launch', () => {
  const {state:s,organize,step}=deploy(army(3),army(3));
  for(let j=0;j<s[25];j++) assign(s,-1,[j]);
  assert.equal(organize(),0);
  assert.equal(step(),0);
  assert.equal(s[0],0);
  assert.ok(s.subarray(membersAt,squadsAt).every(v=>v===0));
});

test('a player-selected tank can lead an urban squad but only its infantry throw grenades', () => {
  for(const rifles of [0,1,2]) {
    const {state:s,organize,step}=deploy(platoon(8,...Array(rifles).fill(3)),platoon(3),7,[0,0],
      {city:true,structures:[house(50,0)]});
    const members=Array.from({length:1+rifles},(_,j)=>j);
    s.set([-22,0],header);
    for(let j=1;j<=rifles;j++) s.set([-40,j===1?18:-18],header+j*stride);
    s.set([50,0],header+s[32]*stride);
    assign(s,5,members);
    assert.equal(organize(),0);
    const q=checkSquad(s,members);
    assert.equal(step(),0);
    assert.equal(s[q+5],1);
    assert.equal(s[1],0);
    assert.equal(s[2],Number(rifles===2));
    if(rifles===2) assert.equal(s[header+(s[q+16]-1)*stride+5],3);
  }
});

test('a squad screens a street crossing with one temporary smoke cloud', () => {
  const {state:s,step,reset}=deploy(army(3),platoon(8),11,[0,0],{city:true});
  const enemy=header+3*stride;
  for(let j=0;j<3;j++) s.set([-74,22*(j-1)],header+j*stride);
  s.set([135,0],enemy);
  s[enemy+6]=1000;
  for(let n=0;n<60 && !s[1];n++) assert.equal(step(),0);
  assert.equal(s[1],1);
  const launch=s[26];
  assert.equal(s[smokeAt],launch);
  assert.equal(s[smokeAt+5],0);
  assert.equal(s[4],1);
  const [x,y]=s.subarray(smokeAt+3,smokeAt+5);
  // At the central junction the landing point must lie on a street axis.
  assert.ok(Math.min(Math.abs(.8660254*x+.5*y),Math.abs(.8660254*y-.5*x))<.01);
  while(s[26]<launch+34) assert.equal(step(),0);
  assert.equal(s[smokeAt+5],43);
  assert.equal(s[enemy+7],-1);
  while(s[26]<launch+108) assert.equal(step(),0);
  assert.ok([0,1,2].filter(j=>s[header+j*stride]>-30).length>=2);
  while(s[26]<launch+139) assert.equal(step(),0);
  assert.equal(s[smokeAt+5],0);
  assert.equal(s[1],1);
  assert.equal(s[4],0);
  assert.equal(reset(),0);
  assert.deepEqual([...s.slice(0,5)],[0,0,0,0,0]);
  assert.ok(s.subarray(membersAt,structuresAt).every(v=>v===0));
  assert.ok(s.subarray(112858).every(v=>v===0));
});

test('smoke blocks direct fire from either side but permits indirect and close fire', () => {
  function exchange(kind,distance,offset) {
    const {state:s,step}=deploy(platoon(kind),platoon(3),1,[0,0],{city:true});
    s.set([-distance/2,0],blueSlot);
    s.set([distance/2,0],redSlot);
    s[26]=40;
    s[1]=s[4]=1;
    s.set([1,-65,0,0,offset,43,1],smokeAt);
    s[blueSlot+6]=s[redSlot+6]=0;
    step();
    return s;
  }
  const screened=exchange(3,120,0);
  assert.equal(screened[44],0);
  assert.equal(screened[blueSlot+7],-1);
  assert.equal(screened[redSlot+7],-1);
  assert.equal(exchange(3,120,65)[44],2);
  assert.equal(exchange(3,35,0)[44],2);
  assert.equal(exchange(18,120,0)[56],1);
  assert.equal(exchange(18,45,0)[44],0, 'A mortar crew using sidearms needs a clear shot');
});

test('an occupied window draws a delayed grenade before the squad storms the house', () => {
  const {state:s,step,reset}=deploy(platoon(3,3,3),platoon(3,3),7,[0,0],{city:true,structures:[house(50,0)]});
  const defender=header+3*stride;
  for(let j=0;j<3;j++) s.set([-25,22*(j-1)],header+j*stride);
  s.set([50,0],defender);
  s.set([475,0],defender+stride);
  // Isolate the grenade from ordinary rifle damage and keep one enemy
  // outside the building so the simulation can continue after the blast.
  for(let j=0;j<5;j++) s[header+j*stride+6]=1000;
  for(let n=0;n<40 && !s[2];n++) assert.equal(step(),0);
  assert.equal(s[2],1);
  const q=squadsAt+(s[membersAt]-1)*squadStride, launch=s[26];
  assert.equal(s[q+11],1);
  assert.equal(s[q+12],launch);
  assert.equal(s[q+15],s[shelterAt+3*4+1]);
  const thrower=s[q+16]-1;
  assert.ok(thrower>=0 && thrower<3);
  s[header+thrower*stride+10]=100;
  while(s[26]<launch+25) {
    assert.equal(step(),0);
    assert.equal(s[3],0);
    for(let j=0;j<3;j++) assert.ok(Math.hypot(s[header+j*stride]-50,s[header+j*stride+1])>=34);
  }
  assert.equal(s[defender+2],s[defender+3]);
  assert.equal(step(),0);
  assert.equal(s[3],1);
  assert.equal(s[q+22],s[26]);
  assert.ok(s[defender+2]<s[defender+3]);
  assert.equal(s[defender+stride+2],s[defender+stride+3]);
  assert.ok(s[structuresAt+5]>0);
  for(let n=0;n<120 && s[structuresAt+9]!==1;n++) assert.equal(step(),0);
  assert.equal(s[structuresAt+9],1);
  assert.equal(s[2],1);
  assert.equal(s[3],1);
  assert.equal(reset(),0);
  assert.ok(s.subarray(membersAt,structuresAt).every(v=>v===0));
  assert.ok(s.subarray(112858).every(v=>v===0));
});

test('two squads avoid duplicate throws and a defender who leaves the room escapes', () => {
  const {state:s,step}=deploy(army(10),platoon(3),9,[0,0],{city:true,structures:[house(50,0)]});
  for(let j=0;j<10;j++) s.set([-20-15*(j%2),16*(Math.floor(j/2)-2)],header+j*stride);
  const defender=header+10*stride;
  s.set([50,0],defender);
  // Isolate the grenade from the assault section's automatic fire.
  for(let j=0;j<=10;j++) s[header+j*stride+6]=1000;
  assert.equal(step(),0);
  assert.equal(s[0],2);
  assert.equal(s[2],1);
  for(let t=0;t<10;t++) step();
  s.set([290,0],defender);
  while(s[26]<27) assert.equal(step(),0);
  assert.equal(s[2],1);
  assert.equal(s[3],1);
  assert.equal(s[defender+2],s[defender+3]);
});

test('squads do not grenade rubble, vacant houses or buildings outside Ashwick', () => {
  for(const [city,plot,x] of [[true,rubble,50],[true,house,230],[false,house,50]]) {
    const {state:s,step}=deploy(army(3),platoon(3),7,[0,0],{city,structures:[plot(50,0)]});
    for(let j=0;j<3;j++) s.set([-25,22*(j-1)],header+j*stride);
    s.set([x,0],header+3*stride);
    for(let n=0;n<20;n++) assert.equal(step(),0);
    assert.equal(s[2],0);
    if(!city) assert.deepEqual([...s.slice(0,5)],[1,0,0,0,0]);
  }
});

test('opposing urban platoons fight to a decision among rows of houses and rubble', () => {
  const structures=[];
  for(const x of [-225,-125,-25,75,175,275]) {
    structures.push(house(x,-95),x===75?rubble(x,0):house(x,0),house(x,95));
  }
  for(const troops of [platoon(3,3,3,3),mixed]) {
    fight(troops,troops,912,[0,1],{city:true,structures});
  }
});

// The house sprite occupies an 82 by 60 lot rotated along the streets.
const streetPoint = (u,v) => [.8660254*u-.5*v,.5*u+.8660254*v];
const insideHouse = (x,y) => Math.abs(.8660254*x+.5*y)<=41 && Math.abs(.8660254*y-.5*x)<=30;

test('the same rotated corners govern garrisons and rifle sight lines', () => {
  const field = {structures:[house(0,0)],hour:12};
  const {state:s,preview} = deploy(platoon(3,3),platoon(0),9,[0,0],field);
  s.set(streetPoint(39,29),header);
  s.set(streetPoint(0,32),header+stride);
  preview();
  assert.equal(s[shelterAt],1);
  assert.equal(s[shelterAt+4],0);
  for(const v of [29,31]) {
    const {state,step} = deploy(platoon(3),platoon(0),9,[0,0],field);
    state.set(streetPoint(-64,v),blueSlot);
    state.set(streetPoint(64,v),redSlot);
    state[blueSlot+6]=0;
    step();
    assert.equal(state[44],v===29?0:1);
  }
});

test('tanks take a detour and blast impulses stop at the same intact wall', () => {
  const field = {structures:[house(0,0)]};
  const {state:s,step} = deploy(platoon(8),platoon(0),9,[0,0],field);
  s.set([-170,0],blueSlot);
  s.set([240,0],redSlot);
  s[brain+6+1]=1500;
  s[blueSlot+6]=1500;
  for(let n=0;n<1000 && s[blueSlot]<60;n++) {
    assert.equal(step(),0);
    assert.ok(!insideHouse(s[blueSlot],s[blueSlot+1]));
    assert.equal(s[shelterAt],0);
  }
  assert.ok(s[blueSlot]>=60);
  assert.ok(s[structuresAt+5]>0);

  const blast = deploy(platoon(0),platoon(0),9,[0,0],field);
  blast.state.set([-64,0],blueSlot);
  blast.state.set([1,76,0,18],impulseAt);
  for(let n=0;n<19;n++) {
    blast.step();
    assert.ok(!insideHouse(blast.state[blueSlot],blast.state[blueSlot+1]));
  }
  assert.ok(blast.state[blueSlot]>-64 && blast.state[blueSlot]<-47);
});

test('a tank can drive through the opening it blasted in a house', () => {
  const {state:s,step}=deploy(platoon(8),platoon(0),9,[0,0],{structures:[house(0,0)],hour:12});
  s.set([-98,0],blueSlot);
  s.set([80,0],redSlot);
  s[brain+7]=1500;
  for(let n=0;n<150 && !s[structuresAt+7];n++) {
    assert.equal(step(),0);
    assert.ok(!insideHouse(s[blueSlot],s[blueSlot+1]));
  }
  assert.ok(s[structuresAt+7]>0);
  s.set([220,0],redSlot);
  let crossed=false;
  for(let n=0;n<550 && s[blueSlot]<60;n++) {
    assert.equal(step(),0);
    if(insideHouse(s[blueSlot],s[blueSlot+1])) crossed=true;
  }
  assert.ok(crossed && s[blueSlot]>=60);
});

test('mounted scouts meet at a corner instead of circling the same block', () => {
  for(const degrees of [0, 30, 60, 75, 90, 120, 150]) {
    const angle=degrees*Math.PI/180;
    const {state:s,step}=deploy(platoon(2),platoon(2),12,[0,0],{city:true,structures:[house(0,0)]});
    for(const [i,k] of [[blueSlot,-200],[redSlot,200]]) s.set([k*Math.cos(angle),k*Math.sin(angle)],i);
    let result=0;
    for(let n=0;n<30*hz && !result;n++) {
      result=step();
      for(const i of [blueSlot,redSlot]) assert.ok(!insideHouse(s[i],s[i+1]));
    }
    assert.ok(result,'Opponents circled the house');
  }
});

test('mounted scouts take the open side of houses that meet the map boundary', () => {
  for(const [x,y] of [[0,840],[0,-840],[1812,0],[-1812,0]]) {
    const block=house(x,y);
    const {state:s,step}=deploy(platoon(2),platoon(2),172,[0,0],{city:true,structures:[block]});
    // Both scouts start on a line running through the closed side.
    const start=along=>x?[Math.sign(x)*1825,along]:[along,Math.sign(y)*853];
    s.set(start(-200),blueSlot);
    s.set(start(200),redSlot);
    let result=0;
    for(let n=0;n<30*hz && !result;n++) {
      result=step();
      for(const i of [blueSlot,redSlot]) {
        assert.ok(!insideHouse(s[i]-x,s[i+1]-y),'Scouts walked through a wall');
      }
    }
    assert.ok(result,'The opposing scouts got stuck behind a house');
    inspect(s);
  }
});

test('riflemen step behind a nearby corner to reload before resuming fire', () => {
  const {state:s,step}=deploy(platoon(3),platoon(8),9,[0,0],{hour:12,structures:[house(0,0)]});
  s.set(streetPoint(-52,34),blueSlot);
  s.set(streetPoint(69,34),redSlot);
  s[blueSlot+6]=0;
  s[brain+7]=1000;
  step();
  assert.equal(s[44],1);
  assert.equal(s[blueSlot+7],1);
  for(let n=1;n<18;n++) step();
  assert.equal(s[blueSlot+7],-1);
  assert.equal(s[blueSlot+14],0);
  const hidden=s.slice(blueSlot,blueSlot+2);
  for(let n=0;n<10;n++) step();
  assert.deepEqual(s.slice(blueSlot,blueSlot+2),hidden);
  for(let n=0;n<70 && s[44]===1;n++) step();
  assert.equal(s[44],2);
  assert.equal(s[blueSlot+7],1);
});

test('heavy shots strike the first wall and expose the target only after collapse', () => {
  for(const kind of [8,9,10,11,14,15]) {
    // Store the farther house first. Both lie between the shooter and the soldier.
    const buildings=[[3,28,0,12,1],[3,-24,0,12,1]];
    const {state:s,step,reset}=deploy(platoon(kind),platoon(0),19,[0,0],{structures:buildings,hour:12});
    s.set([-64,0],blueSlot);
    s.set([65,0],redSlot);
    s[brain+7]=1000;
    const near=structuresAt+10;
    for(let n=0;n<8 && s[near+5];n++) {
      s[blueSlot+6]=0;
      const hp=s[near+5];
      step();
      assert.equal(s[impactsAt+3],2);
      assert.ok(s[impactsAt+1]<-24 && s[impactsAt+1]>-42);
      if(kind===9) {
        assert.equal(s[near+5],hp);
        for(let i=0;i<10;i++) step();
      }
      assert.equal(s[impactsAt],s[26]);
      assert.ok(s[near+5]<hp);
      assert.equal(s[structuresAt+5],90);
      assert.equal(s[redSlot+2],s[redSlot+3]);
    }
    assert.ok(s[near+7]>0);
    reset();
    assert.equal(s[near+5],90);
    assert.equal(s[impactsAt],0);
  }
});

test('a garrison takes falling masonry damage and loses its window when the roof gives way', () => {
  const {state:s,step}=deploy(platoon(14),platoon(3),12,[0,0],{structures:[house(0,0)],hour:12});
  s.set([-120,0],blueSlot);
  s.set([0,0],redSlot);
  s[redSlot+6]=500;
  s[blueSlot+6]=0;
  step();
  assert.equal(s[structuresAt+5],25);
  assert.equal(s[shelterAt+4],1);
  assert.equal(s[redSlot+2],s[redSlot+3]);
  s[blueSlot+6]=0;
  step();
  assert.equal(s[structuresAt+5],0);
  assert.equal(s[shelterAt+4],0);
  assert.ok(s[redSlot+2]<s[redSlot+3]);
  step();
  assert.equal(s[redSlot+14],5);
});

test('a rocket in flight is intercepted when its target slips behind a building', () => {
  const {state:s,step}=deploy(platoon(9),platoon(0),9,[0,0],{structures:[house(0,0)],hour:12});
  s.set([-60,60],blueSlot);
  s.set([60,60],redSlot);
  s[blueSlot+6]=0;
  step();
  assert.ok(s[blueSlot+11]>0);
  s.set([60,-60],redSlot);
  for(let n=0;n<10;n++) step();
  assert.equal(s[impactsAt],11);
  assert.equal(s[redSlot+2],s[redSlot+3]);
  assert.equal(s[structuresAt+5],43);
});

test('a wall between a detonation and a soldier stops debris and most of the blast', () => {
  function blast(structures) {
    const {state:s,step}=deploy(platoon(0),platoon(8),56,[0,0],{structures});
    s.set([15,0],blueSlot);
    s.set([-14,0],redSlot);
    s.set([-15,0,1,0],mine);
    step();
    return [s[blueSlot+3]-s[blueSlot+2],s[impulseAt]];
  }
  const [open,thrown]=blast([]), [protectedHit,still]=blast([[3,0,0,9,2]]);
  assert.ok(protectedHit>0 && protectedHit<open*.2);
  assert.ok(thrown>0);
  assert.equal(still,0);
});

test('the last city lot can shield a flank beyond the old boundaries and survives a reset', () => {
  const structures=Array.from({length:399},(_,i)=>tree(i*5-1000,-700));
  structures.push(house(1620,740));
  const {state:s,step,reset}=deploy(platoon(14),platoon(0),42,[0,0],{structures,hour:12});
  s.set([1540,740],blueSlot);
  s.set([1690,740],redSlot);
  s[blueSlot+6]=0;
  step();
  assert.equal(s[impactsAt+3],400);
  assert.equal(s[impactsAt-5],25);
  assert.equal(s[redSlot+2],s[redSlot+3]);
  reset();
  assert.equal(s[impactsAt-5],90);
  s[54]=401;
  assert.equal(reset(),-1);
});

test('mortar rounds damage structures only on impact, even after the target leaves', () => {
  for (const cover of [house,tree]) {
    const {state:s,step} = deploy(platoon(18),platoon(17),1,[0,0],{structures:[cover(100,0)]});
    const hp=structuresAt+5, destroyed=structuresAt+7;
    s.set([-100,0],blueSlot);
    for (let n=0; n<2 && !s[destroyed]; n++) {
      const before=s[hp];
      s.set([100,0],redSlot);
      s[blueSlot+6]=0;
      assert.equal(step(),0);
      assert.equal(s[56],n+1);
      s[redSlot]=350;
      for(let i=0;i<23;i++) assert.equal(step(),0);
      assert.equal(s[hp],before);
      assert.equal(step(),0);
      assert.ok(s[hp]<before);
    }
    assert.equal(s[hp],0);
    assert.equal(s[destroyed],s[26]);
    assert.equal(s[redSlot+2],s[redSlot+3]);
  }
});

test('a roof prevents blast displacement until a direct hit brings it down', () => {
  const {state:s,step} = deploy(platoon(18),platoon(17),1,[0,0],{structures:[house(100,0)]});
  s.set([-100,0],blueSlot);
  s.set([100,0],redSlot);
  for (let round=1; round<=2; round++) {
    s[blueSlot+6]=0;
    for (let i=0;i<25;i++) assert.equal(step(),0);
    assert.equal(s[58],round);
    assert.equal(s[impulseAt+4],round===1?0:s[26]);
    assert.equal(s[shelterAt+4],round===1?1:0);
    assert.equal(s[structuresAt+8],round===1?1:0);
  }
  assert.equal(s[structuresAt+7],s[26]);
});

test('a blast throws a living soldier and an earlier casualty without counting the death twice', () => {
  const {state:s,step,reset} = deploy(platoon(0,0,8),platoon(0));
  const fallen=header, survivor=header+stride, tank=header+2*stride;
  s[fallen+10]=100;
  assert.equal(step(),0);
  assert.equal(s[27],2);
  s.set([-10,0],fallen);
  s.set([22,0],survivor);
  s.set([0,0],tank);
  s.set([0,0,2,0],mine);
  assert.equal(step(),0);
  for (const p of [impulseAt,impulseAt+4]) {
    assert.equal(s[p],2);
    assert.ok(s[p+3]>1);
  }
  assert.equal(s[impulseAt+8],0,'Tanks should remain grounded');
  const end=Math.max(s[impulseAt+3],s[impulseAt+7]);
  for (let i=0;i<end;i++) assert.equal(step(),0);
  assert.ok(s[fallen]<-10 && s[survivor]>22);
  assert.ok(Math.abs(s[fallen]-(-10+s[impulseAt+1]))<.001);
  assert.equal(s[fallen+20],1);
  assert.equal(s[27],2);
  inspect(s);
  assert.equal(reset(),0);
  assert.ok(s.slice(impulseAt).every(v=>v===0));
});

test('signalmen reach the center and both flanks in every formation', () => {
  const group=army(43);
  group[12]=5;
  for(let f=0;f<4;f++) {
    const {state:s}=deploy(group,group,17,[f,f]);
    for(const team of [0,1]) {
      const units=Array.from({length:48},(_,n)=>header+(team*48+n)*stride);
      const lights=units.filter(i=>s[i+5]===12);
      assert.equal(lights.length,5);
      for(const axis of [0,1]) {
        const span=indices=>Math.max(...indices.map(i=>s[i+axis]))-Math.min(...indices.map(i=>s[i+axis]));
        assert.ok(span(lights)>.6*span(units),'Insufficient coverage on axis '+axis+' in formation '+f);
      }
    }
  }
});

test('only enemies trigger mines, blasts hit both sides once and a rematch rearms them', () => {
  const {state:s,step,reset}=deploy(platoon(8),platoon(8));
  s.set([0,0,1,0],mine);
  s.set([0,0],blueSlot);
  s.set([120,0],redSlot);
  assert.equal(step(),0);
  assert.equal(s[57],0);
  s.set([10,0],redSlot);
  assert.equal(step(),0);
  assert.equal(s[mine+3],2);
  assert.equal(s[59],2);
  assert.ok(s[blueSlot+2]<s[blueSlot+3] && s[redSlot+2]<s[redSlot+3]);
  step();
  assert.equal(s[57],1);
  assert.equal(s[59],2);
  reset();
  assert.deepEqual([...s.slice(mine,mine+4)],[0,0,1,0]);
  assert.equal(s[57],0);
});

test('an officer changes orders on contact and under pressure, then leaves a gap when killed', () => {
  const {state:s,step}=deploy(platoon(0,17),platoon(0));
  const commander=header+stride;
  const enemy=header+2*stride;
  s.set([-70,0],blueSlot);
  s.set([-100,0],commander);
  assert.equal(s[52],1);
  assert.equal(s[53],0);
  s.set([100,0],enemy);
  step();
  step();
  assert.equal(s[52],2);
  assert.ok(s[brain]>.5);
  s[blueSlot+12]=.4;
  step();
  assert.equal(s[52],3);
  s[commander+10]=1000;
  step();
  const fear=s[blueSlot+12];
  step();
  assert.equal(s[52],0);
  assert.ok(s[blueSlot+12]>fear);
  assert.equal(s[brain],0);
});

test('a nearby casualty makes a soldier duck, then resume moving', () => {
  const {state:s,step}=deploy(army(2),army(1));
  s.set([-315,0],blueSlot);
  s.set([-340,0],blueSlot+stride);
  s[blueSlot+stride+10]=999;
  step();
  step();
  const until=Math.ceil(s[brain+1]), x=s[blueSlot];
  assert.ok(until>s[26]+1);
  step();
  assert.equal(s[blueSlot],x);
  while(s[26]<until) step();
  assert.ok(s[blueSlot]>x);
});

test('a rout startles witnesses once without keeping the whole line in panic', () => {
  const {state:s,step}=deploy(army(2),army(1));
  s[blueSlot+10]=s[blueSlot+3]*.75;
  const fear=blueSlot+stride+12;
  step();
  assert.equal(s[blueSlot+16],1);
  step();
  const peak=s[fear];
  assert.ok(peak>0);
  step();
  assert.ok(s[fear]<peak);
});

test('field medics have two treatments and cannot revive a fatal casualty', () => {
  const {state:s,step}=deploy(platoon(0,19),army(1));
  const medic=header+stride;
  for(let use=1;use<=3;use++) {
    s.set([-350,0,20],blueSlot);
    s.set([-375,0],medic);
    s[26]=(use-1)*65;
    step();
    assert.equal(s[blueSlot+2],use<=2?32:20);
    assert.equal(s[brain+6+2],Math.max(0,2-use));
    if(use<=2) assert.equal(s[brain+4],s[26]);
  }
  const battle=deploy(platoon(0,19),army(1));
  battle.state.set([-350,0,30],blueSlot);
  battle.state.set([-375,0],medic);
  battle.state[blueSlot+10]=40;
  battle.step();
  assert.equal(battle.state[blueSlot+2],0);
  assert.equal(battle.state[27],1);
});

test('a shell lands on its original ground target after its gunner falls', () => {
  const {state:s,step}=deploy(platoon(18,0),platoon(8,8),1,[0,0],{hour:12});
  const crew=header+stride, first=header+2*stride, second=first+stride;
  s.set([-400,0],header);
  s.set([-100,0],crew);
  s.set([100,0],first);
  s.set([135,0],second);
  s[crew+6]=0;
  assert.equal(step(),0);
  assert.equal(s[56],1);
  assert.deepEqual([...s.slice(shell+4,shell+8)],[100,0,1,25]);
  s[crew+10]=1000;
  s[first]=300;
  s[second]=100;
  while(s[26]<24) assert.equal(step(),0);
  assert.equal(s[crew+2],0);
  assert.equal(s[58],0);
  assert.equal(step(),0);
  assert.equal(s[58],1);
  assert.equal(s[first+2],s[first+3]);
  assert.ok(s[second+2]<s[second+3]);
});

test('wind moves sand without creating or destroying it', () => {
  const {state: s, step} = deploy(army(1), army(1), 91, [0, 0], {desert: true, storm: true});
  const ground = s.subarray(sand, sand + 161 * 121);
  const initial = ground.slice(), revision = s[38];
  assert.ok(Math.max(...ground) > 150);
  for (let tick = 0; tick < 42; tick++) step();
  assert.ok(s[38] > revision);
  assert.ok(ground.some((h, i) => Math.abs(h - initial[i]) > 1));
  assert.ok(Math.abs(sum(ground) - sum(initial)) < .1);
});

test('gusts gradually carve new hollows while the main dune stays in place', () => {
  const {state:s, step} = deploy(army(1), army(1), 91, [0, 0], {desert:true, storm:true});
  const ground = s.subarray(sand, sand + 161 * 121), initial = ground.slice();
  const peak = initial.indexOf(Math.max(...initial));
  const previous = initial.slice();
  let maxChange = 0;
  for (let tick = 0; tick < 15 * hz; tick++) {
    const revision = s[38];
    assert.equal(step(), 0);
    if (s[38] === revision) continue;
    for (let i = 0; i < ground.length; i++) {
      maxChange = Math.max(maxChange, Math.abs(ground[i] - previous[i]));
    }
    previous.set(ground);
  }
  assert.ok(maxChange < 2.5, `Sudden change of ${maxChange} in one update`);
  assert.ok(ground[peak] > initial[peak] * .8);
  assert.ok(ground.some((h, i) => h < -10 && initial[i] > -5));
  assert.ok(Math.abs(sum(ground) - sum(initial)) < .1);
});

test('soldiers can climb safely until sand starts sliding onto them', () => {
  const {state:s, step} = deploy(army(1), army(1), 91, [0, 0], {desert:true, storm:true});
  const ground = s.subarray(sand, sand + 161 * 121);
  const cell = 38 * 161 + 30;
  ground.fill(20);
  for (let y = -3; y <= 3; y++) ground.fill(40, cell + 161 * y - 3, cell + 161 * y + 4);
  for (let i = 0; i < 3; i++) step();
  // Move onto a stationary terrace, then let a steep upwind face slide onto it.
  s.set([-1500, -660], blueSlot);
  step();
  assert.equal(s[blueSlot + 19], 40);
  assert.equal(s[blueSlot + 18], 0);
  ground[cell - s[51]] = 150;
  step();
  step();
  assert.ok(s[blueSlot + 18] > 0);
});

test('towering dunes raise fear even before the enemy comes into view', () => {
  const {state:s, step} = deploy(army(1), army(1), 91, [0,0], {desert:true});
  // Opposing corners of the larger map must also work in the spatial index.
  s.set([-1830, -858], blueSlot);
  s.set([1830, 858], redSlot);
  s.fill(170, sand, sand + 161 * 60);
  s.fill(0, sand + 161 * 60, sand + 161 * 121);
  assert.equal(step(), 0);
  assert.ok(s[blueSlot] > -1830 && s[redSlot] < 1830);
  assert.ok(s[blueSlot + 12] > s[redSlot + 12]);
  assert.equal(s[blueSlot + 7], -1);
  assert.equal(s[redSlot + 7], -1);
});

test('erosion hollows can kill without enemy fire, and both covers protect against sand', () => {
  function exposure(storm, cover) {
    const {state: s, step} = deploy(army(1), army(1), 91, [0, 0], {desert: true, storm});
    // Locate a deep hollow on the playable ground, away from the enemy.
    let x, y, lowest = Infinity;
    for (let j = 34; j <= 86; j++) for (let i = 22; i < 80; i++) {
      const h = s[sand + j * 161 + i];
      if (h < lowest) { lowest = h; x = i * 30 - 2400; y = j * 30 - 1800; }
    }
    assert.ok(lowest < -6);
    s.set([x, y, 1], blueSlot);
    s.set([cover, x, y], works);
    step();
    inspect(s);
    return s;
  }
  const open = exposure(true, 0);
  assert.equal(open[blueSlot + 16], 5);
  assert.equal(open[40], 1);
  assert.equal(exposure(false, 0)[40], 0);
  for (const cover of [1, 2]) {
    const protectedUnit = exposure(true, cover);
    assert.ok(protectedUnit[blueSlot + 18] < open[blueSlot + 18]);
  }
});

// Inject a known damage packet before the first tick. Neither side has
// visual contact yet, so the injury draw is the first use of combat RNG.
function wounded(kind, fraction, roll) {
  const blue = army();
  blue[kind] = 1;
  const game = deploy(blue, army(1));
  game.state[29] = roll;
  game.state[blueSlot + 10] = game.state[blueSlot + 3] * fraction;
  game.step();
  return game;
}

test('arm injuries weaken shots, leg injuries slow walking and fatal injuries end combat', () => {
  const arm = wounded(0, .3, 10).state;
  assert.equal(arm[47], 1);
  assert.equal(arm[blueSlot + 13], 1);
  assert.ok(shot({wound: 1})[redSlot + 2] > shot()[redSlot + 2]);
  const leg = wounded(0, .3, 5), healthy = wounded(0, .3, 1);
  assert.equal(leg.state[blueSlot + 13], 2);
  leg.step();
  healthy.step();
  assert.ok(leg.state[blueSlot] < healthy.state[blueSlot]);
  const fatal = wounded(0, 1, 10).state;
  assert.equal(fatal[blueSlot + 13], 4);
  assert.equal(fatal[27], 0);
});

test('panic triggers retreat and regrouping, while armoured vehicles stay fearless', () => {
  const {state: s, step} = wounded(0, .74, 1);
  assert.equal(s[48], 1);
  assert.equal(s[blueSlot + 16], 1);
  const x = s[blueSlot];
  step();
  assert.ok(s[blueSlot] < x);
  const regroup = Math.ceil(s[blueSlot + 15]);
  while (s[26] < regroup) assert.equal(step(), 0);
  assert.equal(s[blueSlot + 16], 0);
  for (const kind of [8, 10, 11, 14, 16]) {
    const machine = wounded(kind, .85, 10).state;
    assert.equal(machine[blueSlot + 12], 0);
    assert.equal(machine[blueSlot + 13], 0);
    assert.equal(machine[blueSlot + 16], 0);
    assert.equal(machine[48], 0);
  }
});

test('a crawling soldier still counts at the edge until dying of wounds', () => {
  const {state: s, step} = wounded(0, .82, 1);
  assert.equal(s[blueSlot + 16], 2);
  s[blueSlot] = -1829.8;
  assert.equal(step(), 0);
  assert.equal(s[blueSlot], -1830);
  let result = 0;
  for (let t = 0; t < 8 * hz && !result; t++) {
    assert.equal(s[27], 1);
    assert.ok(s[blueSlot + 2] > 0);
    result = step();
  }
  assert.equal(result, 2);
  assert.equal(s[blueSlot + 2], 0);
  assert.equal(s[blueSlot + 16], 4);
  inspect(s);
});

test('simultaneous fatal wounds draw only once both armies have no survivors', () => {
  const {state: s, step} = deploy(army(1), army(1));
  for (const unit of [blueSlot, redSlot]) s[unit + 2] = s[unit + 3] * .0015;
  assert.equal(step(), 0);
  assert.equal(step(), 0);
  inspect(s);
  assert.equal(step(), 3);
  assert.equal(s[27] + s[28], 0);
  const finished = s.slice();
  assert.equal(step(), 3);
  assert.deepEqual(s, finished);
});

test('riflemen move sideways into fieldworks and fire from cover on every map', () => {
  for (const field of [{}, {desert: true}, {city: true}]) {
    for (const cover of [1, 2]) {
      const {state: s, step} = deploy(platoon(3), platoon(3), 17, [0, 0], field);
      if (field.desert) s.fill(0, sand, shell); // Flat test strip.
      s.set([-78, 0], blueSlot);
      s.set([52, 0], redSlot);
      s.set([cover, -58, 56], works);
      s[blueSlot + 6] = 70;
      s[redSlot + 6] = 1000;
      for (let tick = 0; tick < 69; tick++) assert.equal(step(), 0);
      assert.ok(s[blueSlot + 1] >= 30);
      assert.equal(s[blueSlot + 14], cover);
      step();
      assert.equal(s[blueSlot + 8], 70);
      assert.equal(s[blueSlot + 14], cover);
    }
  }
});

test('a section spreads three shooters along its lip without drawing in the whole squad', () => {
  const {state: s, step} = deploy(platoon(3, 3, 3, 3), platoon(3), 17);
  for (let j = 0; j < 4; j++) s.set([-116, 22 * j - 33], header + j * stride);
  s.set([16, 0], header + 4 * stride);
  for (let j = 0; j < 5; j++) s[header + j * stride + 6] = 1000;
  s.set([1, -68, 0], works);
  for (let tick = 0; tick < 110; tick++) assert.equal(step(), 0);
  const seated = [0, 1, 2, 3].filter(j => s[header + j * stride + 14] === 1);
  assert.equal(seated.length, 3);
  const ys = seated.map(j => s[header + j * stride + 1]).sort((a, b) => a - b);
  assert.ok(ys[1] - ys[0] > 18 && ys[2] - ys[1] > 18);
});

test('riflemen keep a clear shot when a post is out of range or screened, and tanks ignore posts', () => {
  for (const kind of [3, 8]) {
    const {state: s, step} = deploy(platoon(kind), platoon(3), 17);
    const x = kind === 3 ? -78 : -34;
    s.set([x, 0], blueSlot);
    s.set([52, 0], redSlot);
    s[blueSlot + 6] = s[redSlot + 6] = 1000;
    s.set([1, kind === 3 ? -135 : -17, 56], works);
    for (let tick = 0; tick < 80; tick++) assert.equal(step(), 0);
    assert.equal(s[blueSlot], x);
    assert.equal(s[blueSlot + 1], 0);
  }
  // A house beyond the shooter's detour radius cuts both the trench
  // and tree off from the target while leaving the current lane open.
  const structures = [[3, 32, 13, 10, 1], tree(-62, 80)];
  const {state: s, step} = deploy(platoon(3), platoon(3), 17, [0, 0], {structures});
  s.set([-78, 0], blueSlot);
  s.set([52, 0], redSlot);
  s.set([1, -62, 80], works);
  assert.equal(step(), 0);
  assert.equal(s[blueSlot + 1], 0);
  s[structuresAt + 5] = 0; // The rubble leaves a clear shot from the trench.
  assert.equal(step(), 0);
  assert.ok(s[blueSlot + 1] > 0);
});

test('distant trench lines release their defenders and fight to a result', () => {
  const {state: s, step} = deploy(platoon(3), platoon(3), 17);
  s.set([-220, 0], blueSlot);
  s.set([220, 0], redSlot);
  s.set([1, -220, 0, 1, 220, 0, 2, -136, 0, 2, 136, 0], works);
  s[blueSlot + 6] = s[redSlot + 6] = 20;
  for (let tick = 0; tick < 120; tick++) assert.equal(step(), 0);
  assert.equal(s[blueSlot + 14], 1);
  assert.equal(s[redSlot + 14], 1);
  for (let tick = 120; tick < 180 * hz; tick++) {
    if (step()) return assert.ok(s[27] === 0 || s[28] === 0);
  }
  assert.fail('The opposing trench lines never closed with one another');
});

// Two patrols approach a single distant contact from adjacent files.
function splitAdvance(field) {
  const game = deploy(army(4), army(1), 52, [0,0], field);
  const s = game.state;
  assign(s, 1, [0,1]);
  assign(s, 2, [2,3]);
  for (let j = 0; j < 4; j++) {
    s.set([-580, (j < 2 ? -58 : 58) + (j % 2 ? -11 : 11)],header + j * stride);
  }
  s.set([480,0],header + 4 * stride);
  assert.equal(game.organize(),0);
  return game;
}

test('neighboring squads widen their front and retain cohesion before contact', () => {
  for (const field of [{}, {city:true}, {desert:true}, {structures:[house(-210,-340)]}]) {
    const {state:s,step} = splitAdvance(field);
    if (field.desert) s.fill(0,sand,shell);
    for (let n = 0; n < 130; n++) assert.equal(step(),0);
    const y = j => s[header + j * stride + 1];
    assert.ok((y(2) + y(3) - y(0) - y(1)) / 2 > 160);
    for (const j of [0,2]) {
      const i = header + j * stride;
      assert.ok(s[i] > -535 && s[i + stride] > -535);
      assert.ok(Math.hypot(s[i] - s[i + stride], y(j) - y(j + 1)) < 65);
    }
  }
});

test('a squad pauses on the sheltered side of a house and continues past it', () => {
  const {state:s,step} = splitAdvance({structures:[house(-390,125)]});
  const i = header + 2 * stride;
  let waiting = 0;
  for (let n = 0; n < 450; n++) {
    const x = s[i], y = s[i + 1];
    assert.equal(step(),0);
    if (s[i] === x && s[i + 1] === y && x < -430 && x > -480 && Math.abs(y - 125) < 24) waiting++;
  }
  assert.ok(waiting >= 8 && waiting < 30);
  assert.ok(s[i] > -355 && s[i + stride] > -355);
});

test('a fallen tree releases its squad approach before troops reach the stump', () => {
  const {state:s,step} = splitAdvance({structures:[tree(-415,121)]});
  const q = squadsAt + squadStride;
  step();
  assert.deepEqual([...s.slice(q + 7,q + 9)],[-415,121]);
  s[structuresAt + 5] = 0;
  step();
  assert.notDeepEqual([...s.slice(q + 7,q + 9)],[-415,121]);
});

test('defenders enter, climb, fire from upstairs and descend before crossing the street', () => {
  const q=120858;
  const {state:s,step,reset}=deploy(platoon(3),platoon(17),1,[0,0],
    {city:true,structures:[[3,0,0,38,4]],hour:12});
  s.set([-67,0],blueSlot);
  s.set([65,0],redSlot);
  s[brain+7]=2000;
  s[blueSlot+6]=0;
  for(let n=0;n<80 && !s[shelterAt];n++) assert.equal(step(),0);
  const entry=s[26];
  assert.equal(s[q],1);
  assert.equal(s[q+1],1);
  for(let n=1;n<26;n++) {
    assert.equal(step(),0);
    assert.equal(s[blueSlot+7],-1);
    assert.equal(s[44],0);
    if(n===17) {
      assert.equal(s[q+1],2);
      assert.equal(s[q],1.5);
      // An officer with a clear view of the house cannot shoot the stairs.
      s[brain+7]=0;
      s[redSlot+6]=0;
    }
  }
  assert.equal(step(),0);
  assert.equal(s[q],2);
  assert.equal(s[q+1],0);
  assert.equal(s[blueSlot+8],entry+26);
  assert.equal(s[redSlot+8],entry+26);
  s[redSlot]=450;
  s[brain+7]=2000;
  const phases=new Set();
  for(let n=0;n<200 && s[shelterAt];n++) {
    assert.equal(step(),0);
    phases.add(s[q+1]);
    if(s[q+1]===4)assert.equal(s[q],1);
  }
  assert.deepEqual([...phases],[0,3,4]);
  assert.ok(s[blueSlot]>0);
  assert.equal(s[shelterAt],0);
  assert.equal(s[structuresAt+8],0);
  assert.deepEqual([...s.slice(q,q+4)],[0,0,0,0]);
  reset();
  assert.deepEqual([...s.slice(q,q+4)],[0,0,0,0]);
});

test('deployment uses both storeys only where the building has upper windows', () => {
  for(const radius of [32,33,34,38,42]){
    const {state:s,preview,reset}=deploy(platoon(0,3,6),platoon(3),2,[0,0],
      {structures:[[3,-100,0,radius,3]]});
    for(let j=0;j<3;j++)s.set([-100,0],header+stride*j);
    preview();
    const floors=[0,1,2].map(j=>s[120858+4*j]);
    assert.deepEqual(floors,[33,38,42].includes(radius)?[2,1,2]:[1,1,1]);
    assert.equal(s[structuresAt+8],3);
    reset();
    assert.ok(s.slice(120858,120870).every(x=>x===0));
  }
});

test('rifles, anti-tank rifles and rockets have different effects on armour', () => {
  const shot=(kind,enemy)=>{
    const {state:s,step}=deploy(platoon(kind),platoon(enemy),1,[0,0],{hour:12});
    s.set([-50,0],blueSlot);
    s.set([50,0],redSlot);
    s[brain+7]=1000;
    s[blueSlot+6]=0;
    step();
    if(kind===9){
      assert.equal(s[redSlot+2],s[redSlot+3]);
      assert.ok(s[blueSlot+11]>0);
      for(let n=0;n<10;n++)step();
    }else assert.equal(s[blueSlot+11],0);
    return s[redSlot+3]-s[redSlot+2];
  };
  assert.ok(shot(3,7)>shot(3,8));
  assert.ok(shot(3,8)>shot(3,10));
  assert.ok(shot(4,8)>shot(3,8));
  assert.ok(shot(9,10)>shot(4,10));
});

test('a collapsing house releases soldiers in mid-climb', () => {
  const {state:s,step}=deploy(platoon(3),platoon(17),1,[0,0],
    {city:true,structures:[[3,0,0,38,4]],hour:12});
  s.set([-67,0],blueSlot);
  s.set([65,0],redSlot);
  s[brain+7]=1000;
  for(let n=0;n<100 && s[120859]!==2;n++)step();
  assert.equal(s[120859],2);
  s[56]=1;
  s[structuresAt+5]=20;
  s.set([0,0,s[26]-23,s[26]+1],shell);
  step();
  assert.equal(s[structuresAt+5],0);
  assert.equal(s[structuresAt+8],0);
  assert.equal(s[shelterAt],0);
  assert.ok(s[blueSlot+2]<s[blueSlot+3]);
  assert.deepEqual([...s.slice(120858,120862)],[0,0,0,0]);
});
