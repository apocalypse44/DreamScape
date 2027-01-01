// The Ember Hound chase: chaos wakes the curse, and the hound's fire tears a path of stones out of the ground round the
// Grimoire Tower. The traveller follows it up the spiral. Pure logic, no Three.js; views/houndChaseArena.js draws it.
//   Calm     the plaza, the dog at your side. Stirring chaos wakes the hound: nobody is taken anywhere, the land itself changes.
//   Act 1    stepping stones, then a rough face to climb (up, across, up).       Act 2   a wall to run along, and the Gale dash.
//   Act 3    shards that only chaos holds up, then two facing walls to leap between.
//   The last stand, above the spire: let go of every key while it charges.
//   Home     the last stone carries both of you back down to the plaza, where the Shrine Keeper is.
// Everything is in metres from the tower's axis: x and z as in the world, y up from the plaza.
import { MOVEMENT } from './movementConfig.js';

const stone = (id, x, z, y, w, d, extra = {}) => ({ id, x, z, y, w, d, deep: 1.6, ...extra });
const shard = (id, x, z, y, crumbles = false) => stone(id, x, z, y, 3.8, 3.8, { shard: true, round: true, crumbles });
// Lab and boss-fight pace: sprint 7.8 m/s, jump 2.2 m high and ~6.5 m far; a Gale dash adds ~4 m.
export const COURSE = [
  stone('step-1', 4.3, 10.7, 1.2, 3.4, 3.4), stone('step-2', 8, 12.2, 2.3, 3.2, 3.2), stone('foot', 10.8, 5.6, 3.4, 5.4, 4.2),
  stone('bluff', 11.5, 0, 9.6, 7, 7, { deep: 6.9, act: 1 }),
  stone('landing', .4, -12, 9.8, 4.6, 4.6), stone('far', -12.5, -7.5, 10.2, 4.4, 4.4), stone('west', -12, 2.5, 12, 6.5, 6.5, { deep: 2.4, act: 2 }),
  shard('shard-1', -11, 10, 12.7), shard('shard-2', -5.5, 13.5, 13.3), shard('shard-3', -.5, 9.5, 13.9, true), shard('shard-4', 4.6, 13.2, 14.5, true),
  stone('well', 13, 11.5, 15.2, 4.4, 3.6), stone('horn', 13, 14.2, 21, 4.4, 1.8, { deep: 6.6, side: true }),
  stone('brow', 13, 8.2, 22.2, 5, 3, { deep: 7.8, crown: true }), stone('crown', 13, -1.5, 22.2, 17, 17, { round: true, deep: 2.2, act: 3, crown: true }),
];
const stoneOf = id => COURSE.find(p => p.id === id);
/** Faces to climb (lanes) and to run along (run). on: the stone whose rising brings it. See models/parkour.js for u and v. */
export const WALLS = [
  { id: 'bluff-face', on: 'bluff', x: 11.5, z: 3.5, nx: 0, nz: 1, y: 3.4, w: 6.4, h: 6.2, lanes: [[-3, -.3, 0, 3.4], [-3, 3, 2.5, 3.4], [.7, 3, 2.5, 6.2]] },
  { id: 'sweep', on: 'landing', x: 5.9, z: -8.75, nx: -.682, nz: .731, y: 8.7, w: 9.4, h: 4.6, run: true },
  { id: 'brow-face', on: 'well', x: 13, z: 9.7, nx: 0, nz: 1, y: 15.2, w: 5, h: 7, lanes: [[-2.4, 2.4, 0, 2.6], [-2.4, 2.4, 4.2, 7]] },
  { id: 'horn-face', on: 'well', x: 13, z: 13.3, nx: 0, nz: -1, y: 15.2, w: 4.4, h: 5.8, lanes: [[-2.1, 2.1, 2.1, 5.4]] },
];
export const CHASE = {
  wakeAt: 0.5, wake: 2.2,             // chaos that wakes the curse; seconds the change takes
  lead: 9, maxLead: 16, speed: 12.5,  // the hound keeps this far ahead along its path, and never outruns sight
  dropAt: 7.5,                        // how close you come before it bolts again and leaves an ember
  tear: 13, rise: 0.75,               // stones tear loose this far ahead of it, and take this long to rise
  linger: 4, help: 5, helpHold: 9,      // seconds the shards stay after chaos fades; if you wait this long without them (or fall), the hound's fire raises them itself
  shardsAt: 0.55, surge: 0.92, surgeHold: 6, // chaos that raises the shards; G's surge
  crumble: 0.8, fall: 1.2, regrow: 3.5,
  warn: 1.7, charge: 10, still: 0.35, settle: 1.8, near: 2.7, // the last stand: seconds of warning, m/s, speed that counts as still, seconds nose to nose, how close it stops (its body is ~2 m long)
  rest: 4.6, descent: 9, ground: 0.3, // after the cure: a moment together, then the crown sinks to the plaza
  fallBelow: 4.6, gold: 60, silver: 90, field: 44,
};
export const START = { x: -5.5, z: 11.4 }; // on the plaza, clear of the banners
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = k => k * k * (3 - 2 * k);

