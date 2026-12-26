import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/masonryStub.mjs';
const A = await import('../src/rendering/arenaMasonry.js');
const count = g => g.index.array.length / 3, TAU = Math.PI * 2;
const at = (a, r) => ({ x: Math.sin(a) * r, z: Math.cos(a) * r });
const hall = A.gatehall({ radius: 16, wall: 12, half: 2.2, height: 6.5, bigHalf: 3.4, bigHeight: 8.5 });
const spires = [1.05, 2.1, Math.PI, -2.1, -1.05].map(a => at(a, 17.2)), obelisks = [.95, -.95, Math.PI].map(a => at(a, 9.5));
const court = A.forecourt({ radius: 21, spires, obelisks });
const wedge = Array.from({ length: 8 }, (_, i) => A.courtWedge(i, 13, i / 8 * TAU + .02, TAU / 8 - .04)), hollow = A.hollowFloor(12);
// Every triangle that stands in the space bodies move through (.35 to 2 m up), by distance from the middle.
function standing({ solid, light }, inside, allowed = () => false) {
  const found = [];
  for (const g of [solid, light]) for (let t = 0, i = g.index.array, p = g.attributes.position.array; t < i.length; t += 3) {
    const c = [0, 1, 2].map(k => (p[i[t] * 3 + k] + p[i[t + 1] * 3 + k] + p[i[t + 2] * 3 + k]) / 3);
    if (c[1] > .35 && c[1] < 2 && Math.hypot(c[0], c[2]) < inside && !allowed(c[0], c[2])) found.push(c.map(v => +v.toFixed(1)));
  }
  return found;
}
test('the arenas stay inside their triangle budgets and have no broken corners', () => {
  const parts = { hall: [hall, 26000], fire: [hall.fire, 900], spine: [A.spine(6, .7), 1200], court: [court, 40000], hollow: [hollow, 3000], perch: [A.perch(), 3000], ruins: [A.courtRuins([0]), 8000], gate: [A.boneGate(2.6, 7.5), 5500], basin: [A.springBasin(), 400], ring: [A.armillary(27, .35, 2.6), 800] };
  wedge.forEach((w, i) => { parts[`wedge ${i}`] = [w, 900]; }); [0, 1, 2].forEach(i => { parts[`fragment ${i}`] = [A.courtFragment(3.6, i), 1100]; }); [0, 1, 2, 3].forEach(i => { parts[`piece ${i}`] = [A.castlePiece(i), 2200]; parts[`kingdom ${i}`] = [A.lostKingdom(i), 6500]; });
  const size = made => ['solid', 'light'].map(k => made[k]).concat(made.index ? made : []).filter(Boolean), sum = made => size(made).reduce((s, g) => s + count(g), 0);
  if (process.env.SHOW) console.log(Object.entries(parts).map(([n, [g]]) => `${n} ${sum(g)}`).join(', '));
  for (const [name, [made]] of Object.entries(parts)) for (const g of size(made)) for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), name);
  assert.deepEqual(Object.entries(parts).filter(([, [g, most]]) => sum(g) > most).map(([n, [g, most]]) => `${n} ${sum(g)} > ${most}`), []);
});
test('nothing stands on a fight floor that the fight does not know about', () => {
  assert.deepEqual(standing(hall, 15.1), []); // bossFights.js keeps the traveller within 15.1 m
  const known = (x, z) => Math.hypot(x, z) < 3 || obelisks.some(o => Math.hypot(x - o.x, z - o.z) < 1) || spires.some(s => Math.hypot(x - s.x, z - s.z) < 2.1);
  assert.deepEqual(standing(court, 20, known), []);
  for (const w of wedge) assert.deepEqual(standing(w, 12.4), []);
  assert.deepEqual(standing(hollow, 12), []);
});
