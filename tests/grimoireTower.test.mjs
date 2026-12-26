import test from 'node:test';
import assert from 'node:assert/strict';

import './helpers/masonryStub.mjs';
const { towerGeometry, TOWER_TOP } = await import('../src/rendering/grimoireTower.js');

test('the tower stays light enough to draw, has no broken corners, and fits its footprint and height', () => {
  const { stone, light, triangles } = towerGeometry();
  assert.ok(triangles > 5000 && triangles < 12000, `${triangles} triangles`); // the speed budget: raise it only after measuring
  for (const g of [stone, light]) for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite));
  const p = stone.attributes.position.array; let top = 0, reach = 0;
  for (let i = 0; i < p.length; i += 3) { top = Math.max(top, p[i + 1]); if (p[i + 1] < 2) reach = Math.max(reach, Math.hypot(p[i], p[i + 2])); }
  assert.ok(Math.abs(top - TOWER_TOP) < .05, `top ${top}`);
  assert.ok(reach < 3.7, `foot reaches ${reach} m`); // the player is stopped 2.8 m + their own width from the middle
});
