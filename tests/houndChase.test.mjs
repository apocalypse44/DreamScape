import assert from 'node:assert/strict';
import { test } from 'node:test';
globalThis.THREE = { MathUtils: { clamp: (v, a, b) => Math.min(b, Math.max(a, v)) } };
const { createPlayerController, createSurfaceAt } = await import('../src/controllers/player.js');
const { createParkour, PARKOUR } = await import('../src/models/parkour.js');
const { createHoundChase, COURSE, WALLS, CHASE, houndAt, PATH_LENGTH } = await import('../src/models/houndChase.js');

class Vector { constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); } set(x, y, z) { Object.assign(this, { x, y, z }); return this; } }
const DT = 1 / 60;
/** The lab's own pace and step order (views/movementLab.js), without the drawing. */
function rig({ platforms, walls = [], ground = () => -60, courseRecovery = null }) {
  const state = { locked: true, chaos: .06, yaw: Math.PI, lastMoveAngle: 0, hintTimer: 0 }, keys = new Set();
  const player = { position: new Vector(), velocity: new Vector(), grounded: true };
  const surfaceAt = createSurfaceAt(platforms, ground), parkour = createParkour({ ledges: platforms, surfaceAt, walls });
  const controller = createPlayerController({ state, keys, player, chunks: new Map(), terrainHeight: ground, staticColliders: [], platforms, courseRecovery: p => { const to = courseRecovery?.(p); if (to) parkour.reset(); return to; },
    locomotion: { walkSpeed: 4.2, sprintSpeed: 7.8, crouchSpeed: 2, smooth: true, variableJump: true, drive: () => parkour.drive } });
  const events = [];
  return { state, keys, player, parkour, controller, events, surfaceAt,
    press() { player.jumpBuffer = .15; keys.add('Space'); },
    stepBy(dt) { const r = parkour.update(dt, { moveX: 0, moveZ: 0, look: { x: 0, z: 1 } }, player); if (!r.owns) controller.update(dt); },
    step() {
      const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), d = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), n = Math.hypot(f, d) || 1, sin = Math.sin(state.yaw), cos = Math.cos(state.yaw);
      const r = parkour.update(DT, { moveX: (-sin * f + cos * d) / n, moveZ: (-cos * f - sin * d) / n, fast: keys.has('ShiftLeft'), up: f, right: d, grab: keys.has('KeyE'), look: { x: -Math.sin(state.yaw), z: -Math.cos(state.yaw) } }, player);
      if (r.event) events.push(r.event);
      if (!r.owns) controller.update(DT);
    } };
}
const box = (z0, z1, top, extra = {}) => ({ x: 0, z: (z0 + z1) / 2, width: 6, depth: z1 - z0, top, bottom: top - 6, solid: true, ...extra });
/** Sprint off `from`, jump at its edge, maybe dash, and report whether the feet end on `to`. */
function leap(from, to, { dash = false, grab = true } = {}) {
  const r = rig({ platforms: [from, to] }); r.controller.teleport({ x: 0, z: from.z - from.depth / 2 + 1, top: from.top, yaw: Math.PI });
  r.keys.add('KeyW'); r.keys.add('ShiftLeft'); if (grab) r.keys.add('KeyE'); let jumped = false, dashed = false;
  for (let i = 0; i < 400; i++) {
    const edge = Math.min(from.z + from.depth / 2, to.z - to.depth / 2 - .8); // a wall standing against the slab stops you short of the edge
    if (!jumped && r.player.position.z > edge - .1) { r.press(); jumped = true; }
    else if (jumped && dash && !dashed && !r.player.grounded && r.player.velocity.y < 0) { r.press(); dashed = true; }
    r.step();
    if (jumped && r.player.grounded && r.player.position.z > to.z - to.depth / 2 - .6) return { made: Math.abs(r.player.position.y - 2.05 - to.top) < .1, events: r.events };
    if (r.player.position.y < -20) break;
  }
  return { made: false, events: r.events };
}