// The hound's run: points on the ground and the stones, with an arc wherever it leaves them.
const PATH = (() => {
  const main = COURSE.filter(p => !p.side), points = [{ x: -2, z: 12, y: 0 }, { x: 1.4, z: 11.5, y: 0 }];
  main.forEach((p, i) => {
    const before = i ? main[i - 1] : { x: 0, z: 11.5 }, after = main[i + 1], reach = p.round ? p.w * .28 : Math.min(p.w, p.d) * .3;
    const toward = q => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, reach / d); return { x: p.x + dx * k, z: p.z + dz * k, y: p.y, on: p.id }; };
    if (p.id === 'well') points.push({ x: p.x, z: p.z, y: p.y, on: p.id }, { x: 13, z: 14.1, y: 21, on: 'horn' });
    else if (p.shard) points.push({ x: p.x, z: p.z, y: p.y, on: p.id });
    else { points.push(toward(before)); if (after) points.push(p.id === 'bluff' ? { x: 9.9, z: -2.2, y: p.y, on: p.id } : toward(after)); else points.push({ x: p.x, z: p.z - 3.5, y: p.y, on: p.id }); }
  });
  let s = 0; points[0].s = 0;
  for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i]; s += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); b.s = s; b.hop = a.on !== b.on && !(a.on === 'brow' && b.on === 'crown'); }
  return points;
})();
export const PATH_LENGTH = PATH[PATH.length - 1].s;
const lastAt = id => Math.max(...PATH.filter(p => p.on === id).map(p => p.s));
const firstAt = id => PATH.find(p => p.on === id)?.s ?? 0;
/** { x, y, z, air } of the hound s metres along its path. */
export function houndAt(s) {
  s = clamp(s, 0, PATH_LENGTH); let i = 1; while (i < PATH.length - 1 && PATH[i].s < s) i++;
  const a = PATH[i - 1], b = PATH[i], k = (s - a.s) / (b.s - a.s || 1), lift = b.hop ? Math.sin(k * Math.PI) * Math.min(1.8, .5 + (b.s - a.s) * .1) : 0;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k + lift, z: a.z + (b.z - a.z) * k, air: b.hop && k > .03 && k < .97 };
}

