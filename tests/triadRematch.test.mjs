import assert from 'node:assert/strict';
import { test } from 'node:test';
const { createSpellBook, crosses } = await import(new URL('../src/models/refraction.js', import.meta.url));
const { createTriadRematch, REMATCH: R } = await import(new URL('../src/models/triadRematch.js', import.meta.url));

test('Refraction: in Chaos the lance splits in three, the ward reflects, the wall grows spikes, the gale pulls', () => {
  const b = createSpellBook(), e = () => {}, p = { x: 0, y: 2, z: 0 }, aim = { rune: 'flame', from: { x: 0, y: 1.5, z: -.7 }, aim: { x: 0, y: 1.5, z: -10 }, facing: Math.PI };
  b.cast(aim, false, p, e); assert.equal(b.snapshot().lances.length, 1); b.step(1);
  b.cast(aim, true, p, e); assert.equal(b.snapshot().lances.filter(l => l.chaos).length, 3);
  b.cast({ rune: 'tide' }, true, p, e); assert.equal(b.wardCatch(), 'reflect');
  b.cast({ rune: 'earth', facing: 0 }, true, p, e); assert.ok(b.snapshot().walls[0].spikes);
  assert.ok(b.wallAcross({ x: 0, z: 0 }, { x: 0, z: 8 }) && !b.wallAcross({ x: 9, z: 0 }, { x: 9, z: 8 }));
  b.cast({ rune: 'wind', facing: 0 }, true, p, e); assert.equal(b.galeAt({ x: 0, z: 4 }), 'pull'); assert.ok(b.freshPull);
  assert.ok(crosses({ x: -1, z: 0 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: 0, z: 1 }));
});

test('the rematch: reflected spears break Morcant’s supports, then Sile and Morcant each fall to their Refraction answer', () => {
  const f = createTriadRematch({ center: { x: 0, z: 0 }, floor: 0, random: () => .5 }); const types = [];
  const io = { player: { x: 0, y: 2.05, z: 6 }, feet: 0, grounded: true, invulnerable: false, hurt: () => 'hit', onDown: () => {} };
  let swing = 0; const run = (s, extra = {}) => { for (let t = 0; t < s; t += 1 / 60) { f.update(1 / 60, { ...io, ...extra }); types.push(...f.takeEvents().map(e => e.type)); extra = { ...extra, chaosPress: false, swordHit: null, cast: null }; } };
  f.start(); f.skip(); run(.05); assert.equal(f.phase, 'morcant');
  run(1 / 60, { chaosPress: true }); assert.ok(f.snapshot().chaos);
  // Keep a Chaos ward up: every spear goes back into a support.
  for (let i = 0; i < 12 && !types.includes('armourBreak'); i++) { run(1 / 60, { cast: { rune: 'tide' } }); run(4.2); if (!f.snapshot().chaos) { io.hurt = () => 'blocked'; run(3); io.hurt = () => 'hit'; run(1 / 60, { chaosPress: true }); } }
  assert.ok(types.includes('reflect') && types.includes('armourBreak'), 'reflected spears break both supports');
  io.invulnerable = true;
  const strike = spot => { io.player = { x: spot.x, y: spot.y + .9, z: spot.z + 1.5 }; run(1 / 60, { swordHit: { id: ++swing, reach: 2.1, arc: 1.9, facing: Math.PI } }); };
  for (let i = 0; i < 20 && f.phase === 'morcant'; i++) { const m = f.snapshot().morcant; strike({ x: m.x, y: m.y + .5, z: m.z }); }
  assert.equal(f.phase, 'mKneel'); f.skip(); run(.05); assert.equal(f.phase, 'duo');
  // Morcant: a wall across his current frees the spirit, the seal opens, strike it.
  const s0 = f.snapshot(), mid = { x: (s0.springAt.x + s0.morcant.x) / 2, z: (s0.springAt.z + s0.morcant.z) / 2 };
  io.player = { x: mid.x, y: 2.05, z: mid.z + 3.4 }; run(1 / 60, { cast: { rune: 'earth', facing: Math.PI } }); assert.ok(types.includes('currentCut'));
  run(R.spirit.fly + .1); assert.ok(f.snapshot().sealOpen); const m = f.snapshot().morcant; strike({ x: m.x, y: m.y + .7, z: m.z }); assert.ok(f.snapshot().sealCut);
  // Sile: stand still in the circle in Calm, then Chaos Gale pulls each shard in.
  const c = f.snapshot().circleAt; io.player = { x: c.x, y: 2.05, z: c.z }; run(1.2); assert.ok(f.snapshot().revealed);
  run(1 / 60, { chaosPress: true }); assert.ok(f.snapshot().chaos, 'charge carried from the Morcant fight');
  for (let i = 0; i < 3; i++) { const sh = f.snapshot().shards.find(x => !x.seated); if (!sh) break; io.player = { x: c.x, y: 2.05, z: c.z }; run(1 / 60, { cast: { rune: 'wind', facing: Math.atan2(sh.x - c.x, sh.z - c.z) } }); run(1.3); }
  assert.ok(f.snapshot().shards.every(x => x.seated) && types.includes('inverted'));
  run(.6); const sl = f.snapshot().sile; strike({ x: sl.x, y: sl.y + .2, z: sl.z }); assert.ok(f.snapshot().siphonCut || f.phase === 'claim');
  assert.equal(f.phase, 'claim'); f.skip(); run(.05); assert.equal(f.phase, 'done');
  assert.ok(types.includes('shardPulled'));
});

test('standing still and taking every hit until knocked out, again and again, never breaks either fight', async () => {
  const { createVeyrFight } = await import(new URL('../src/models/veyrFight.js', import.meta.url));
  for (const [fight, from, p] of [[createTriadRematch({ center: { x: 0, z: 0 }, floor: 0, random: () => .5 }), 'morcant', { x: -2, y: 2.05, z: 0 }],
    [createTriadRematch({ center: { x: 0, z: 0 }, floor: 0, random: () => .5 }), 'duo', { x: 0, y: 2.05, z: 0 }],
    [createVeyrFight({ center: { x: 0, z: 0 }, floor: 0, random: () => .5 }), 'hollow', { x: 0, y: -27.95, z: 4 }]]) {
    let downs = 0; fight.start(from === 'morcant' ? 'mIntro' : from); if (from === 'morcant') fight.skip();
    const io = { player: { ...p }, feet: p.y - 2.05, grounded: true, invulnerable: false, hurt: () => 'hit', onDown: () => { downs++; } };
    for (let t = 0; t < 240; t += 1 / 30) { fight.update(1 / 30, io); fight.takeEvents(); io.player = { ...p }; }
    assert.ok(downs >= 1, `${from}: knocked out at least once`);
  }
});