test('a wall too high to jump is climbed by its ledge, and one out of reach is not', () => {
  const high = leap(box(0, 10, 0), box(10, 20, 3.2)); assert.ok(high.made); assert.deepEqual(high.events, ['grab']);
  assert.ok(!leap(box(0, 10, 0), box(10, 20, 5.2)).made);
  const hands = leap(box(0, 10, 0), box(10, 20, 3.2), { grab: false }); assert.ok(!hands.made); assert.deepEqual(hands.events, [], 'nothing is caught without E');
});
test('nothing sticks by itself: a wall is only held after E, and a hang waits for you', () => {
  const r = rig({ platforms: [box(0, 10, 0), box(10, 16, 6)], walls: [face()] }); r.controller.teleport({ x: 0, z: 9, top: 0, yaw: Math.PI });
  r.keys.add('KeyW'); for (let i = 0; i < 60; i++) r.step(); assert.deepEqual(r.events, []); assert.equal(r.parkour.hint, 'grab');
  r.keys.add('KeyE'); r.step(); r.keys.clear(); for (let i = 0; i < 30; i++) r.step(); assert.deepEqual(r.events, ['climb']); assert.equal(r.parkour.hint, 'wall', 'E is a tap, not a hold');
  for (const [key, up] of [['KeyW', true], ['Space', true], ['KeyS', false]]) { // from a hang: W or Space pulls up, S lets go
    const h = rig({ platforms: [box(0, 10, 0), box(10, 20, 3.9)] }); h.controller.teleport({ x: 0, z: 9.3, top: 0, yaw: Math.PI }); h.press(); h.step();
    for (let i = 0; i < 90 && !h.events.length; i++) { h.keys.delete('KeyE'); if (h.parkour.hint === 'grab') h.keys.add('KeyE'); h.step(); } h.keys.clear();
    for (let i = 0; i < 180; i++) h.step(); assert.equal(h.parkour.hint, 'hang'); assert.ok(Math.abs(h.player.position.y - 2.05 - (3.9 - PARKOUR.arms)) < .05, 'arms straight');
    if (key === 'Space') h.press(); else h.keys.add(key); for (let i = 0; i < 60; i++) h.step(); assert.equal(h.player.position.y > 5, up, key); assert.ok(h.player.grounded);
  }
});
test('E pressed a little early still catches; long before, it does not', () => {
  for (const [early, caught] of [[.1, true], [.3, true], [.8, false]]) { const r = rig({ platforms: [box(0, 30, 0), box(30, 36, 6)], walls: [face({ z: 30 })] }); r.controller.teleport({ x: 0, z: 30 - .95 - 4.2 * early - .05, top: 0, yaw: Math.PI });
    r.player.velocity.z = 4.2; r.keys.add('KeyW'); r.keys.add('KeyE'); r.step(); r.keys.delete('KeyE'); for (let i = 0; i < 90; i++) r.step(); assert.equal(r.events.includes('climb'), caught, `${early} s early`); }
});

test('a jump that clears the edge simply lands, and a low ceiling is never climbed into', () => {
  assert.deepEqual(leap(box(0, 10, 0), box(13, 20, .6)).events, []);
  const roof = { ...box(10, 20, 9), bottom: 3.6 }, wall = box(10, 20, 3.2), r = rig({ platforms: [box(0, 10, 0), wall, roof] });
  r.controller.teleport({ x: 0, z: 8, top: 0, yaw: Math.PI }); r.keys.add('KeyW'); r.press(); for (let i = 0; i < 90; i++) r.step();
  assert.deepEqual(r.events, []);
});
test('the long gap needs the Gale dash; one dash per jump, ready again on landing', () => {
  const from = box(0, 10, 0), to = box(20, 30, .8);
  assert.ok(!leap(from, to).made); const dashed = leap(from, to, { dash: true }); assert.ok(dashed.made); assert.equal(dashed.events.filter(e => e === 'dash').length, 1);
  const r = rig({ platforms: [box(-50, 50, 0)], ground: () => 0 }); r.controller.teleport({ x: 0, z: 0, top: 0, yaw: Math.PI }); r.press(); r.step();
  for (let i = 0; i < 20; i++) r.step(); r.press(); for (let i = 0; i < 16; i++) r.step(); r.press(); r.step();
  assert.equal(r.events.filter(e => e === 'dash').length, 1); for (let i = 0; i < 90; i++) r.step(); assert.ok(r.player.grounded && r.parkour.charged);
});
test('pressing jump just before landing is still a buffered jump', () => {
  const r = rig({ platforms: [], ground: () => 0 }); r.controller.teleport({ x: 0, z: 0, top: 0, yaw: Math.PI }); r.press(); r.step();
  while (!(r.player.velocity.y < 0 && r.player.position.y - 2.05 < .5)) r.step();
  r.press(); for (let i = 0; i < 12; i++) r.step();
  assert.deepEqual(r.events, []); assert.ok(r.player.velocity.y > 0);
});


