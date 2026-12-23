import assert from 'node:assert/strict';
import test from 'node:test';
import '../battle.js';

const module = new WebAssembly.Module(Buffer.from(globalThis.battleWasm, 'base64'));
const header = 40, stride = 12, capacity = header + 120 * stride;
const kinds = 12, hz = 30;
const sum = counts => counts.reduce((a, b) => a + b, 0);
const army = (...counts) => counts.concat(Array(kinds - counts.length).fill(0));
const mixed = Array(kinds).fill(2);
const full = Array(kinds).fill(5);

function deploy(blue, red, seed = 1, formations = [0, 0]) {
  const api = new WebAssembly.Instance(module, {}).exports;
  api.__wasm_call_ctors?.();
  const ptr = api.blood_alloc(capacity * Float32Array.BYTES_PER_ELEMENT, 16) >>> 0;
  const state = new Float32Array(api.memory.buffer, ptr, capacity);
  state.set([...blue, ...red, seed]);
  state.set(formations, 30);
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
  for (let i = 0; i < state[25]; i++) {
    const at = header + i * stride;
    const [x, y, hp, maxHp, team, kind] = state.subarray(at, at + 6);
    assert.ok(Number.isFinite(x) && Number.isFinite(y), `Invalid position for soldier ${i}`);
    assert.ok(maxHp > 0 && Number.isFinite(maxHp) && Number.isFinite(hp) && hp <= maxHp);
    assert.ok(team === 0 || team === 1);
    assert.ok(Number.isInteger(kind) && kind >= 0 && kind < kinds);
    if (hp > 0) living[team * kinds + kind]++;
  }
  assert.equal(state[27], sum(living.slice(0, kinds)));
  assert.equal(state[28], sum(living.slice(kinds)));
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
