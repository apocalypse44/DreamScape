import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/masonryStub.mjs';
const S = await import('../src/rendering/skyMasonry.js');
const { SKY_SHRINE_RAILS, SKY_SHRINE, SKY_RAMP, HEAVENLY_RIM, SKY_WALK_ROUTE } = await import('../src/models/skyIsland.js');
const count = g => g.index.array.length / 3, local = r => ({ x: r.x - SKY_SHRINE.x, z: r.z - SKY_SHRINE.z, width: r.width, depth: r.depth });

test('the Sky Garden\'s stonework stays inside its triangle budgets and has no broken corners', () => {
  const ring = n => Array.from({ length: n }, (_, i) => i / n * 6.28);
  const castle = S.skySanctum({ size: 11.9, rise: 4, rails: SKY_SHRINE_RAILS.map(local), stair: local(SKY_RAMP) }), fountain = S.heavenlyFountain({ rim: HEAVENLY_RIM, plaza: 1.6, outer: 37.5, lamps: ring(16), benches: ring(9), shores: ring(4), arch: { a: 1.7, r: 36.5 }, plaque: { a: 1.8, r: 34 } }), roots = S.islandRoots(20, 24);
  const parts = [['castle', castle.solid, 14000], ['castle lights', castle.light, 800], ['fountain', fountain.solid, 13000], ['roots', roots.solid, 600], ['crystals', roots.light, 1600], ['spring', S.springBasin(3.6, 4.6), 900]], over = [];
  for (const [name, g, most] of parts) { if (count(g) > most) over.push(`${name} ${count(g)} > ${most}`); for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), name); }
  if (process.env.SHOW) console.log(parts.map(([n, g]) => `${n} ${count(g)}`).join(', '));
  assert.deepEqual(over, []);
});
test('the walk up to the crystal passes between the dome\'s columns', () => {
  for (let i = 1; i < SKY_WALK_ROUTE.length; i++) for (let t = 0; t <= 1; t += .02) {
    const [a, b] = [SKY_WALK_ROUTE[i - 1], SKY_WALK_ROUTE[i]], x = a[0] + (b[0] - a[0]) * t - SKY_SHRINE.x, z = a[1] + (b[1] - a[1]) * t - SKY_SHRINE.z;
    for (const [cx, cz] of S.SANCTUM_COLUMNS) assert.ok(Math.hypot(x - cx, z - cz) > 1, `a column stands in the way at ${x}, ${z}`);
  }
});