// A wall 6 m tall facing the runner, climbed and leapt from.
const face = (extra = {}) => ({ x: 0, z: 10, nx: 0, nz: -1, y: 0, w: 6, h: 6, ...extra });
test('a rough wall is climbed in any direction, only where it is rough, and topped out', () => {
  const r = rig({ platforms: [box(0, 10, 0), box(10, 16, 6)], walls: [face({ lanes: [[-3, 0, 0, 3], [-3, 3, 2.4, 3], [1, 3, 2.4, 6]] })] });
  r.controller.teleport({ x: -1, z: 9, top: 0, yaw: Math.PI }); // u runs to the right as you face the wall: toward -x here
  r.player.position.x = 1; r.keys.add('KeyW'); r.keys.add('KeyE'); for (let i = 0; i < 120; i++) r.step();
  assert.deepEqual(r.events, ['climb']); assert.ok(Math.abs(r.player.position.y - 2.05 - 3) < .1, 'the rough part ends at 3 m');
  r.keys.delete('KeyW'); r.keys.add('KeyD'); for (let i = 0; i < 75; i++) r.step(); assert.ok(r.player.position.x < -1, 'D moves right along it');
  r.keys.delete('KeyD'); r.keys.add('KeyW'); for (let i = 0; i < 150 && !r.player.grounded; i++) r.step(); assert.ok(Math.abs(r.player.position.y - 8.05) < .1); assert.equal(r.events.at(-1), 'grab');
});
test('a wall caught just under its top edge is still topped out by holding W', () => {
  for (const short of [0, .01, .05, .2, .45, .8]) { const r = rig({ platforms: [box(0, 10, 0), box(10, 16, 6)], walls: [face()] });
    r.controller.teleport({ x: 0, z: 9, top: 6 - short, yaw: Math.PI }); r.player.grounded = false; r.keys.add('KeyW'); r.keys.add('KeyE'); for (let i = 0; i < 90; i++) r.step(); assert.ok(r.player.grounded && Math.abs(r.player.position.y - 8.05) < .1, `${short} m short`); }
});
test('Space leaps off a wall to the one behind, and climbing down lets go at the foot', () => {
  const near = face({ h: 9 }), far = face({ z: 6.4, nz: 1, h: 9 }), r = rig({ platforms: [box(6.4, 10, 0), box(10, 14, 9), box(2, 6.4, 9)], walls: [near, far] });
  r.controller.teleport({ x: 0, z: 9, top: 0, yaw: Math.PI }); r.keys.add('KeyW'); r.keys.add('KeyE'); for (let i = 0; i < 50; i++) r.step(); r.keys.clear(); const low = r.player.position.y;
  r.press(); for (let i = 0; i < 60; i++) { if (i === 8) r.keys.add('KeyE'); r.step(); } assert.deepEqual(r.events, ['climb', 'leap', 'climb']); assert.ok(r.player.position.z < 7.1 && r.player.position.y > low + .8);
  r.keys.clear(); r.keys.add('KeyS'); for (let i = 0; i < 400 && !r.player.grounded; i++) r.step(); // S is down, whichever way you look
  assert.ok(r.player.grounded && Math.abs(r.player.position.y - 2.05) < .05);
});
test('a smooth wall carries a sideways run across a gap no jump or dash could', () => {
  const from = box(0, 10, 0), to = box(25, 32, 0), wall = { x: -1.2, z: 17, nx: 1, nz: 0, y: -1, w: 13, h: 5, run: true };
  const go = walls => { const r = rig({ platforms: [from, to], walls }); r.controller.teleport({ x: -.45, z: 2, top: 0, yaw: Math.PI }); r.keys.add('KeyW'); r.keys.add('ShiftLeft'); let left = false;
    for (let i = 0; i < 400 && r.player.position.y > -8; i++) { const z = r.player.position.z; if (r.player.grounded && z > 9.8 && z < 11) r.press(); if (r.parkour.phase === 'run' && z > 21.5 && !left) { r.press(); left = true; } r.step(); if (r.player.grounded && z > 24) return r; } return r; };
  const ran = go([wall]); assert.ok(ran.events.includes('run') && ran.player.grounded, ran.events.join()); const fell = go([]); assert.ok(!(fell.player.grounded && fell.player.position.z > 24), 'without the wall the gap is too wide');
});

