import assert from 'node:assert/strict';
import test from 'node:test';
import '../battle.js';

const module = new WebAssembly.Module(Buffer.from(globalThis.battleWasm, 'base64'));
const header = 64, stride = 24, capacity = 43058;
const blueSlot = header, redSlot = header + stride; // One-on-one scenarios.
const kinds = 12, hz = 30;
const sum = counts => counts.reduce((a, b) => a + b, 0);
const army = (...counts) => counts.concat(Array(kinds - counts.length).fill(0));
const mixed = Array(kinds).fill(2);
const full = Array(kinds).fill(5);

function deploy(blue, red, seed = 1, formations = [0, 0], {desert = false, storm = false} = {}) {
  const api = new WebAssembly.Instance(module, {}).exports;
  api.__wasm_call_ctors?.();
  const ptr = api.blood_alloc(capacity * Float32Array.BYTES_PER_ELEMENT, 16) >>> 0;
  const state = new Float32Array(api.memory.buffer, ptr, capacity);
  state.set([...blue, ...red, seed]);
  state.set(formations, 30);
  state[33] = Number(desert);
  state[34] = Number(storm);
  assert.equal(api.battle(ptr, capacity, 0), 0);
  assert.equal(state[25], sum(blue) + sum(red));
  assert.equal(state[26], 0);
  assert.deepEqual(inspect(state), [...blue, ...red]);
  return {
    state,
    step: () => api.battle(ptr, capacity, 1),
    reset: () => api.battle(ptr, capacity, 0),
  };
}

// Recount independently from individual soldiers, including the last slot.
function inspect(state) {
  const living = Array(2 * kinds).fill(0);
  const escaped = [0, 0], buried = [0, 0];
  for (let i = 0; i < state[25]; i++) {
    const at = header + i * stride;
    const [x, y, hp, maxHp, team, kind] = state.subarray(at, at + 6);
    assert.ok(Number.isFinite(x) && Number.isFinite(y), `Invalid position for soldier ${i}`);
    assert.ok(maxHp > 0 && Number.isFinite(maxHp) && Number.isFinite(hp) && hp <= maxHp);
    assert.ok(team === 0 || team === 1);
    assert.ok(Number.isInteger(kind) && kind >= 0 && kind < kinds);
    const status = state[at + 16];
    if (status === 3) {
      assert.ok(hp > 0);
      escaped[team]++;
    } else if (hp > 0) living[team * kinds + kind]++;
    else if (status === 5) buried[team]++;
  }
  assert.equal(state[27], sum(living.slice(0, kinds)));
  assert.equal(state[28], sum(living.slice(kinds)));
  assert.deepEqual([...state.subarray(40, 44)], [...buried, ...escaped]);
  return living;
}

