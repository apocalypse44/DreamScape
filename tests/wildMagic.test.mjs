import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWildMagic, placeWild, regionOf, GALE, VENT, BELLS, SEEDS, SITES } from '../src/models/wildMagic.js';
import { createPlayerController } from '../src/controllers/player.js';
import { createWorld } from '../src/models/world.js';
import { wildAreas } from '../src/models/wildAreas.js';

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
  assert.deepEqual(wild.cast(from, 0, .05).hit, [{ site: 'leaves', kind: 'pile' }]);
  assert.ok(wild.place('leaves').open);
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
  ring(0); step(BELLS.window + .5); assert.equal(wild.place('chimes').rung.has(0), false);
  for (const i of [0, 1, 2]) { ring(i); step(1, [], .5); }
  assert.ok(wild.has('chimes')); // standing in the middle, the page appears in the traveller's hands
  const far = play({ x: 0, z: 0 }).wild;
  assert.equal(far.cast({ x: 0, z: 52 }, 0, .9).hit.filter(h => h.site === 'chimes').length, 3);
});

test('the quiet page shows itself only to stillness', () => {
  const { step } = play(sites.still);
  assert.deepEqual(step(4, [], .28).taken, []);
  assert.deepEqual(step(4, [], .05).taken, ['still']);
});

test('the wind leans to the nearest page left round the Tower; a save keeps what was found', () => {
  const { wild } = play({ x: 0, z: 0 });
  const from = s => ({ x: s.x + 12, z: s.z }); assert.equal(wild.lean(from(sites.leaves)), sites.leaves);
  wild.restore({ found: ['leaves', 'chimes', 'nonsense'] });
  assert.equal(wild.found, 2); assert.ok(wild.place('leaves').open && wild.place('chimes').rung.has(2));
  assert.equal(wild.lean(from(sites.vent)), sites.vent); assert.notEqual(wild.lean(from(sites.leaves)), sites.leaves);
  assert.equal(wild.lean({ x: 500, z: 0 }), null);
});

const lone = (id, site, extra = {}) => { const wild = createWildMagic({ sites: { [id]: { x: 0, z: 0, ...site } }, groundAt: () => 0 });
  const wait = (seconds, at = { x: 90, z: 90 }, chaos = .3) => { let taken = null; for (let t = 0; t < seconds; t += .05) taken = wild.update(.05, { position: { ...at, y: 2.05 }, grounded: true }, chaos).taken ?? taken; return taken; };
  return { wild, wait, ...extra }; };
const posts = [0, 1, 2].map(i => ({ x: Math.cos(i * 2.1) * 5, z: Math.sin(i * 2.1) * 5 }));
const aim = p => Math.atan2(-p.x, -p.z), middle = { x: 0, z: 0 };

test('Heart: calm gales feed the three fires, and one wild gale blows out what it touches', () => {
  const { wild, wait } = lone('urns', { posts });
  for (const i of [0, 1]) { wild.cast(middle, aim(posts[i]), .05); wait(1); }
  assert.equal(wild.place('urns').rung.size, 2);
  wild.cast(middle, aim(posts[0]), .9); wait(1); assert.ok(!wild.place('urns').rung.has(0));
  for (const i of [0, 1, 2]) { wild.cast(middle, aim(posts[i]), .05); wait(1); }
  assert.equal(wait(.2, middle), 'urns');
});
test('Spade: the bells answer only shortest to tallest', () => {
  const { wild, wait } = lone('bells', { posts }), ring = i => { wild.cast(middle, aim(posts[i]), .05); wait(1); };
  ring(0); ring(2); assert.equal(wild.place('bells').rung.size, 0, 'out of turn: silent again');
  for (const i of [0, 1, 2]) ring(i);
  assert.ok(wild.place('bells').open);
});
test('Diamond: three calm gales turn the vane onto its crystal, where the page is', () => {
  const { wild, wait } = lone('vane', { angle: 0, crystal: { x: 0, z: 6 } }), from = { x: 0, z: 5 };
  for (let i = 0; i < 3; i++) { assert.ok(!wild.place('vane').open); wild.cast(from, 0, .05); wait(1); }
  assert.ok(wild.place('vane').open);
  assert.equal(wait(.2, middle), null); assert.equal(wait(.2, { x: 0, z: 6 }), 'vane');
});
test('Clover: the page is where the seeds come down, once they have', () => {
  const land = { x: 24, z: 0 }, { wild, wait } = lone('dandelion', { land });
  wild.cast({ x: 0, z: 5 }, 0, .05); assert.equal(wait(1, land), null);
  assert.equal(wait(SEEDS.drift, land), 'dandelion');
});
test('a gale thrown from a floor far above touches nothing below; the wind leans from afar, not once you are there', () => {
  const { wild } = lone('sand', {});
  assert.deepEqual(wild.cast({ x: 0, y: 32, z: 3 }, 0, .9).hit, []);
  assert.ok(wild.lean({ x: 20, z: 0 })); assert.equal(wild.lean({ x: 4, z: 0 }), null);
});

test('every world seed gets all seventeen pages, apart, each in its own kingdom, on ground chaos barely moves', () => {
  globalThis.history = { replaceState() {} };
  let worst = 0;
  for (let seed = 1000; seed < 1040; seed++) {
    globalThis.location = { search: `?seed=${seed}` };
    const world = createWorld({ scene: {}, state: { chaos: 0 }, player: { position: { x: 0, z: 0 } }, onChunk() {} });
    const heartIn = p => world.heart.local(p).side < 66; // the city wall; the buildings themselves are only known in the game
    const placed = placeWild(world, (x, z) => { const kind = world.biomeAt(x, z).kind;
      return world.isPathArea(x, z) || (['hub', 'trees'].includes(kind) && world.isLandmarkArea(x, z)) || (kind === 'pillars' && world.diamond.decorFree(x, z, 3)) || (kind === 'crystals' && heartIn({ x, z })); }, wildAreas(world));
    const wild = createWildMagic({ sites: placed, groundAt: () => 0 }), spots = Object.values(placed);
    assert.equal(wild.total, 17, `seed ${seed}: ${Object.keys(SITES).filter(id => !placed[id])}`);
    for (const [id, s] of Object.entries(placed)) assert.equal(regionOf(world.biomeAt(s.x, s.z).kind), SITES[id].region, `${id}, seed ${seed}`);
    spots.forEach((a, i) => spots.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 15)));
    for (const s of spots) worst = Math.max(worst, Math.abs(world.heightAt(s.x, s.z, .95) - world.heightAt(s.x, s.z, .06)));
  }
  assert.ok(worst < 1.5, `ground moves ${worst.toFixed(2)} m under a secret`);
});