/** A bot that knows the route plays the chase through the same controls. */
export function pilot({ chase, r, dashes = true, calm = true }) {
  const p = r.player, T = chase.tower, press = () => { r.press(); pilot.last = 0; }; pilot.last = (pilot.last ?? 9) + DT;
  const x = p.position.x - T.x, z = p.position.z - T.z, feet = p.position.y - 2.05 - T.floor; r.keys.clear();
  // E like a person: a tap, `slow` seconds after the hands could first catch (or the wall comes at them).
  pilot.seen = r.parkour.hint === 'grab' ? (pilot.seen ?? 0) + DT : 0; if (pilot.seen > (pilot.slow ?? .1) && Math.floor(pilot.seen * 20) % 2 && (!p.grounded || !pilot.on || ['foot', 'well'].includes(pilot.on))) r.keys.add('KeyE');
  const aim = (tx, tz) => { r.state.yaw = Math.atan2(-(tx - x), -(tz - z)); }, go = () => { r.keys.add('KeyW'); r.keys.add('ShiftLeft'); };
  if (chase.phase === 'calm') { r.state.yaw = pilot.spin = (pilot.spin ?? 0) + .03; go(); return; }
  if (chase.phase === 'stand' && chase.goal.startsWith('CLIMB') && ['wall', 'hang'].includes(r.parkour.phase)) { r.keys.add('KeyW'); return; }
  if (['wake', 'done', 'home'].includes(chase.phase) || (chase.phase === 'stand' && calm)) return;
  if (chase.phase === 'stand') { r.state.yaw = pilot.spin = (pilot.spin ?? 0) + .05; r.keys.add('KeyW'); return; }
  if (!p.grounded) r.keys.add('Space');
  const on = p.grounded ? COURSE.find(c => Math.abs(feet - c.y) < .2 && Math.hypot(x - c.x, z - c.z) < c.w * .8) : null; if (on) pilot.on = on.id; else if (p.grounded) pilot.on = null;
  const main = COURSE.filter(c => !c.side), i = main.findIndex(c => c.id === pilot.on), from = COURSE.find(c => c.id === pilot.on), next = pilot.on === 'horn' ? COURSE.find(c => c.id === 'brow') : main[i + 1] ?? main.at(-1);
  if (r.parkour.phase === 'wall') {
    const wall = r.parkour.wall, bluff = feet < 12, u = bluff ? x - 11.5 : 0; r.keys.add('ShiftLeft'); r.state.yaw = Math.atan2(wall.nx, wall.nz); // face it
    if (bluff) { const v = feet - 3.4; if (v < 2.7 || u > 1.2) r.keys.add('KeyW'); else r.keys.add('KeyD'); return; }
    const v = feet - 15.2, inner = wall.nz > 0; if (inner && v < 2.4) r.keys.add('KeyW'); else if (inner && v < 3.5) press(); else if (inner) r.keys.add('KeyW'); else if (v < 4.6) r.keys.add('KeyW'); else press(); return;
  }
  if (r.parkour.phase === 'run') { go(); aim(.4, -12); if (Math.hypot(x - .4, z + 12) < 4.6) press(); return; }
  if (next.shard && !chase.shardsUp && p.grounded) { chase.surge(); return; }
  if (pilot.on === 'foot') { aim(9.6, 2); go(); return; }
  if (pilot.on === 'well') { aim(13, 0); go(); return; }
  if (pilot.on === 'bluff') { // run at the corner, jump, and lean into the wall
    if (p.grounded && Math.hypot(x - 10.6, z + 1) > 1.2 && z > -1.6) { aim(10.6, -1); go(); return; }
    aim(p.grounded ? 8.6 : 1.4, p.grounded ? -4.6 : -12.6); go(); if (p.grounded && z < -3.1 && pilot.last > .2) press(); return;
  }
  // On the ground behind the steps: round the back of them, and up the first from in front.
  if (pilot.on || !p.grounded || feet > .5) pilot.round = 0; else if (!pilot.round && x > 2.2 && z > 8.2) pilot.round = 1;
  if (pilot.round === 1) { if (z < 16) aim(x, 30); else aim(-1, 16.5); go(); if (x < 0) pilot.round = 2; return; }
  aim(next.x, next.z); go();
  const edge = from && (from.round ? from.w / 2 - Math.hypot(x - from.x, z - from.z) : Math.min(from.w / 2 - Math.abs(x - from.x), from.d / 2 - Math.abs(z - from.z)));
  if (p.grounded && pilot.last > .15 && next !== from && (from ? edge < .25 && ((x - from.x) * (next.x - x) + (z - from.z) * (next.z - z)) > 0 : Math.hypot(x - next.x, z - next.z) < 3.6)) press();
  else if (dashes && !p.grounded && pilot.last > .15 && p.velocity.y < 0 && p.velocity.y > -3.5 && Math.hypot(next.x - x, next.z - z) - next.w / 2 > 2.5 && r.parkour.charged) press();
}
function play({ dashes = true, calm = true, limit = 110, start = 0, join = null } = {}) {
  const chase = createHoundChase({ tower: { x: 5, z: 200, floor: 0 } }), log = []; pilot.last = 9; pilot.on = null;
  const r = rig({ platforms: chase.platforms, walls: chase.walls, ground: () => 0, courseRecovery: p => chase.recovery(p.position, p.grounded) });
  if (join !== null) { chase.beginFrom(join, { x: 5 - 20, y: 0, z: 200 + 16 }); r.controller.teleport({ x: 5 - 16, z: 200 + 14, top: 0, yaw: 0 }); } else if (!start) chase.begin();
  if (join === null) r.controller.teleport(start ? chase.beginAt(start) : chase.entry); let closest = 99, farthest = 0;
  for (let i = 0; i < limit * 60 && chase.phase !== 'home'; i++) {
    pilot({ chase, r, dashes, calm }); r.step();
    const hold = chase.step(DT, { player: r.player.position, velocity: r.player.velocity, grounded: r.player.grounded, chaos: r.state.chaos }); if (hold) r.state.chaos = Math.max(r.state.chaos, hold);
    for (const e of chase.takeEvents()) { log.push(e); if (process.env.TRACE) console.log(chase.time.toFixed(1), e.kind, e.id ?? e.act ?? '', chase.checkpoint, ['x', 'y', 'z'].map(k => (r.player.position[k] - (k === 'x' ? 5 : k === 'z' ? 200 : 2.05)).toFixed(1)).join()); }
    if (chase.phase === 'run') { closest = Math.min(closest, Math.hypot(chase.hound.x - r.player.position.x, chase.hound.y + 2.05 - r.player.position.y, chase.hound.z - r.player.position.z)); farthest = Math.max(farthest, chase.hound.s - chase.along); }
  }
  return { chase, r, log, kinds: log.map(e => e.kind), moves: r.events, closest, farthest };
}
test('the whole chase can be played: calm plaza, three embers, every kind of wall, the last stand, and the ride home', () => {
  const run = play(), count = k => run.moves.filter(m => m === k).length;
  if (process.env.SHOW) console.log(run.chase.time.toFixed(1), 'falls', run.chase.falls, run.moves.join(' '), '|', run.kinds.join(' '), run.closest.toFixed(1), run.farthest.toFixed(1));
  assert.equal(run.chase.phase, 'home', `${run.chase.phase} at ${run.chase.checkpoint}: ${run.kinds.join(' ')}`); assert.deepEqual(run.log.filter(e => e.kind === 'ember').map(e => e.count), [1, 2, 3]);
  assert.ok(count('climb') >= 3 && count('leap') >= 2 && count('run') >= 1 && count('dash') >= 1, run.moves.join()); assert.ok(run.chase.falls <= 2);
  assert.ok(run.closest > 1.8, 'you never run through the hound'); assert.ok(run.farthest < CHASE.maxLead + 8);
  assert.ok(run.r.player.grounded && run.r.player.position.y - 2.05 < CHASE.ground + .05, 'the crown set you down on the plaza'); assert.ok(run.chase.hound.y < .5);
});
test('someone who reaches the last stone by any way at all still meets the hound', () => {
  const chase = createHoundChase(); chase.beginAt(5); const top = chase.platforms.find(p => p.id === 'crown'), io = { player: { x: top.x, y: 0, z: top.z }, velocity: { x: 0, y: 0, z: 0 }, grounded: true, chaos: .9 };
  for (let i = 0; i < 60 * 30 && chase.phase === 'run'; i++) { io.player.y = top.top + 2.05; chase.step(DT, io); } assert.equal(chase.phase, 'stand');
});
test('a slow hand on E still gets through the chase', () => {
  for (const slow of [0, .2, .3]) { pilot.slow = slow; const run = play(); pilot.slow = undefined; if (process.env.SHOW) console.log('slow', slow, run.chase.phase, run.chase.time.toFixed(0), 'falls', run.chase.falls, run.moves.join(' ')); assert.equal(run.chase.phase, 'home', `${slow} s: ${run.chase.checkpoint}`); }
});
test('in the game: the hound runs in to its path, and a saved run goes on with its embers, from the ground', () => {
  for (const n of [0, 1, 2]) {
    const run = play({ join: n }); assert.equal(run.chase.phase, 'home', `from ${n}: ${run.chase.phase} at ${run.chase.checkpoint}, ${run.kinds.join(' ')}`);
    assert.deepEqual(run.log.filter(e => e.kind === 'ember').map(e => e.count), [1, 2, 3].slice(n));
  }
});
test('the hound never stands on air: calm or wild, something solid is under it', () => {
  for (const resume of [1, 2]) { // on the way to the west stone, and on it
    const chase = createHoundChase(); chase.beginAt(resume + 1); let seen = new Set(), wrong = null;
    const west = COURSE.find(p => p.id === 'west'), player = { x: west.x, y: west.y + 2.05, z: west.z };
    for (let i = 0; i < 60 * 40; i++) {
      const t = i / 60, chaos = t < 8 ? .3 : t < 9.2 ? .9 : t < 16 ? .3 : t < 16.8 ? .9 : .3; // stirred twice, and let go again in mid-crossing
      const far = t > 24 ? { ...player, x: 0, y: 13.9 + 2.05, z: 9.5 } : player; // and the traveller moving on
      chase.step(1 / 60, { player: far, velocity: { x: 0, y: 0, z: 0 }, grounded: t <= 24, chaos }); chase.takeEvents();
      const h = chase.hound; if (t < 3 || h.air) continue;
      const under = chase.platforms.find(p => p.slab && Math.abs(p.top - h.y) < .15 && p.contains(h.x, h.z, .3)) ?? (Math.abs(h.y - 21) < .3 ? { id: 'horn' } : null);
      if (!under) wrong ??= `resume ${resume} t ${t.toFixed(1)}: ${[h.x, h.y, h.z].map(v => v.toFixed(1))}`; else seen.add(under.id);
      if (t < 4.5 && resume === 2) assert.equal(under?.id, 'west', 'it waits with the traveller until chaos raises the shards');
    }
    assert.equal(wrong, null, wrong); if (resume === 2) assert.ok([...seen].some(id => id.startsWith('shard')), [...seen].join());
  }
});
test('a fall from the spiral returns you to the last stone; before the first climb it is only a walk back', () => { // (and someone inside a stone as it rises is lifted onto it)
  const chase = createHoundChase(); chase.beginAt(1); assert.equal(chase.recovery({ x: 5, y: 2.05, z: 12 }, true), null);
  chase.beginAt(3); assert.equal(chase.recovery({ x: -12, y: 11, z: 6.4 }), null); const back = chase.recovery({ x: -12, y: 2.05, z: 8 }, true); assert.equal(back.top, 12); assert.equal(chase.falls, 1);
  assert.deepEqual(chase.recovery({ x: -12, y: 11, z: 2 }), { x: -12, z: 2, top: 12 }); assert.equal(chase.falls, 1);
});
test('the hound only knows someone who stands still', () => {
  const wild = play({ calm: false, limit: 25, start: 4 }); assert.equal(wild.chase.phase, 'stand', wild.kinds.join(' ')); assert.ok(wild.kinds.filter(k => k === 'shy').length >= 2);
  assert.equal(play({ limit: 40, start: 4 }).chase.phase, 'home');
});
test('shards answer chaos: gone in calm, held while you are among them, and the late ones crumble', () => {
  const chase = createHoundChase(); chase.beginAt(3); const shard = chase.platforms.find(p => p.slab?.crumbles), firm = chase.platforms.find(p => p.slab?.shard && !p.slab.crumbles);
  const io = (p, chaos, grounded = true) => ({ player: { x: p.x, y: p.top + 2.05, z: p.z }, velocity: { x: 0, y: 0, z: 0 }, grounded, chaos }), gone = p => !p.contains(p.x, p.z);
  chase.step(DT, io(firm, .1, false)); assert.ok(gone(firm)); chase.step(DT, io(firm, .9)); assert.ok(!gone(firm));
  chase.step(DT, io(firm, .1)); assert.ok(!gone(firm), 'calming on a shard never drops you');
  for (let i = 0; i < 60; i++) chase.step(DT, io(shard, .9)); assert.ok(gone(shard)); assert.equal(chase.crumbleOf(shard.id), 2);
  for (let i = 0; i < 240; i++) chase.step(DT, io(firm, .9)); assert.ok(!gone(shard), 'it grows back');
});
test('the spiral fits round the real tower: clear of its walls and beam, on ground chaos never moves, with headroom', () => {
  for (const p of COURSE) {
    const nx = Math.max(0, Math.abs(p.x) - p.w / 2), nz = Math.max(0, Math.abs(p.z) - p.d / 2), near = p.round ? Math.hypot(p.x, p.z) - p.w / 2 : Math.hypot(nx, nz);
    assert.ok(near > 4, `${p.id} is ${near.toFixed(1)} m from the axis`); // the footing reaches 3.15 m, the turret 3.4
    assert.ok(Math.hypot(p.x, p.z - 11) + Math.max(p.w, p.d) / 2 < 28, p.id); // the tower stands 11 m from the middle of the still plaza
    for (const q of COURSE) if (q !== p && q.y > p.y + .5 && Math.abs(p.x - q.x) < (p.w + q.w) / 2 && Math.abs(p.z - q.z) < (p.d + q.d) / 2) assert.ok(q.y - q.deep - p.y > 2.6 || ['bluff', 'brow', 'horn'].includes(q.id), `${q.id} hangs low over ${p.id}`);
  }
  for (let s = 0; s < PATH_LENGTH; s += .5) { const h = houndAt(s); assert.ok(Math.hypot(h.x, h.z) > 3.6); }
});

