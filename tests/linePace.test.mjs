import assert from 'node:assert/strict';
import { test } from 'node:test';
const { createLineHold, nextAt, readSeconds } = await import(new URL('../src/models/linePace.js', import.meta.url));
const { createMorcantFight, MORCANT_FIGHT: F } = await import(new URL('../src/models/morcantFight.js', import.meta.url));

test('the hold runs freely without voice info, and before the next line only while speaking or unread', () => {
  const h = createLineHold();
  h.said('a fairly long line of eleven words that takes a while to read');
  assert.equal(h.step(.1, 4.95, 5, undefined), .1);        // the lab and tests: as written
  assert.equal(h.step(.1, 1, 5, true), .1);                // far from the next line: no hold
  const held = h.step(.1, 4.95, 5, true);
  assert.ok(held < .1 && 4.95 + held < 5);                 // creeps, never crosses
  const free = createLineHold();
  assert.equal(free.step(.1, 4.95, 5, false), .1);          // nothing said, nothing playing
  assert.equal(nextAt([2, 6], 3, 10), 6); assert.equal(nextAt([2, 6], 7, 10), 10);
  assert.equal(readSeconds('short'), 2.5);
});

test("Morcant's intro waits for a line still being voiced: no next line and no fight until it ends", () => {
  const fight = createMorcantFight({ center: { x: 0, z: 0 }, radius: 16, pylons: [{ x: 7, z: 7 }], random: () => .5 });
  const io = { player: { x: 0, y: 2.05, z: 8 }, feet: 0, grounded: true, hurt: () => 'hit' };
  const lines = () => fight.takeEvents().filter(e => e.type === 'line').length;
  fight.start(); let said = 0;
  for (let t = 0; t < F.intro + 5; t += 1 / 60) { fight.update(1 / 60, { ...io, speaking: said > 0 }); said += lines(); } // the first line, once said, never stops
  assert.equal(said, 1); assert.equal(fight.phase, 'intro'); assert.ok(fight.snapshot().subtitle, 'its subtitle stays up');
  for (let t = 0; t < F.intro && fight.phase === 'intro'; t += 1 / 60) { fight.update(1 / 60, { ...io, speaking: false }); said += lines(); } // the voice ends
  assert.equal(said, 2); assert.equal(fight.phase, 'gate');
});
