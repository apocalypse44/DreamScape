import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/masonryStub.mjs';
const D = await import('../src/rendering/diamondMasonry.js');
const count = ({ solid, light }) => (solid.index.array.length + (light?.index.array.length || 0)) / 3, one = solid => ({ solid });
const WINDOWS = [-4.5, 0, 4.5], hall = D.artificersHall({ w: 18, d: 16, h: 7, door: 3.4, windows: WINDOWS, hearth: { x: 6.6, z: 6.2 } });
const citadel = D.prismCitadel({ half: 16, wall: 7, gap: 3.5, corner: { r: 3.2, h: 14, roof: 8 }, gate: { r: 1.9, h: 10.5, roof: 5.5 }, keep: { r: 6.5, h: 18 } });

test('Diamond\'s buildings stay inside their triangle budgets and have no broken corners', () => {
  const parts = [['citadel', citadel, 40000], ['shop', D.workshop(8, 6.5, 3.4), 2600], ['hall outside', hall.outside, 5500], ['hall inside', hall.inside, 9000], ['pavilion', D.tithePavilion(), 2600],
    ['lamp', D.royalLamp(), 260], ['stake', one(D.stake()), 60], ['wall block', one(D.barracksWall()), 160], ['pier', D.gatePier(), 700], ['fence post', one(D.fencePost()), 90]];
  const over = [];
  for (const [name, part, most] of parts) {
    if (count(part) > most) over.push(`${name} ${count(part)} > ${most}`);
    for (const g of [part.solid, part.light]) if (g) for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), name);
  }
  if (process.env.SHOW) console.log(parts.map(([n, p]) => `${n} ${count(p)}`).join(', '));
  assert.deepEqual(over, []);
});

test('the citadel gate, the hall door and the shop fronts stay open to walk through', () => {
  const clear = (g, name, inside) => { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) assert.ok(!inside(p[i], p[i + 1], p[i + 2]), `${name} blocked at ${[...p.slice(i, i + 3)]}`); };
  clear(citadel.solid, 'gate', (x, y, z) => Math.abs(x) < 2 && y > .3 && y < 3.5 && z < -14.5 && z > -17.5);
  for (const g of [hall.outside.solid, hall.inside.solid]) clear(g, 'hall door', (x, y, z) => Math.abs(x) < 1.6 && y > .3 && y < 4 && z < -7.4);
  clear(D.workshop(8, 6.5, 3.4).solid, 'shop', (x, y, z) => Math.abs(x) < 3.5 && y > .3 && y < 2 && z > 2.6);
});

test('flagstones lie on the drawn ground, face up, and leave out what is skipped', () => {
  const g = D.flagstones([{ length: 20, width: 5, at: (s, t) => [t, s], skip: (x, z) => z > 10 }], (x, z) => z * .1), { position: p, normal: n } = g.attributes;
  for (let i = 0; i < p.array.length; i += 3) { assert.ok(Math.abs(p.array[i + 1] - p.array[i + 2] * .1 - .05) < 1e-6); assert.ok(n.array[i + 1] > .9); assert.ok(p.array[i + 2] < 11.5); }
});
