import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const cache = new Map();
function moduleUrl(file) {
  const key = file.href;
  if (!cache.has(key)) {
    const source = readFileSync(file, 'utf8').replace(/from\s+(['"])(\.[^'"]+)\1/g,
      (_, quote, path) => `from ${quote}${moduleUrl(new URL(path, file))}${quote}`);
    cache.set(key, `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  }
  return cache.get(key);
}

const { createQuest, SHRINE } = await import(moduleUrl(new URL('../src/models/quest.js', import.meta.url)));

function setup(callbacks = {}) {
  const world = {
    hash(a, b) {
      const value = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
      return value - Math.floor(value);
    },
    heightAt(x, z, score) { return score * 20 + Math.sin(x * 0.2) + Math.cos(z * 0.2); },
    isLandmarkArea() { return false; },
  };
  const state = { chaos: 0.06, mode: 'calm' };
  const player = { position: { x: 0, y: 2.05, z: 0 } };
  return { quest: createQuest({ world, state, player, ...callbacks }), state, player };
}

test('the explicit Clover demo preset keeps the companion cured through chaos and repeated resets', () => {
  const {quest,state}=setup({demoCured:true});quest.reset();
  assert.equal(quest.stage,'cured');assert.ok(quest.embers.every(e=>e.taken));
  state.chaos=.95;quest.update();assert.equal(quest.stage,'cured');
  quest.reset();assert.equal(quest.stage,'cured');
});

test('the chase hands over its embers in order, and only an offering at the shrine cures', () => {
  const pickups = []; let completeOffering;
  const { quest, state, player } = setup({ onEmberPickup: (...args) => pickups.push(args), onOfferEmbers: done => { completeOffering = done; } });
  quest.collect(1); assert.equal(quest.embers[0].taken, false); // nothing to gather before the curse
  state.chaos = 0.7; quest.update(); assert.equal(quest.stage, 'cursed'); assert.match(quest.goal, /GRIMOIRE TOWER/);
  quest.chaseGoal = 'CLIMB'; quest.update(); assert.equal(quest.goal, 'CLIMB');
  quest.collect(1); quest.collect(1); quest.collect(3); assert.deepEqual(pickups, [[0, 1, 3], [1, 2, 3], [2, 3, 3]]); assert.equal(quest.stage, 'return');
  state.chaos = 0.06; player.position = { x: SHRINE.x, y: 2.05, z: SHRINE.z }; quest.update();
  assert.equal(completeOffering, undefined, 'not while the stones are still carrying you down');
  quest.chaseGoal = null; quest.update(); assert.equal(quest.stage, 'return'); completeOffering(); assert.equal(quest.stage, 'cured');
  quest.reset(); assert.equal(quest.stage, 'companion'); assert.ok(quest.embers.every(ember => !ember.taken));
});

test('a saved chase goes on from its embers; an older save with any two is still two', () => {
  const { quest } = setup();
  quest.restore({ stage: 'cursed', taken: [false, true, true] }); assert.deepEqual(quest.snapshot(), { stage: 'cursed', taken: [true, true, false] });
  quest.restore({ stage: 'return', taken: [true, true, true] }); assert.equal(quest.stage, 'return');
});

test('the dog and its curse belong to the Tower: running wild in a kingdom wakes nothing, and coming back does', () => {
  const { quest, state, player } = setup();
  player.position = { x: -380, y: 2.05, z: 0 }; state.chaos = .9; quest.update();
  assert.equal(quest.stage, 'companion'); assert.ok(quest.away); assert.match(quest.goal, /WAITS AT THE GRIMOIRE TOWER/);
  player.position.x = -275; quest.update(); assert.ok(quest.away, 'no flicker at the border');
  player.position.x = -200; quest.update(); assert.ok(!quest.away); assert.equal(quest.stage, 'cursed');
});