function fight(blue, red, seed, formations) {
  const { state, step } = deploy(blue, red, seed, formations);
  for (let tick = 1; tick <= 180 * hz; tick++) {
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
    teams[state[at + 4]].push(`${x},${y}`);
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

test('armies of 1 through 60 deploy with unique positions and start fighting', () => {
  const counts = n => army(Math.min(20, n), Math.min(20, Math.max(n - 20, 0)), Math.max(n - 40, 0));
  for (let n = 1; n <= 60; n++) {
    const game = deploy(counts(n), counts(61 - n), n, [n % 4, (n + 1) % 4]);
    positions(game.state);
    assert.equal(game.step(), 0);
    inspect(game.state);
  }
});

test('manually positioned guards move from the player-selected coordinates', () => {
  const {state, step} = deploy(army(1), army(1));
  state.set([-74, 45], header);
  state.set([74, 45], header + stride);
  assert.equal(step(), 0);
  assert.ok(state[header] > -74 && state[header] < -70);
  assert.ok(state[header + stride] < 74 && state[header + stride] > 70);
  assert.equal(state[header + 1], 45);
  assert.equal(state[header + stride + 1], 45);
});

test('identical rosters, formations and seed reproduce the entire final state', () => {
  const replay = () => fight(mixed, mixed, 732, [2, 3]);
  assert.deepEqual(replay(), replay());
});

test('full armies use every slot and resolve in each formation', () => {
  for (let f = 0; f < 4; f++) {
    positions(deploy(full, full, 65535, [f, f]).state);
    fight(full, full, 65535, [f, f]);
  }
});

test('invalid rosters and formation choices are rejected', () => {
  const {state, reset} = deploy(army(20, 20, 20), army(1));
  for (const [at, value] of [[3, 1], [23, 21], [12, -1], [2, 2.5], [30, 4], [31, -1]]) {
    const previous = state[at];
    state[at] = value;
    assert.equal(reset(), -1, `Accepted value ${value} at index ${at}`);
    state[at] = previous;
  }
});

test('reset reuses the browser buffer without retaining hits or arrows', () => {
  const game = deploy(mixed, mixed, 145, [1, 2]);
  const initial = game.state.slice();
  for (let i = 0; i < 180; i++) game.step();
  assert.equal(game.reset(), 0);
  assert.deepEqual(game.state, initial);
  const smaller = [...army(0, 1), ...army(1)];
  game.state.set(smaller);
  assert.equal(game.reset(), 0);
  assert.equal(game.state[25], 2);
  assert.deepEqual(inspect(game.state), smaller);
});

test('all twelve classes resolve duels against every opposing class', () => {
  for (let blue = 0; blue < kinds; blue++) {
    for (let red = 0; red < kinds; red++) {
      const b = army(), r = army();
      b[blue] = r[red] = 1;
      fight(b, r, 1 + blue * kinds + red);
    }
  }
});

test('cavalry and archers can close the distance from either side', () => {
  fight(army(0, 0, 6), army(0, 9), 42);
  fight(army(0, 9), army(0, 0, 6), 42);
});

test('overwhelming numbers can win on either side', () => {
  assert.equal(fight(army(20), army(1), 123).result, 1);
  assert.equal(fight(army(1), army(20), 123).result, 2);
});

// Give the blue rifleman a single shot with fixed positions and RNG so
// differences come from the weather, injury or cover being compared.
function shot({storm = false, distance = 80, cover = 0, wound = 0, tick = 1, roll = 0} = {}) {
  const {state: s, step} = deploy(army(0, 0, 0, 1), army(1), 42, [0, 0], {desert: true, storm});
  s.set([-distance / 2, 0], blueSlot);
  s.set([distance / 2, 0], redSlot);
  s.set([cover, distance / 2, 0], 3000);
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

test('night reduces visibility and accuracy, and daylight returns next cycle', () => {
  const night = shot({tick: 260, roll: 10});
  const day = shot({tick: 360, roll: 10});
  assert.ok(night[36] > day[36] && night[37] < day[37]);
  assert.equal(night[45], 1);
  assert.equal(day[45], 0);
  assert.equal(day[39], 1);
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

test('wind moves sand without creating or destroying it', () => {
  const {state: s, step} = deploy(army(1), army(1), 91, [0, 0], {desert: true, storm: true});
  const ground = s.subarray(4096, 4096 + 161 * 121);
  const initial = ground.slice(), revision = s[38];
  for (let tick = 0; tick < 33; tick++) step();
  assert.ok(s[38] > revision);
  assert.ok(ground.some((h, i) => Math.abs(h - initial[i]) > 1));
  assert.ok(Math.abs(sum(ground) - sum(initial)) < .1);
});

test('erosion hollows can kill without enemy fire, and both covers protect against sand', () => {
  function exposure(storm, cover) {
    const {state: s, step} = deploy(army(1), army(1), 91, [0, 0], {desert: true, storm});
    // Locate a deep hollow on the playable ground, away from the enemy.
    let x, y, lowest = Infinity;
    for (let j = 34; j <= 86; j++) for (let i = 22; i < 80; i++) {
      const h = s[4096 + j * 161 + i];
      if (h < lowest) { lowest = h; x = i * 5 - 400; y = j * 5 - 300; }
    }
    assert.ok(lowest < -6);
    s.set([x, y, 1], blueSlot);
    s.set([cover, x, y], 3000);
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

test('panic triggers retreat and regrouping, while machines and golems stay fearless', () => {
  const {state: s, step} = wounded(0, .74, 1);
  assert.equal(s[48], 1);
  assert.equal(s[blueSlot + 16], 1);
  const x = s[blueSlot];
  step();
  assert.ok(s[blueSlot] < x);
  const regroup = Math.ceil(s[blueSlot + 15]);
  while (s[26] < regroup) assert.equal(step(), 0);
  assert.equal(s[blueSlot + 16], 0);
  for (const kind of [8, 10, 11]) {
    const machine = wounded(kind, .85, 10).state;
    assert.equal(machine[blueSlot + 12], 0);
    assert.equal(machine[blueSlot + 13], 0);
    assert.equal(machine[blueSlot + 16], 0);
    assert.equal(machine[48], 0);
  }
});

test('critically wounded soldiers crawl to safety and leave the active roster alive', () => {
  const {state: s, step} = wounded(0, .82, 1);
  assert.equal(s[blueSlot + 16], 2);
  s[blueSlot] = -302;
  assert.equal(step(), 0);
  assert.ok(s[blueSlot] < -302 && s[blueSlot] > -303);
  assert.equal(step(), 2);
  assert.equal(s[blueSlot + 16], 3);
  assert.equal(s[42], 1);
  inspect(s);
});
