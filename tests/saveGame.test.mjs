import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSaves, takeSnapshot, applySnapshot, pendingBoss } from '../src/models/saveGame.js';
import { TEST_STARTS, applyTestStart } from '../src/models/testStarts.js';
import { createSpadeCampaign } from '../src/models/spadeCampaign.js';
import { createCastleDiscovery } from '../src/models/spadeCastle.js';
import { createCastleEcho } from '../src/models/castleEcho.js';
import { createCloverCampaign } from '../src/models/cloverCampaign.js';
import { createHeartCampaign, heartLayout } from '../src/models/heartCampaign.js';
import { createDiamondCampaign } from '../src/models/diamondCampaign.js';
import { createInventory } from '../src/models/inventory.js';
import { createQuest } from '../src/models/quest.js';
import { createMana } from '../src/models/mana.js';
import { createWildMagic } from '../src/models/wildMagic.js';

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
const events = [];
function story(demoCured = false) {
  const inventory = createInventory({ onAdd: id => events.push(id) });
  const world = { hash: (a, b) => Math.abs(Math.sin(a + b)) % 1, heightAt: () => 0, isLandmarkArea: () => false };
  const quest = createQuest({ world, state: { chaos: .06, mode: 'calm' }, player: { position: { x: 200, y: 2.05, z: 200 } }, demoCured }); quest.reset();
  const echo = createCastleEcho(), discovery = createCastleDiscovery({ hasEcho: () => echo.recovered });
  return { quest, inventory, spade: { echo, castle: { discovery }, campaign: createSpadeCampaign() }, clover: createCloverCampaign(),
    heart: createHeartCampaign({ layout: heartLayout({ x: 350, z: 0 }) }), diamond: createDiamondCampaign(), mana: createMana(), won: new Set(),
    wild: createWildMagic({ sites: { leaves: { x: 20, z: 0 } }, groundAt: () => 0 }) };
}
const roundTrip = from => {
  const saved = JSON.parse(JSON.stringify(takeSnapshot(from))), to = story();
  applySnapshot(saved, to);
  assert.deepEqual(JSON.parse(JSON.stringify(takeSnapshot(to))), saved);
  return to;
};

for (const start of TEST_STARTS) test(`a journey saved at "${start.id}" comes back the same, silently`, () => {
  const from = story(start.chapter > 0); applyTestStart(start.id, from);
  events.length = 0;
  const to = roundTrip(from);
  assert.deepEqual(events, [], 'no reward callbacks on a reload');
  assert.equal(to.spade.campaign.gateOpen, from.spade.campaign.gateOpen);
});

test('progress inside a chapter survives', () => {
  const s = story();
  s.quest.restore({ stage: 'cursed', taken: [true, false, false] });
  s.spade.campaign.restore({ stage: 'lanterns', lit: ['gate', 'market'], strikes: 0 });
  s.clover.restore({ stage: 'road', generation: 2, guides: [3, 0, 2] });
  s.heart.restore({ stage: 'escort', checkpoints: 1, open: [s.heart.passages[0].id], revealed: [s.heart.passages[0].id], awakened: true });
  s.wild.restore({ found: ['leaves'] }); s.won.add('morcant'); s.mana.set(.7);
  const to = roundTrip(s);
  assert.equal(to.quest.embers.filter(e => e.taken).length, 1);
  assert.equal(to.quest.houndCarrying, true);
  assert.equal(to.spade.campaign.lit, 2);
  assert.equal(to.clover.generation, 2);
  assert.ok(to.heart.reefReady);
  assert.equal(to.wild.complete, true);
});

test('fitted relay fragments and a powered relay come back', () => {
  const s = story(), { diamond } = s;
  diamond.setTestStage('repair');
  for (let y = 0, n = 0; y < 4 && n < 4; y++) for (let x = 0; x < 4 && diamond.fitted < 4; x++) {
    const c = diamond.layout.center; diamond.fit({ x: c.x + (x - 1.5) * 3.2, z: c.z + (y - 1.5) * 3.2 }, 0); n = diamond.fitted;
  }
  assert.equal(diamond.fitted, 4);
  assert.equal(roundTrip(s).diamond.fitted, 4);
  for (let i = 0; i < 6 && diamond.stage === 'repair'; i++) { diamond.update(.1, diamond.layout.center, .9); diamond.update(.1, diamond.layout.center, 0); }
  assert.equal(diamond.stage, 'report');
  const to = roundTrip(s);
  assert.ok(to.diamond.relay.isSolved() && to.diamond.flow);
});

test('a sigil without its boss beaten still calls that boss', () => {
  const s = story(); const won = new Set();
  assert.equal(pendingBoss(s.inventory, won), null);
  s.inventory.add('tide-sigil', { silent: true }); assert.equal(pendingBoss(s.inventory, won), 'morcant');
  won.add('morcant'); assert.equal(pendingBoss(s.inventory, won), null);
  s.inventory.add('prism-sigil', { silent: true }); assert.equal(pendingBoss(s.inventory, won), 'sile');
});

test('storage: latest journey, per seed, and never in developer or playtest links', () => {
  const store = memory(), at = q => createSaves(store, new URLSearchParams(q));
  assert.equal(at('').load(), null);
  at('').write({ seed: 1234, mana: 1 }); at('').write({ seed: 77, mana: .5 });
  assert.equal(at('').load().seed, 77);
  assert.equal(at('seed=1234').load().mana, 1);
  assert.equal(at('seed=5').load(), null);
  for (const q of ['unlock=all', 'scene=mark', 'start=clover', 'playtest']) { assert.equal(at(q).load(), null); assert.equal(at(q).write({ seed: 9 }), false); }
  store.setItem('dreamscape.save.77', '{broken'); assert.equal(at('').load(), null);
  store.setItem('dreamscape.save.77', '{"version":0,"seed":77}'); assert.equal(at('').load(), null);
  at('').setAside(1234); assert.match(store.getItem('dreamscape.save.1234.unreadable'), /1234/);
  at('').erase(1234); assert.equal(at('seed=1234').load(), null);
  const blocked = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
  assert.equal(createSaves(blocked).load(), null); assert.equal(createSaves(blocked).write({ seed: 1 }), false); createSaves(blocked).erase(1);
});
