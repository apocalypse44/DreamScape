import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/masonryStub.mjs';
const C = await import('../src/rendering/cloverMasonry.js');
const { ARCHIVE_WALLS, ARCHIVE_HALL } = await import('../src/models/cloverCampaign.js');
const { CLOVER_PLATEAUS } = await import('../src/models/cloverTerrain.js');
const count = g => g.index.array.length / 3, each = (g, fn) => { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) fn(p[i], p[i + 1], p[i + 2]); };
const EAST = [-10.2, -6.5], WEST = [-2, 3], hall = C.rootkeeperArchive({ w: 16, d: 21, h: 6.5, doorHeight: 4.5, east: EAST, west: WEST });

test('Clover\'s buildings stay inside their triangle budgets and have no broken corners', () => {
  const shrines = C.growthShrines({ pillars: [{ x: 0, z: 0, floor: 12 }], archPillars: [], arches: [{ x: 0, z: 0, floor: 12, dx: 1, dz: 0 }], span: 2.9, planters: [], pedestals: [] });
  const parts = [['library outside', hall.outside.solid, 9500], ['library inside', hall.inside.solid, 9500], ['arch and pillar', shrines, 620], ['gate', C.terraceGate(), 1200], ['vines', C.hangingVines(CLOVER_PLATEAUS), 2400]], over = [];
  for (const [name, g, most] of parts) { if (count(g) > most) over.push(`${name} ${count(g)} > ${most}`); for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), name); }
  if (process.env.SHOW) console.log(parts.map(([n, g]) => `${n} ${count(g)}`).join(', '));
  assert.deepEqual(over, []);
});

test('the library\'s doorways are where the model\'s walls leave them, and nothing stands in them', () => {
  const x = ARCHIVE_HALL.east + 34, open = (wall, [a, b]) => assert.ok(!ARCHIVE_WALLS.some(w => w.bottom === ARCHIVE_HALL.floor && w.x === wall && w.z - w.depth / 2 < b - 420.5 - .1 && w.z + w.depth / 2 > a - 420.5 + .1));
  open(ARCHIVE_HALL.east, EAST); open(ARCHIVE_HALL.west, WEST);
  for (const g of [hall.outside.solid, hall.inside.solid]) each(g, (px, y, z) => {
    if (y < .4 || y > 4.2 || Math.abs(Math.abs(px) - x) > .8) return;
    const [a, b] = px > 0 ? EAST : WEST; assert.ok(z < a + .3 || z > b - .3, `door blocked at ${px}, ${y}, ${z}`);
  });
});