// ---- Every way it can go wrong: a simulated player is put in trouble, then plays on, and must always be able to finish.
const T0 = { x: 5, z: 200, floor: 0 };
/** io.chaos(c): the game's own chaos for this step. io.trouble(i, ctx): called each step; true while it has the controls. */
function rescue({ begin, trouble = () => false, chaos = c => Math.max(.45, c), useG = true, limit = 120 }) {
  const chase = createHoundChase({ tower: T0 }); pilot.last = 9; pilot.on = null; pilot.round = 0; if (!useG) chase.surge = () => false;
  const r = rig({ platforms: chase.platforms, walls: chase.walls, ground: () => 0, courseRecovery: p => chase.recovery(p.position, p.grounded) });
  r.controller.teleport(begin(chase)); const log = [], ctx = { chase, r, log, paused: false }; let i = 0, seen = { x: 0, z: 0 }, detour = 0, way = 0;
  for (; i < limit * 60 && chase.phase !== 'home'; i++) {
    r.keys.clear(); const busy = trouble(i, ctx); if (!busy) pilot({ chase, r });
    // Like anyone walking into the side of a stone: after a moment without progress, try another way round.
    if (!busy && chase.phase === 'run' && r.player.grounded && r.player.position.y < 2.3) { if (i % 60 === 0) { const q = r.player.position; if (Math.hypot(q.x - seen.x, q.z - seen.z) < .5) detour = 50, way += 1.9; seen = { x: q.x, z: q.z }; } if (detour-- > 0) { r.keys.clear(); r.keys.add('KeyW'); r.state.yaw = way; } }
    r.step(); if (ctx.paused) continue; // out of range: the game does not step the chase
    if (chase.cursed) r.state.chaos = chaos(r.state.chaos);
    const held = chase.step(DT, { player: r.player.position, velocity: r.player.velocity, grounded: r.player.grounded, chaos: r.state.chaos }); if (held) r.state.chaos = Math.max(r.state.chaos, held);
    log.push(...chase.takeEvents());
  }
  const p = r.player.position; return { chase, r, log, done: chase.phase === 'home', where: `${chase.phase}/${chase.stand} at ${chase.checkpoint} act ${chase.act} t ${(i / 60).toFixed(0)} pos ${(p.x - 5).toFixed(1)},${(p.y - 2.05).toFixed(1)},${(p.z - 200).toFixed(1)} on ${pilot.on} shards ${chase.shardsUp}` };
}
const at = n => chase => chase.beginAt(n), joined = (n, x = -11, z = 14) => chase => { chase.beginFrom(n, { x: -10, y: 0, z: 214 }); return { x: 5 + x, z: 200 + z, top: 0, yaw: 0 }; };
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const must = bad => assert.deepEqual(bad.slice(0, 6), [], `${bad.length} dead ends`);

