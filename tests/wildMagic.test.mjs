import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWildMagic, placeWild, GALE, VENT, CHIMES } from '../src/models/wildMagic.js';
import { createPlayerController } from '../src/controllers/player.js';
import { createWorld } from '../src/models/world.js';

globalThis.THREE = { MathUtils: { clamp: (v, a, b) => Math.min(b, Math.max(a, v)), lerp: (a, b, t) => (1 - t) * a + t * b,
  smoothstep: (x, lo, hi) => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); } } };
for (const name of ['CylinderGeometry', 'ConeGeometry', 'MeshLambertMaterial', 'MeshPhongMaterial']) THREE[name] = class {};
class V { constructor(x, y, z) { this.set(x, y, z); } set(x, y, z) { Object.assign(this, { x, y, z }); return this; } }

const sites = { leaves: { x: 0, z: -10 }, vent: { x: 40, z: 0 }, still: { x: -40, z: 0 },
  chimes: { x: 0, z: 40, posts: [0, 1, 2].map(i => ({ x: Math.cos(i * 2.1) * 5, z: 40 + Math.sin(i * 2.1) * 5 })) } };
function play(at, chaos = .05) {
  const wild = createWildMagic({ sites, groundAt: () => 0 }), state = { locked: true, chaos, yaw: 0, lastMoveAngle: 0, hintTimer: 0 };
  const player = { position: new V(at.x, 2.05, at.z), velocity: new V(0, 0, 0), grounded: true };
  let falls = 0;
  const body = createPlayerController({ state, keys: new Set(), player, chunks: new Map(), terrainHeight: () => 0, staticColliders: [], platforms: [], onFall: () => falls++ });
  body.reset();
  const step = (seconds, taken = [], c = chaos) => { let top = 0;
    for (let t = 0; t < seconds; t += 1 / 60) { body.update(1 / 60); const r = wild.update(1 / 60, player, c);
      if (r.lift) { player.velocity.y = r.lift; player.grounded = false; player.coyote = 0; } if (r.taken) taken.push(r.taken); top = Math.max(top, player.position.y - 2.05); }
    return { top, taken }; };
  return { wild, player, step, falls: () => falls };
}

test('a gale clears the leaves only when aimed at them, and has a cooldown', () => {
  const { wild, step } = play({ x: 0, z: 0 }), from = { x: 0, z: 0 };
  assert.deepEqual(wild.cast(from, Math.PI, .05).hit, []); // facing away (yaw 0 looks toward -z)
  assert.equal(wild.cast(from, 0, .05), null);
  step(GALE.cooldown + .1);
  assert.deepEqual(wild.cast(from, 0, .05).hit, ['leaves']);
  assert.ok(wild.cleared);
});

test('the calm updraft reaches the low page and not the high one; chaos reaches both; neither counts as a fall', () => {
  const calm = play(sites.vent); calm.wild.cast(sites.vent, 0, .05);
  const a = calm.step(VENT.awake + 3);
  assert.deepEqual(a.taken, ['low']); assert.ok(a.top > 5 && a.top < 6, `rose ${a.top}`);
  const wildOne = play(sites.vent); wildOne.wild.cast(sites.vent, 0, .9);
  const b = wildOne.step(VENT.awake + 3);
  assert.deepEqual(b.taken.sort(), ['high', 'low']);
  assert.equal(calm.falls() + wildOne.falls(), 0);
});

test('chimes: all three within one breath, or they fall silent; one chaos gale rings them all from outside', () => {
  const { wild, step } = play({ x: 0, z: 40 });
  const ring = i => { const p = sites.chimes.posts[i]; return wild.cast({ x: 0, z: 40 }, Math.atan2(-p.x, -(p.z - 40)), .05); };
  ring(0); step(CHIMES.window + .5); assert.equal(wild.isRung(0), false);
  for (const i of [0, 1, 2]) { ring(i); step(1, [], .5); }
  assert.ok(wild.has('chimes')); // standing in the middle, the page appears in the traveller's hands
  const far = play({ x: 0, z: 0 }).wild;
  assert.equal(far.cast({ x: 0, z: 52 }, 0, .9).hit.filter(h => h.startsWith('chime')).length, 3);
});

test('the quiet page shows itself only to stillness', () => {
  const { step } = play(sites.still);
  assert.deepEqual(step(4, [], .28).taken, []);
  assert.deepEqual(step(4, [], .05).taken, ['still']);
});

test('the dog smells the nearest page left; a save keeps what was found', () => {
  const { wild } = play({ x: 0, z: 0 });
  assert.equal(wild.scent({ x: 0, z: 0 }), sites.leaves);
  wild.restore({ found: ['leaves', 'chimes', 'nonsense'] });
  assert.equal(wild.found, 2); assert.ok(wild.cleared && wild.isRung(2));
  assert.equal(wild.scent({ x: 30, z: 0 }), sites.vent);
  assert.equal(wild.scent({ x: 500, z: 0 }), null);
});

test('every world seed gets all five secrets, apart, on ground chaos barely moves', () => {
  globalThis.history = { replaceState() {} };
  let worst = 0;
  for (let seed = 1000; seed < 1040; seed++) {
    globalThis.location = { search: `?seed=${seed}` };
    const world = createWorld({ scene: {}, state: { chaos: 0 }, player: { position: { x: 0, z: 0 } }, onChunk() {} });
    const placed = placeWild(world, (x, z) => world.isLandmarkArea(x, z) || world.isPathArea(x, z)), spots = Object.values(placed);
    assert.equal(createWildMagic({ sites: placed, groundAt: () => 0 }).total, 5, `seed ${seed}`);
    spots.forEach((a, i) => spots.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 15)));
    for (const s of spots) worst = Math.max(worst, Math.abs(world.heightAt(s.x, s.z, .95) - world.heightAt(s.x, s.z, .06)));
  }
  assert.ok(worst < 1.5, `ground moves ${worst.toFixed(2)} m under a secret`);
});
