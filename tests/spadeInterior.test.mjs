import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/masonryStub.mjs';
const { createInterior, bakeLight, castleDoor } = await import('../src/rendering/spadeInterior.js');
const { CASTLE_ROUTE } = await import('../src/models/spadeCastle.js');

test('baked light: brighter near a lamp and facing it, never below the ambient light', () => {
  const at = (x, n) => { const g = { attributes: { position: { array: [x, 0, 0] }, normal: { array: n }, color: { array: [1, 1, 1] } } }; bakeLight(g, [{ x: 0, y: 2, z: 0, rgb: [1, .5, .2], reach: 10 }], [.1, .1, .1]); return g.attributes.color.array[0]; };
  assert.ok(at(1, [0, 1, 0]) > at(6, [0, 1, 0])); assert.ok(at(1, [0, 1, 0]) > at(1, [0, -1, 0])); assert.ok(at(30, [0, 1, 0]) >= .1 * .99);
});

test('the castle inside keeps its triangle budget and leaves the doorway and the way up to the thrones clear', () => {
  const { solid, light, flames } = createInterior().finish(), total = [solid, light, flames].reduce((n, g) => n + g.index.array.length / 3, 0);
  if (process.env.SHOW) console.log(Math.round(total), 'door', castleDoor(11, 6, 1).index.array.length / 3);
  assert.ok(total < 26000, `${total} triangles`); // measured for speed on integrated graphics; raise only after measuring again
  const p = solid.attributes.position.array; // x is -u
  for (let i = 0; i < p.length; i += 3) {
    const u = -p[i], y = p[i + 1], v = p[i + 2];
    assert.ok(Number.isFinite(u + y + v));
    assert.ok(!(u < 125 && Math.abs(v) < 5.7 && y > 16.4 && y < 26.8), `doorway blocked at ${[u, y, v]}`);
    for (const r of CASTLE_ROUTE) assert.ok(!(Math.hypot(u - r.u, v - r.v) < .4 && y > r.top + .5 && y < r.top + 2.2), `way up blocked at ${[u, y, v]}`);
  }
});
