import assert from 'node:assert/strict';
import { test } from 'node:test';
const { createVeyrFight, chainProgress, VEYR_FIGHT: V } = await import(new URL('../src/models/veyrFight.js', import.meta.url));

function rig(random = () => .3) {
  const f = createVeyrFight({ center: { x: 0, z: 0 }, floor: 0, random }); let swing = 0; const types = [];
  const io = { player: { x: 0, y: 2.05, z: 9 }, feet: 0, grounded: true, invulnerable: true, hurt: () => 'blocked', onDown: () => {} };
  const run = (s, extra = {}) => { for (let t = 0; t < s; t += 1 / 60) { f.update(1 / 60, { ...io, ...extra }); types.push(...f.takeEvents().map(e => e.type)); extra = { ...extra, chaosPress: false, swordHit: null, cast: null }; } };
  const strike = spot => { io.player = { x: spot.x, y: spot.y + .9, z: spot.z + 1.5 }; run(1 / 60, { swordHit: { id: ++swing, reach: 2.1, arc: 1.9, facing: Math.PI } }); };
  return { f, io, run, strike, types };
}

test('the finale runs from the anchors to the sunbeam, and skipping lands on the same states', () => {
  const { f, io, run, strike, types } = rig();
  f.start(); f.skip(); run(.05); assert.equal(f.phase, 'ward');
  const anchors = () => f.snapshot().anchors;
  strike(anchors().find(a => a.real)); assert.ok(types.includes('needChaos'), 'Calm swings do not break a true anchor');
  const decoy = anchors().find(a => !a.real); strike(decoy); assert.ok(types.includes('decoy') && f.snapshot().bound, 'a decoy lashes and binds');
  run(V.decoy.bind + .1); assert.ok(!f.snapshot().bound, 'the chains let go');
  run(1 / 60, { chaosPress: true }); assert.ok(f.snapshot().chaos);
  for (const a of anchors().filter(a => a.real)) strike(a);
  assert.ok(types.includes('wardDown')); run(V.descend + .1);
  const v = f.snapshot().veyr; strike({ x: v.x, y: v.y, z: v.z }); assert.equal(f.phase, 'monologue');
  run(V.monologue + .05); assert.equal(f.phase, 'chainShot'); assert.ok(types.filter(t => t === 'line').length >= 3, 'he tells where his chains came from');
  run(5); assert.equal(types.filter(t => t === 'portal').length, V.chains.count, 'one burning portal per cut');
  f.skip(); run(.05); assert.equal(f.phase, 'transform'); assert.ok(types.includes('toHollow') && f.snapshot().platformBroken);
  f.skip(); run(.05); assert.equal(f.phase, 'hollow'); assert.ok(f.snapshot().voidForm);
  for (const s of f.tetherAt) { strike(s); strike(s); }
  assert.ok(types.includes('allCut'));
  io.player = { x: 30, y: -27.95, z: 30 }; run(4); assert.ok(f.snapshot().open, 'the great blade misses out of its line and he opens');
  const h = f.snapshot().veyr; strike({ x: h.x, y: h.y, z: h.z }); assert.equal(f.phase, 'clashShot');
  f.skip(); run(.05); assert.equal(f.phase, 'calm'); assert.ok(f.snapshot().crownBroken);
  run(1 / 60, { chaosPress: true }); assert.equal(f.phase, 'ending'); f.skip(); run(.05); assert.equal(f.phase, 'done');
});

test('his binding kit: Calm stillness reveals roots, thralls free for charge, a Chaos ward snaps his chains back', () => {
  const { f, io, run, strike, types } = rig();
  f.start(); f.skip(); run(.05); io.invulnerable = false; io.hurt = () => 'hit';
  run(1); assert.ok(f.snapshot().revealed && types.includes('rootReveal'));
  run(V.every * 3); const th = f.snapshot().thralls; assert.ok(th.length, 'marionettes arrive');
  const before = f.snapshot().charge; strike({ x: th[0].x, y: th[0].y + .1, z: th[0].z }); assert.ok(types.includes('freed') && f.snapshot().charge >= Math.min(3, before));
  run(1 / 60, { chaosPress: true }); run(1 / 60, { cast: { rune: 'tide' } });
  for (let i = 0; i < 400 && !types.includes('recoil'); i++) run(1 / 60);
  assert.ok(types.includes('recoil'), 'Refraction: a Chaos Tide Ward throws his chain lance back');
  const S = f.shotAt; assert.ok(chainProgress(0, .5) === 0 && chainProgress(4, S.portals[4] - .01) === 0, 'each chain waits for its portal');
  assert.ok(chainProgress(0, S.hold + .1) > .85 && chainProgress(0, S.hold + .1) < 1 && chainProgress(2, S.impact + .01) === 1, 'they hang a breath short, then strike');
});
