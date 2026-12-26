import test from 'node:test';
import assert from 'node:assert/strict';
import { grassGrows } from '../src/rendering/meadow.js';
import { PLAZA_ROUTES } from '../src/models/plaza.js';
import { RIDGE_PATH } from '../src/models/ridge.js';
import { SHRINE } from '../src/models/quest.js';
import { WATERFALL } from '../src/models/waterfall.js';

test('grass stays off the paving, the ridge trail, the tower and the water, and grows on the open lawn', () => {
  for (const [x, z] of [...PLAZA_ROUTES.flat(), ...RIDGE_PATH.map(p => [p.x, p.z]), [0, 0], [SHRINE.x, SHRINE.z], [WATERFALL.x, WATERFALL.z], [336, 1], [0, 336], [-336, 0]])
    assert.equal(grassGrows(x, z), false, `${x}, ${z}`);
  for (const [x, z] of [[4, 27], [-38, 34], [-60, 10]]) assert.equal(grassGrows(x, z), true, `${x}, ${z}`);
});
