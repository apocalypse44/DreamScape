import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/masonryStub.mjs';
const H = await import('../src/rendering/heartMasonry.js');
const { heartLayout, SPIKE } = await import('../src/models/heartCampaign.js');
const { PALACE, HALL, MILLS, CANAL } = await import('../src/models/heartTown.js');
const count = g => g.index.array.length / 3, layout = heartLayout({ x: 350, z: 0 });
const hall = { x0: HALL.a0 - PALACE.along, x1: HALL.a1 - PALACE.along, z0: HALL.s0 - PALACE.side, z1: HALL.s1 - PALACE.side, height: HALL.height, wall: HALL.wall, door: HALL.door, doorHeight: HALL.doorHeight };
const palace = H.palace({ plinth: PALACE.plinth, rise: PALACE.rise, hall });

test('Heart\'s buildings stay inside their triangle budgets and have no broken corners', () => {
  const one = (name, made, most) => [name, made.solid ?? made, most], hash = (a, b) => Math.abs(Math.sin(a * 12.9 + b * 78.2));
  const parts = [...[0, 1, 2].map(k => one(`cottage ${k}`, H.cottage(k), 2600)), ...Object.keys(H.LANDMARK).map(n => one(n, H.landmark(n), 5000)), one('wall tower', H.wallTower(), 2600), one('watermill', H.watermill(), 3000), one('wheel', H.millWheel(), 1200), one('windmill', H.windmill(), 1500), one('sails', H.sails(), 500), one('lamp', H.townLamp(), 150),
    ...[0, 1].map(k => one(`stall ${k}`, H.stall(k), 700)), one('well', H.well(), 700), one('wheat', H.wheat(), 700), one('boat', H.boat(), 300), one('fountain', H.heartFountain(4.2, 2.6), 1500), one('bridge', H.canalBridge(9.7, 2.6), 1500), one('quays', H.quays(60, 2.6, 1.5, 2.2), 1500), one('wall', H.cityWall(50, 7, 2.4), 5000),
    ...[0, 1].flatMap(k => { const t = H.blossomTree(k); return [one(`trunk ${k}`, t.solid, 300), one(`crown ${k}`, t.crown, 1500)]; }), one('ground cover', H.groundCover(), 120), one('palace', palace.outside, 30000), one('hall', palace.inside, 9000),
    ...layout.islands.map((i, index) => { const r = H.reefIsland({ ...i, index, rings: SPIKE, hash, kind: i.id.startsWith('spring') ? 'spring' : i.id }); return one(i.id, r.solid, 3200); }), one('glass bridge', H.reefBridge(28, 5, true).light, 2000), one('stone bridge', H.reefBridge(28, 5, false), 2500)];
  if (process.env.SHOW) console.log(parts.map(([n, g]) => `${n} ${count(g)}`).join(', '));
  const over = parts.filter(([, g, most]) => count(g) > most).map(([n, g, most]) => `${n} ${count(g)} > ${most}`);
  for (const [name, g] of parts) for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), name);
  assert.deepEqual(over, []);
});
test('the palace door and the way to the throne are clear', () => {
  for (const { solid } of [palace.outside, palace.inside]) {
    const p = solid.attributes.position.array, i = solid.index.array;
    for (let t = 0; t < i.length; t += 3) {
      const v = [0, 1, 2].map(k => [0, 1, 2].map(a => p[i[t + k] * 3 + a])), c = [0, 1, 2].map(a => (v[0][a] + v[1][a] + v[2][a]) / 3);
      assert.ok(!(Math.abs(c[0]) < 1.6 && c[2] > hall.z0 + 5.6 && c[2] < 24 && c[1] > PALACE.rise + .3 && c[1] < PALACE.rise + 2.6), `something stands in the way at ${c.map(q => q.toFixed(1))}`);
    }
  }
});
test('the mill wheels reach the water and clear the canal bed', () => {
  const foot = H.MILL_WHEEL.y - H.MILL_WHEEL.r; // above street level
  assert.ok(foot < -.7 && foot > -CANAL.depth, `wheel foot at ${foot}`); assert.equal(MILLS.length, 2);
});
