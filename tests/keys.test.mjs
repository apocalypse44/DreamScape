// Every key and mouse button the game listens to, and where it means what. Two meanings may share a key only if they
// can never both be live. Adding a key to the game without adding it here fails the last test.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';

// Places: 'world' is live in every kingdom; the kingdoms exclude each other; 'fight' (a boss arena) and 'scene' (story
// scenes, page reveals: they capture every key first) and 'map' exclude everything else.
const KINGDOMS = ['hub', 'spade', 'clover', 'heart', 'diamond'];
// 'chase' (the Ember Hound's) is hub land, but the hound is cursed then, so there is no dog to pet.
const live = place => place === 'world' ? KINGDOMS : place === 'any' ? [...KINGDOMS, 'fight'] : [place];
const BINDINGS = [
  // code, place, what it does, file it is read in
  ...['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(k => [k, 'any', 'move', 'controllers/player.js']),
  ['Space', 'any', 'jump (closes an open dialogue first, and then does not jump)', 'controllers/input.js'],
  ['KeyC', 'any', 'sneak', 'controllers/player.js'],
  ['KeyR', 'any', 'hold: restart the story', 'controllers/input.js'],
  ['KeyI', 'any', 'side panels', 'controllers/input.js'],
  ['KeyH', 'any', 'help', 'views/helpPanel.js'],
  ['KeyM', 'any', 'map', 'views/worldMap.js'],
  ['KeyN', 'any', 'music', 'rendering/music.js'],
  ['KeyT', 'any', 'route', 'controllers/game.js'],
  ['KeyG', 'world', 'mana surge', 'controllers/game.js'],
  ['Mouse0', 'world', 'gale', 'controllers/game.js'],
  ...[1, 2, 3, 4, 5].map(n => [`Digit${n}`, 'world', 'demo travel', 'views/demoSpawns.js']),
  ['KeyE', 'hub', 'pet the dog', 'controllers/encounters.js'],
  ['KeyE', 'chase', 'grab a wall or a ledge', 'controllers/emberChase.js'],
  ['KeyE', 'spade', 'call the wisps, or open the chest when standing at it', 'controllers/game.js'],
  ['KeyE', 'clover', 'talk, use', 'rendering/cloverCampaign.js'],
  ['KeyE', 'heart', 'talk, use', 'rendering/heartCampaign.js'],
  ['KeyE', 'diamond', 'read', 'rendering/diamondRow.js'],
  ['KeyQ', 'spade', 'push the wisps', 'controllers/game.js'], ['Mouse2', 'spade', 'push the wisps', 'controllers/game.js'],
  ['KeyF', 'spade', 'wisps back', 'controllers/game.js'],
  ['KeyQ', 'heart', 'Tide Hook (its crystals hang only over the reef)', 'controllers/game.js'],
  ['KeyB', 'heart', 'sight', 'rendering/heartCampaign.js'],
  ['KeyL', 'clover', 'growth study', 'rendering/cloverCampaign.js'],
  ['KeyV', 'diamond', 'fit a piece', 'rendering/diamondCampaign.js'], ['KeyX', 'diamond', 'lift a piece', 'rendering/diamondCampaign.js'],
  ['Mouse0', 'fight', 'strike or flame', 'controllers/bossFights.js'], ['Mouse2', 'fight', 'block or ward', 'controllers/bossFights.js'],
  ['KeyF', 'fight', 'dodge', 'controllers/bossFights.js'], ['KeyG', 'fight', 'chaos', 'controllers/bossFights.js'],
  ['KeyX', 'fight', 'sheathe', 'controllers/bossFights.js'], ['KeyJ', 'fight', 'strike', 'controllers/bossFights.js'], ['KeyK', 'fight', 'block', 'controllers/bossFights.js'],
  ['KeyQ', 'fight', 'grapple, or stone wall against Morcant (never both)', 'controllers/bossFights.js'],
  ['KeyE', 'fight', 'gale', 'models/grimoireSpells.js'],
  ...[1, 2, 3, 4].map(n => [`Digit${n}`, 'fight', 'spells', 'models/grimoireSpells.js']),
];
const read = file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');

test('no key or button has two meanings in one place', () => {
  const seen = new Map();
  for (const [code, place, what] of BINDINGS) for (const p of live(place)) {
    const slot = `${code} in ${p}`;
    assert.ok(!seen.has(slot), `${slot}: "${seen.get(slot)}" and "${what}"`);
    seen.set(slot, what);
  }
});
test('the guards that keep shared keys apart are in place', () => {
  const game = read('controllers/game.js').replace(/\r/g, '');
  assert.match(game, /isAvailable: \(\) => [^\n]*!bosses\.busy/, '1–5 must not travel out of a boss fight');
  assert.match(game, /tapped\('KeyG'\)[^\n]*!bosses\.busy/);
  assert.match(game, /if \(!houndScene\.active && !bosses\.busy\) updateSwarm/);
  assert.doesNotMatch(game, /pointerButtons\.has\(0\)/, 'the left button is the gale, not the wisps');
  assert.match(game, /keys\.has\("KeyE"\) && !spade\.atChest/);
  assert.match(game, /isInputActive: \(\) => [^\n]*< TOWER_LAND/, 'petting stays out of the kingdoms');
  const encounters = read('controllers/encounters.js'); assert.match(encounters, /if \(cursed\(\) \|\|/, 'E grabs walls in the chase: no petting while cursed'); assert.match(encounters, /cursed = \(\) => quest\.stage === 'cursed' \|\| quest\.stage === 'return'/);
});
test('every key the source reads is listed above', () => {
  const SCENES = ['controllers/houndScene.js', 'controllers/cloverScenes.js', 'controllers/doorScene.js', 'controllers/grimoirePages.js'];
  const known = new Set(BINDINGS.map(([code]) => code));
  for (const dir of ['controllers', 'rendering', 'views', 'models']) for (const name of readdirSync(new URL(`../src/${dir}`, import.meta.url))) {
    const file = `${dir}/${name}`;
    if (!name.endsWith('.js') || /Lab\.js$/.test(name) || SCENES.includes(file)) continue;
    for (const [, code] of read(file).matchAll(/['"](Key[A-Z]|Digit\d)['"]/g)) assert.ok(known.has(code), `${code} in ${file} is not in the table`);
    for (const [, code] of read(file).matchAll(/\b(Key[A-Z]): '/g)) assert.ok(known.has(code), `${code} in ${file} is not in the table`);
  }
});