test('stress: shards always come back, even for someone who never presses G, has no mana, and cannot stir chaos', () => {
  const bad = [];
  for (const n of [3]) for (const falls of [0, 1, 2, 3, 5]) for (const shard of ['shard-1', 'shard-2', 'shard-3', 'shard-4', 'well']) {
    let left = falls; const on = COURSE.find(p => p.id === shard);
    const run = rescue({ begin: at(n), useG: false, chaos: () => .45, trouble: (i, { r }) => { // slips off the same shard again and again
      if (left && r.player.grounded && Math.hypot(r.player.position.x - 5 - on.x, r.player.position.z - 200 - on.z) < 1.9 && Math.abs(r.player.position.y - 2.05 - on.y) < .3) { left--; r.player.position.set(5 - 4, 12, 200 + 17); r.player.grounded = false; } return false; } });
    if (!run.done) bad.push(`${shard} x${falls}: ${run.where}`);
  }
  must(bad);
});
test('stress: waiting half a minute on any stone, calm or wild, never strands you', () => {
  const bad = [];
  for (const id of COURSE.map(p => p.id).filter(id => id !== 'horn')) for (const level of [.45, .95]) {
    const on = COURSE.find(p => p.id === id); let wait = 0;
    const run = rescue({ begin: joined(0), chaos: c => wait ? level : Math.max(.45, c), limit: 150, trouble: (i, { r }) => { const p = r.player; if (wait < 1800 && (wait || p.grounded && Math.abs(p.position.y - 2.05 - on.y) < .2 && Math.hypot(p.position.x - 5 - on.x, p.position.z - 200 - on.z) < on.w / 2)) { wait++; return true; } return false; } });
    if (!run.done || !wait) bad.push(`${id} ${level}: waited ${wait} ${run.where}`);
  }
  must(bad);
});
test('stress: standing anywhere on the plaza when the stones come up, nobody is sealed inside one', () => {
  const bad = [];
  for (const n of [0, 1, 2]) for (let x = -15; x <= 20; x += 2.5) for (let z = -18; z <= 17; z += 2.5) {
    if (Math.hypot(x, z) < 4) continue; // the tower itself
    const run = rescue({ begin: joined(n, x, z), limit: 5, trouble: (i, ctx) => { ctx.r.keys.add('KeyW'); ctx.r.state.yaw = i < 200 ? 0 : 1.57; return i < 120 || (ctx.r.keys.clear(), true); } });
    const p = run.r.player.position, feet = p.y - 2.05;
    // wherever that left you, one of eight directions must still be open
    const free = [0, 1, 2, 3, 4, 5, 6, 7].some(k => { const c = run.r, was = { ...p }; c.keys.clear(); c.state.yaw = k * Math.PI / 4; c.keys.add('KeyW'); for (let i = 0; i < 20; i++) c.step(); const moved = Math.hypot(c.player.position.x - was.x, c.player.position.z - was.z); return moved > .8; });
    if (!free) bad.push(`n${n} ${x},${z}: feet ${feet.toFixed(1)} ${run.where}`);
  }
  must(bad);
});
test('stress: knocked off at any moment, to any place, the chase can still be finished', () => {
  const bad = []; let stones = new Set();
  for (let seed = (Number(process.env.FROM) || 0) + 1; seed <= (Number(process.env.FROM) || 0) + (Number(process.env.RUNS) || 240); seed++) {
    const rnd = dice(seed * 7919), n = seed % 5, hits = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => 60 + Math.floor(rnd() * 1500));
    const run = rescue({ begin: n < 3 ? joined(n) : at(n), trouble: (i, { r, chase }) => {
      if (hits.includes(i) && ['run', 'stand'].includes(chase.phase)) { stones.add(chase.checkpoint); r.parkour.reset(); const a = rnd() * 6.283, d = 5 + rnd() * 14; r.player.position.set(5 + Math.cos(a) * d, 2.05 + rnd() * 26, 200 + Math.sin(a) * d); r.player.velocity.set(0, 0, 0); r.player.grounded = false; } return false; } });
    if (!run.done) bad.push(`seed ${seed}: ${run.where}`);
  }
  assert.ok(stones.size >= 6, [...stones].join()); must(bad);
});
test('stress: wild button mashing for ten seconds, then play on', () => {
  const bad = [];
  for (let seed = (Number(process.env.FROM) || 0) + 1; seed <= (Number(process.env.FROM) || 0) + (Number(process.env.RUNS) || 240); seed++) {
    const rnd = dice(seed * 104729), from = Math.floor(rnd() * 900); let held = [];
    const run = rescue({ begin: seed % 5 < 3 ? joined(seed % 5) : at(seed % 5), trouble: (i, { r, chase }) => {
      if (i < from || i > from + 600 || chase.phase === 'done') return false;
      if (i % 9 === 0) { held = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'Space', 'KeyE'].filter(() => rnd() < .45); r.state.yaw += (rnd() - .5) * 2; if (rnd() < .4) r.press(); if (rnd() < .1) chase.surge(); } held.forEach(k => r.keys.add(k)); return true; } });
    if (!run.done) bad.push(`seed ${seed}: ${run.where}`);
  }
  must(bad);
});
test('stress: jumping off the last ride, or leaving and coming back in any act, still ends at home', () => {
  const bad = [];
  for (const jumpAt of [1, 120, 300, 420, 560, 800]) { let t = 0; const run = rescue({ begin: at(4), trouble: (i, { r, chase }) => { if (chase.phase !== 'done') return false; if (++t === jumpAt) { r.player.position.x += 12; r.player.grounded = false; } return true; } });
    if (!run.done || run.r.player.position.y > 2.05 + 3) bad.push(`jump ${jumpAt}: ${run.where}`); }
  for (const n of [0, 1, 2, 3, 4]) for (const when of [200, 500, 800]) { const run = rescue({ begin: n < 3 ? joined(n) : at(n), trouble: (i, ctx) => { // out beyond 36 m for five seconds, then back on foot
    if (i === when) { ctx.r.parkour.reset(); ctx.r.player.position.set(5 + 50, 2.05, 200); ctx.paused = true; } if (i === when + 300) { ctx.r.player.position.set(5 + 30, 2.05, 200); ctx.paused = false; } return i >= when && i < when + 300; } });
    if (!run.done) bad.push(`away n${n} ${when}: ${run.where}`); }
  must(bad);
});
test('the ride home carries you: feet on the stone the whole way down, still, walking or jumping', () => {
  for (const hz of [60, 30, 144]) for (const how of ['still', 'walk', 'jump']) {
    const run = rescueRide(hz, how); assert.equal(run.air, 0, `${how} at ${hz}: ${run.air} steps in the air, ${run.lands} landings`); assert.ok(run.home);
  }
});
function rescueRide(hz, how) {
  const chase = createHoundChase({ tower: T0 }), r = rig({ platforms: chase.platforms, walls: chase.walls, ground: () => 0, courseRecovery: p => chase.recovery(p.position, p.grounded) });
  r.controller.teleport(chase.beginAt(4)); const dt = 1 / hz, top = chase.platforms.find(p => p.id === 'crown'); let air = 0, lands = 0, was = true, hop = 0;
  for (let i = 0; i < hz * 45 && chase.phase !== 'home'; i++) {
    if (chase.sinking) { const p = r.player.position; if (how === 'walk') { r.state.yaw = i / hz * 1.3; r.keys.add('KeyW'); } if (how === 'jump' && r.player.grounded && i % hz === 0) { r.player.jumpBuffer = .15; hop = 1; } if (r.player.grounded && hop && i % hz > 5) hop = 0; }
    r.stepBy(dt); chase.step(dt, { player: r.player.position, velocity: r.player.velocity, grounded: r.player.grounded, chaos: .45 }); chase.takeEvents();
    if (chase.sinking && !hop) { if (!r.player.grounded || Math.abs(r.player.position.y - 2.05 - top.top) > .02) air++; if (!was && r.player.grounded) lands++; } was = r.player.grounded;
  }
  return { air, lands, home: chase.phase === 'home' };
}
