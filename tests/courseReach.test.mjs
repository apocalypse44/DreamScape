// The Ember Hound's stones, on the real terrain across many world seeds: the ground under the path must be level with the
// plaza (no hill through a stone, no short cut up), calm or chaotic, and the last stone must come down on flat ground.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
const cache = new Map();
function moduleUrl(file) {
  if (!cache.has(file.href)) {
    const source = readFileSync(file, 'utf8').replace(/from\s+(['"])(\.[^'"]+)\1/g,
      (_, q, path) => `from ${q}${moduleUrl(new URL(path, file))}${q}`);
    cache.set(file.href, `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  }
  return cache.get(file.href);
}
class Geometry {}
class Material { constructor(o) { Object.assign(this, o); } }
globalThis.THREE = { CylinderGeometry: Geometry, ConeGeometry: Geometry, MeshLambertMaterial: Material, MeshPhongMaterial: Material,
  MathUtils: { clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)), lerp: (a, b, t) => (1 - t) * a + t * b,
    smoothstep: (x, lo, hi) => x <= lo ? 0 : x >= hi ? 1 : ((x - lo) / (hi - lo)) ** 2 * (3 - 2 * (x - lo) / (hi - lo)) } };
globalThis.history = { replaceState() {} };
const { createWorld } = await import(moduleUrl(new URL('../src/models/world.js', import.meta.url)));
const { COURSE } = await import(moduleUrl(new URL('../src/models/houndChase.js', import.meta.url)));
const { SHRINE } = await import(moduleUrl(new URL('../src/models/quest.js', import.meta.url)));
test('the chase stands clear of the land on every seed, and comes home to level ground', () => {
  for (let seed = 1000; seed < 1030; seed++) {
    globalThis.location = { search: `?seed=${seed}` };
    const world = createWorld({ scene: {}, state: { chaos: 0 }, player: { position: { x: 0, z: 0 } }, onChunk() {} });
    for (const chaos of [.06, .5, .98]) {
      const floor = world.heightAt(SHRINE.x, SHRINE.z, chaos); assert.ok(Math.abs(floor - 1.5) < .01);
      for (const p of COURSE) for (const a of [-.5, 0, .5]) for (const b of [-.5, 0, .5]) {
        const h = world.heightAt(SHRINE.x + p.x + a * p.w, SHRINE.z + p.z + b * p.d, chaos) - floor;
        assert.ok(h < p.y - 1, `seed ${seed}: the land is ${h.toFixed(1)} m up under ${p.id}`);
        if (p.id === 'crown' && Math.hypot(a, b) < .6 || ['step-1', 'step-2', 'foot'].includes(p.id)) assert.ok(Math.abs(h) < .25, `seed ${seed}: ${h.toFixed(2)} m under ${p.id}`);
      }
    }
  }
});