/** tower: { x, z, floor }: the tower's axis and the height of the plaza round it. groundAt(x, z): the land. */
export function createHoundChase({ tower = { x: 0, z: 0, floor: 0 }, groundAt = () => tower.floor } = {}) {
  let below = false, phase, time, act, embers, falls, checkpoint, hound, ember, crumbles, shardsUp, engaged, surge, stand, woke, shies, along, risen, home, sunk, shardHold, waited;
  const events = [], T = tower, off = { x: 0, y: 0, z: 0 }; // off: how far the hound still is from its path, when it joins from elsewhere
  const platforms = COURSE.map(p => {
    const c = Math.hypot, platform = { id: p.id, slab: p, x: T.x + p.x, z: T.z + p.z, width: p.w, depth: p.d, top: T.floor + p.y, bottom: T.floor + p.y - p.deep, solid: !p.shard, grab: true };
    const there = p.shard ? () => held(p.id) && !(crumbles.get(p.id) >= CHASE.crumble) : () => risen.get(p.id) >= 1 && (p.crown || !sunk);
    platform.contains = (x, z, pad = 0) => there() && (p.round ? c(x - platform.x, z - platform.z) < p.w / 2 + pad * .6 : Math.abs(x - platform.x) < p.w / 2 + pad && Math.abs(z - platform.z) < p.d / 2 + pad);
    return platform;
  });
  // The run-along wall is a body too, thin and never a floor.
  for (const w of WALLS.filter(w => w.run)) {
    const wall = { id: w.id, wall: w, x: T.x + w.x - w.nx * .3, z: T.z + w.z - w.nz * .3, width: w.w, depth: .6, top: T.floor + w.y + w.h, bottom: T.floor + w.y, solid: true };
    wall.contains = (x, z, pad = 0) => { const dx = x - wall.x, dz = z - wall.z; return risen.get(w.on) >= 1 && !sunk && Math.abs(dx * w.nz - dz * w.nx) < w.w / 2 + pad * .2 && Math.abs(dx * w.nx + dz * w.nz) < .3 + pad * .9; };
    platforms.push(wall);
  }
  const walls = WALLS.map(w => ({ ...w, x: T.x + w.x, z: T.z + w.z, y: T.floor + w.y, off: () => !(risen.get(w.on) >= 1) || Boolean(sunk) }));
  // A shard is up while chaos holds them all, or while the hound's own fire holds the one it stands on or is leaping to or from.
  const held = id => {
    if (shardsUp) return true;
    if (!hound || phase !== 'run' || Math.hypot(off.x, off.y, off.z) > .5) return false;
    const i = PATH.findIndex(p => p.s >= hound.s - .01), a = PATH[i - 1], b = PATH[i];
    return Math.abs(hound.s - b.s) < .1 ? b.on === id : Boolean(a && (a.on === id || b.on === id) && hound.s - a.s > .1);
  };
  const bodyOf = id => platforms.find(p => p.id === id);
  function place(s) { const p = houndAt(s); Object.assign(hound, { s, x: T.x + p.x + off.x, y: T.floor + p.y + off.y, z: T.z + p.z + off.z, air: p.air }); }
  const turnTo = (yaw, k) => { hound.yaw += Math.atan2(Math.sin(yaw - hound.yaw), Math.cos(yaw - hound.yaw)) * k; };
  const faceTo = (p, dt) => turnTo(Math.atan2(p.x - hound.x, p.z - hound.z), 1 - Math.exp(-9 * dt));
  function reset() {
    phase = 'idle'; time = 0; below = false; act = 0; embers = 0; falls = 0; checkpoint = null; ember = null; crumbles = new Map(); risen = new Map(); shardsUp = engaged = false; surge = 0; stand = null; woke = 0; shies = 0; along = 0; home = 0; sunk = 0; shardHold = waited = 0; off.x = off.y = off.z = 0; events.length = 0;
    hound = { s: 0, yaw: -Math.PI / 2, speed: 0, mood: 'pup', fire: 0, calmed: 0 }; place(0); // the dog looks at you
    for (const p of platforms) if (p.slab) { p.top = T.floor + p.slab.y; p.bottom = p.top - p.slab.deep; }
  }
  /** Where a fallen traveller returns: the near side of the last stone, looking along the hound's path. */
  function spawn(id) {
    if (!id) return { x: T.x + START.x, z: T.z + START.z, top: T.floor, yaw: -Math.PI / 2 };
    const s = firstAt(id), p = houndAt(s), q = houndAt(s + 5), face = { bluff: [-.45, -.9], foot: [0, -1], well: [0, -1] }[id] ?? [q.x - p.x, q.z - p.z];
    return { x: T.x + p.x, z: T.z + p.z, top: T.floor + stoneOf(id).y, yaw: Math.atan2(-face[0], -face[1]) };
  }
  /** Progress along the path: the nearest point to the feet, near where they last were (the spiral passes over itself). */
  function progress(p) {
    let best = along, d2 = Infinity; const x = p.x - T.x, y = p.y - MOVEMENT.eyeHeight - T.floor, z = p.z - T.z;
    for (let s = Math.max(0, along - 14); s <= Math.min(PATH_LENGTH, along + 16); s += .5) { const q = houndAt(s), d = (q.x - x) ** 2 + ((q.y - y) * .8) ** 2 + (q.z - z) ** 2; if (d < d2) { d2 = d; best = s; } }
    return along = best;
  }

  // The hound turns at bay: it warns, charges, and only someone who stands still is known again.
  function lastStand(dt, io, distance) {
    const still = Math.hypot(io.velocity.x, io.velocity.z) < CHASE.still && io.grounded;
    const shy = () => { stand.step = 'shy'; stand.t = 0; stand.to = null; hound.calmed = 0; hound.fire = 1; shies++; events.push({ kind: 'shy', times: shies }); };
    stand.t += dt;
    if (stand.step === 'warn') {
      hound.mood = 'growl'; hound.speed = 0; faceTo(io.player, dt);
      if (stand.t > CHASE.warn) { stand.step = 'charge'; stand.t = 0; events.push({ kind: 'charge' }); }
    } else if (stand.step === 'charge') {
      hound.mood = 'run'; hound.speed = CHASE.charge; faceTo(io.player, dt);
      if (!still && stand.t > .35) { shy(); return; }
      const go = Math.min(CHASE.charge * dt, Math.max(0, distance - CHASE.near)); hound.x += Math.sin(hound.yaw) * go; hound.z += Math.cos(hound.yaw) * go;
      if (distance < CHASE.near + .15) { stand.step = 'known'; stand.t = 0; events.push({ kind: 'known' }); }
    } else if (stand.step === 'shy') { // it swerves away to the rim farthest from you
      const c = bodyOf('crown');
      stand.to ||= [0, 1, 2, 3, 4, 5].map(i => ({ x: c.x + Math.sin(i * Math.PI / 3) * 5.8, z: c.z + Math.cos(i * Math.PI / 3) * 5.8 })).sort((a, b) => Math.hypot(b.x - io.player.x, b.z - io.player.z) - Math.hypot(a.x - io.player.x, a.z - io.player.z))[0];
      const d = Math.hypot(stand.to.x - hound.x, stand.to.z - hound.z), go = Math.min(CHASE.charge * dt, d); hound.mood = 'run'; hound.speed = CHASE.charge;
      faceTo(stand.to, dt); if (d > .01) { hound.x += (stand.to.x - hound.x) / d * go; hound.z += (stand.to.z - hound.z) / d * go; }
      if (d < .3) { stand.step = 'warn'; stand.t = .6; }
    } else { // nose to nose: the fire goes out while you hold still
      hound.mood = 'still'; hound.speed = 0; faceTo(io.player, dt); if (!still) { shy(); return; }
      hound.calmed = Math.min(1, stand.t / CHASE.settle); hound.fire = 1 - hound.calmed;
      if (hound.calmed >= 1) { embers = 3; phase = 'done'; hound.mood = 'cured'; events.push({ kind: 'ember', count: 3 }, { kind: 'cured', time, falls, rank: model.rank }); }
    }
  }
  // Cured: the curse lets go of its stones, and the crown brings both of them home.
  /** A sinking stone takes whoever stands on it along: otherwise it drops from under their feet, and they fall and land again every moment. */
  function carry(io, was, by) { if (io.grounded && Math.abs(io.player.y - MOVEMENT.eyeHeight - was) < .05 && platforms.some(p => p.slab?.crown && p.contains(io.player.x, io.player.z, .55))) io.player.y += by; }
  function comeHome(dt, io) {
    hound.mood = 'cured'; faceTo(io.player, dt); home += dt;
    if (home > CHASE.rest && !sunk) events.push({ kind: 'sink' });
    if (home <= CHASE.rest) return;
    sunk = Math.min(1, (home - CHASE.rest) / CHASE.descent); if (sunk <= 0) sunk = 1e-6;
    const was = bodyOf('crown').top, top = T.floor + stoneOf('crown').y + (CHASE.ground - stoneOf('crown').y) * ease(sunk);
    for (const p of platforms) if (p.slab?.crown) { p.top = top; p.bottom = top - p.slab.deep; }
    hound.y += top - was; carry(io, was, top - was);
    if (sunk >= 1 && phase === 'done') { phase = 'home'; events.push({ kind: 'home' }); }
  }

  const model = {
    platforms, walls, tower,
    /** idle, calm (the dog at your side), wake, run, stand, done (cured, riding down), home. */
    get phase() { return phase; }, get active() { return phase !== 'idle'; }, get cursed() { return ['wake', 'run', 'stand'].includes(phase); },
    get act() { return act; }, get embers() { return embers; }, get time() { return time; }, get falls() { return falls; }, get hound() { return hound; }, get ember() { return ember; }, get along() { return along; },
    get shardsUp() { return shardsUp; }, /** Is this shard up? */ shardHeld: held, get stand() { return stand?.step ?? null; }, get checkpoint() { return checkpoint; }, get wake() { return phase === 'wake' ? woke / CHASE.wake : phase === 'calm' ? 0 : 1; },
    get rank() { return time <= CHASE.gold && falls === 0 ? 'GOLD' : time <= CHASE.silver ? 'SILVER' : 'BRONZE'; },
    get sinking() { return sunk > 0; }, get settled() { return bodyOf('crown').top <= T.floor - .02; }, // the crown on its way down; flush with the ground again
    /** 0 in the ground, 1 in place, and back to 0 as the curse lets go. */
    risenOf(id) { const up = risen.get(id) ?? 0; return sunk && !stoneOf(id)?.crown ? Math.max(0, 1 - sunk * 5) : Math.min(1, up); },
    /** 0 whole, up to 1 about to go, 2 fallen. */
    crumbleOf(id) { const t = crumbles.get(id) ?? 0; return t < CHASE.crumble ? t / CHASE.crumble : 2; },
    get entry() { return spawn(null); },
    /** What to do now, for the HUD. */
    get goal() {
      if (phase === 'calm') return 'HOLD SHIFT AND RUN, OR PRESS G: STIR CHAOS';
      if (phase === 'wake') return 'THE CURSE IS WAKING';
      if (phase === 'done') return sunk ? 'THE STONES ARE GOING HOME' : 'THE FIRE IS OUT';
      if (phase === 'home') return 'THE SHRINE KEEPER IS WAITING AT THE DOOR';
      if (phase === 'stand' && below) return 'CLIMB BACK UP TO IT · E GRABS, W CLIMBS';
      if (phase === 'stand') return stand.step === 'known' ? 'STAY STILL' : 'LET GO OF THE KEYS · STAND STILL AND LET IT COME';
      if (!checkpoint) return 'FOLLOW YOUR COMPANION UP THE STONES';
      if (act === 0 || checkpoint === 'foot') return checkpoint === 'foot' ? 'PRESS E TO GRAB THE ROUGH WALL · W, A, S AND D CLIMB IT' : 'FOLLOW YOUR COMPANION UP THE STONES';
      if (act === 1) return checkpoint === 'bluff' ? 'JUMP ALONG THE SMOOTH WALL TO RUN ON IT · SPACE LEAPS OFF' : 'JUMP, THEN PRESS SPACE AGAIN IN THE AIR: GALE DASH';
      if (checkpoint === 'brow' || checkpoint === 'crown') return 'IT HAS NOWHERE LEFT TO RUN';
      if (checkpoint === 'well') return 'E GRABS THE WALL · SPACE LEAPS ACROSS · E CATCHES THE WALL BEHIND YOU';
      return shardsUp ? 'THE SHARDS HOLD WHILE YOU STAY WILD · KEEP MOVING' : 'SPRINT OR PRESS G: CHAOS RAISES THE SHARDS';
    },
    begin() { reset(); phase = 'calm'; },
    /** Developer and replay: 1 the hound already awake, 2 and 3 an act, 4 the last stand, 5 the walls before it. Returns where to stand. */
    beginAt(n) {
      reset(); phase = 'run'; hound.fire = 1; hound.mood = 'wait';
      if (n <= 1) return spawn(null);
      const id = { 2: 'bluff', 3: 'west', 4: 'crown', 5: 'well' }[n]; act = n === 2 ? 1 : 2; embers = act; checkpoint = id; along = firstAt(id);
      for (const p of COURSE) if (firstAt(p.id) <= along + 2 || p.side || (n > 3 && p.crown)) if (!p.shard && !(p.side && n < 4)) risen.set(p.id, 1);
      place(Math.min(n === 3 ? lastAt(id) : PATH_LENGTH, along + 7)); return spawn(id);
    },
    /** In the game itself: the curse has just woken (or a saved run goes on with n embers), and the hound joins its path from where it stands. */
    beginFrom(n, from) {
      reset(); phase = 'run'; hound.fire = 1; hound.mood = 'wait'; act = embers = Math.min(2, n);
      const id = [null, 'bluff', 'west'][act], reached = id ? firstAt(id) : -1;
      for (const p of COURSE) if (!p.shard && !p.side && firstAt(p.id) <= reached + 2) risen.set(p.id, 1);
      place(id ? Math.min(reached + 7, act === 2 ? lastAt(id) : Infinity) : 0); off.x = from.x - hound.x; off.y = from.y - hound.y; off.z = from.z - hound.z; place(hound.s);
    },
    exit: reset,
    /** G: a surge of chaos. True if it took. */
    surge() { if (!['calm', 'run'].includes(phase) || surge > 0) return false; surge = CHASE.surgeHold; return true; },
    /** Where a fallen traveller returns, or null while they are still in play. Below the first climb, a fall is only a walk back. */
    recovery(position, grounded = false) {
      if (phase === 'idle') return null;
      const feet = position.y - MOVEMENT.eyeHeight - T.floor;
      // Standing where a stone came up: it carries you up on its back, never seals you in.
      if (['run', 'stand'].includes(phase)) for (const p of platforms) if (p.slab && !p.slab.shard && p.contains(position.x, position.z, -.05) && feet + T.floor < p.top - MOVEMENT.stepHeight && position.y > p.bottom + .05) return { x: position.x, z: position.z, top: p.top };
      const landed = grounded && position.y - MOVEMENT.eyeHeight - groundAt(position.x, position.z) < .4;
      if (feet < -3 && !landed && position.y - MOVEMENT.eyeHeight < groundAt(position.x, position.z) - 3) return spawn(['done', 'home'].includes(phase) ? null : checkpoint); // under the world, not in a dip of the meadow
      if (!checkpoint || checkpoint === 'foot' || phase === 'done' || phase === 'home' || (feet > stoneOf(checkpoint).y - CHASE.fallBelow && !landed)) return null;
      falls++; crumbles.clear(); if (act === 2) shardHold = CHASE.helpHold; along = firstAt(checkpoint); events.push({ kind: 'fall' }); return spawn(checkpoint);
    },
    /** io: { player {x,y,z eye}, velocity, grounded, chaos }. Returns the chaos to hold, or null. */
    step(dt, io) {
      if (phase === 'idle') return null;
      surge = Math.max(0, surge - dt); const held = surge > 0 ? CHASE.surge : null;
      if (phase === 'calm') { faceTo(io.player, dt); if (io.chaos > CHASE.wakeAt) { phase = 'wake'; events.push({ kind: 'wake' }); } return held; }
      if (phase === 'wake') { woke += dt; hound.mood = 'growl'; hound.fire = Math.min(1, woke / CHASE.wake * 1.4); faceTo(io.player, dt); if (woke >= CHASE.wake) { phase = 'run'; events.push({ kind: 'bolt' }); } return held; }
      if (phase === 'done' || phase === 'home') { if (phase === 'done') comeHome(dt, io); else {
        hound.mood = 'cured'; faceTo(io.player, dt); // home: the last stone settles back into the ground
        const drop = Math.min(.25 * dt, Math.max(0, bodyOf('crown').top - (T.floor - .03))); carry(io, bodyOf('crown').top, -drop); for (const p of platforms) if (p.slab?.crown) { p.top -= drop; p.bottom -= drop; } hound.y = Math.max(groundAt(hound.x, hound.z), hound.y - drop);
      } return null; }
      time += dt;
      const feet = io.player.y - MOVEMENT.eyeHeight, distance = Math.hypot(io.player.x - hound.x, io.player.y - MOVEMENT.eyeHeight - hound.y, io.player.z - hound.z);
      const under = io.grounded ? platforms.find(p => p.slab && Math.abs(feet - p.top) < .3 && p.contains(io.player.x, io.player.z, .55)) : null;
      if (under && !under.slab.shard && !under.slab.side) along = Math.max(along, firstAt(under.id)); // however they got up here, the hound knows it
      const s = progress(io.player); { const over = feet - T.floor - stoneOf('crown').y; below = phase === 'stand' && (over < -1 || (!io.grounded && over < .05)); } // hanging at the edge is not up there yet
      if (under && !under.slab.shard && !under.slab.side && !['step-1', 'step-2'].includes(under.id) && firstAt(under.id) > (checkpoint ? firstAt(checkpoint) : -1)) checkpoint = under.id;
      // The hound's fire tears each stone loose just before it gets there.
      for (const p of COURSE) if (!p.shard) {
        const need = p.side || p.id === 'brow' || p.id === 'crown' ? firstAt('well') : firstAt(p.id);
        if (!risen.has(p.id)) { if (hound.s > need - CHASE.tear) { risen.set(p.id, 0); events.push({ kind: 'tear', id: p.id }); } }
        else if (risen.get(p.id) < 1) risen.set(p.id, Math.min(1, risen.get(p.id) + dt / CHASE.rise));
      }
      // Shards: chaos raises them; once you are among them they stay until you are back on stone.
      if (under?.slab.shard || (!io.grounded && shardsUp && act === 2)) engaged = true; else if (io.grounded) engaged = false;
      // Nobody is ever left without a way on: whatever the chaos, the mana or the keys, they come back.
      shardHold = Math.max(0, shardHold - dt); if (io.chaos > CHASE.shardsAt || engaged) shardHold = Math.max(shardHold, CHASE.linger);
      waited = act === 2 && !shardHold && under?.id === 'west' ? waited + dt : 0; if (waited > CHASE.help) { waited = 0; shardHold = CHASE.helpHold; }
      const up = act === 2 && shardHold > 0;
      if (up !== shardsUp) { shardsUp = up; events.push({ kind: up ? 'shards' : 'shardsGone' }); }
      for (const p of platforms) if (p.slab?.crumbles) {
        const t = crumbles.get(p.id);
        if (t === undefined) { if (under === p) { crumbles.set(p.id, 0); events.push({ kind: 'crack', id: p.id }); } }
        else if (t + dt > CHASE.crumble + CHASE.regrow) crumbles.delete(p.id); else crumbles.set(p.id, t + dt);
      }
      if (phase === 'stand') { lastStand(dt, io, distance); return null; }
      // A dropped ember flies to the traveller by itself: it cannot be missed.
      if (ember) {
        ember.t += dt;
        const k = clamp((ember.t - .7) / .8, 0, 1), to = io.player; ember.x = ember.from.x + (to.x - ember.from.x) * k * k; ember.y = ember.from.y + (to.y - .5 - ember.from.y) * k * k + Math.sin(k * Math.PI) * .8; ember.z = ember.from.z + (to.z - ember.from.z) * k * k;
        if (k >= 1) { embers++; events.push({ kind: 'ember', count: embers }); ember = null; }
      }
      const gate = COURSE.find(p => p.act === act + 1), parked = act === 2 && !shardsUp && !hound.air ? [lastAt('west'), ...COURSE.filter(p => p.shard).map(p => lastAt(p.id))].find(at => at >= hound.s - .1) : undefined, // while the shards are down it waits where it stands
        waitAt = act === 2 ? parked ?? PATH_LENGTH : lastAt(gate.id);
      const ahead = hound.s - s, want = Math.min(waitAt, s + CHASE.lead), was = hound.s;
      // It never stops in mid-leap, nor leaps to a stone that is not there yet.
      const solid = COURSE.every(p => p.shard || !risen.has(p.id) || risen.get(p.id) >= 1 || firstAt(p.id) - hound.s > 6);
      const away = Math.hypot(off.x, off.y, off.z); // joining its path
      if (away > 0) { const k = Math.max(0, 1 - 14 * dt / away); off.x *= k; off.y *= k; off.z *= k; if (away < .3) off.x = off.y = off.z = 0; }
      const pace = away > .5 || !solid || (ahead > CHASE.maxLead && !hound.air) ? 0 : hound.air || ahead < 4.5 ? CHASE.speed : clamp((want - hound.s) * 3, 0, CHASE.speed);
      place(Math.min(waitAt, hound.s + pace * dt)); hound.speed = away > .5 ? 14 : (hound.s - was) / Math.max(dt, 1e-6);
      if (away > .5) { turnTo(Math.atan2(-off.x, -off.z), 1 - Math.exp(-10 * dt)); hound.mood = 'run'; }
      else if (hound.speed > .6) { const on = houndAt(hound.s + .5), dx = T.x + on.x - hound.x, dz = T.z + on.z - hound.z; if (Math.hypot(dx, dz) > .05) turnTo(Math.atan2(dx, dz), 1 - Math.exp(-10 * dt)); hound.mood = 'run'; }
      else { hound.mood = 'wait'; faceTo(io.player, dt); }
      if (hound.s >= waitAt - .8) { // an ember falls when you come near, or are somehow already past it
        if (act === 2) { if (waitAt === PATH_LENGTH && under?.slab.crown) { phase = 'stand'; stand = { step: 'warn', t: 0, to: null }; events.push({ kind: 'stand' }); } }
        else if ((distance < CHASE.dropAt && feet > T.floor + gate.y - 2.3 || (checkpoint && firstAt(checkpoint) > waitAt)) && !ember) { const from = { x: hound.x, y: hound.y + 1.2, z: hound.z }; ember = { ...from, from, t: 0 }; act++; events.push({ kind: 'drop', act }); }
      }
      return held;
    },
    /** Events since the last call: wake, bolt, tear, drop, ember, crack, shards, shardsGone, fall, stand, charge, shy, known, cured, sink, home. */
    takeEvents() { return events.splice(0); },
  };
  reset();
  return model;
}
