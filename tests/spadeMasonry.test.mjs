import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/masonryStub.mjs';
const S = await import('../src/rendering/spadeMasonry.js');

const span = (g, axis) => { let lo = Infinity, hi = -Infinity; const p = g.attributes.position.array; for (let i = axis; i < p.length; i += 3) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); } return [lo, hi]; };
const count = ({ solid, light }) => (solid.index.array.length + (light?.index.array.length || 0)) / 3;

test('Spade\'s buildings stay inside their triangle budgets and have no broken corners', () => {
  // [name, geometry, most triangles]: measured for speed on integrated graphics; raise only after measuring again.
  const parts = [['house', S.spadeHouse(10, 12, 7), 2500], ['refuge', S.spadeHouse(10, 10, 5, { walls: false }), 2000], ['gate tower', S.spadeTower(9, 17, { spots: [13] }), 8500],
    ['castle tower', S.spadeTower(14, 32, { block: 2.1, plain: true }), 6600], ['wing', S.spadeWing(32, 20, 54), 6000], ['hall front', S.spadeHallFront(), 3500],
    ['avenue', S.spadeAvenue(124, 7, () => 0), 4500], ['lamp', S.spadeLamp(), 220], ['pine', S.spadePine(), 250], ['peak', S.spadePeak(), 600]];
  const over = [];
  for (const [name, part, most] of parts) {
    if (count(part) > most) over.push(`${name} ${count(part)} > ${most}`);
    for (const g of [part.solid, part.light]) if (g) for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), name);
  }
  if (process.env.SHOW) console.log(parts.map(([n, p]) => `${n} ${count(p)}`).join(', '));
  assert.deepEqual(over, []);
});

test('the walls stand where the collision boxes of models/spade.js are, and the refuge doorway stays open', () => {
  const house = S.spadeHouse(12, 11, 6).solid, [x0, x1] = span(house, 0); // 12 m along the avenue, eaves 1 m out
  assert.ok(x0 > -7.6 && x1 < 7.6);
  const p = S.spadeHouse(10, 10, 5, { walls: false }).solid.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) // no corner of the skin inside the 3.4 m doorway below its lintel
    assert.ok(!(p[i + 2] > 4.9 && Math.abs(p[i]) < 1.6 && p[i + 1] < 3), 'doorway blocked');
});
