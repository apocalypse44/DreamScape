// The Triad rematch (FINALE_DESIGN.md §2-4): Morcant returns through his gate, Sile joins through it, and Veyr takes
// their power. Pure simulation; views/finaleArena.js draws it. Refraction (models/refraction.js) is how it is won:
//  - Morcant's bone supports only break to his own spears thrown back by a Chaos Tide Ward, or to a split Flame Lance.
//  - His bone rush stops at a Stone Wall; a Chaos wall's spikes impale him.
//  - Sile's siphon: Calm stillness lets the Prism Sigil show the inversion circle; a Chaos Gale (which pulls) draws the
//    three conduit shards into it while you stand there. Inverted, she falls into the circle: cut her siphon.
//  - Morcant's supply: a Stone Wall across his stolen current frees the water spirit, which bares his seal: strike it.
// Phases: mIntro (cin) -> morcant -> mKneel (cin) -> duo -> claim (cin) -> done.
import { createSpellBook } from './refraction.js';
import { createLineHold, nextAt } from './linePace.js';
export const REMATCH = {
  playerHp: 100, startCharge: 1, maxCharge: 3, chaos: { base: 5, per: 2 },
  mIntro: 9, mKneel: 7.5, claim: 11.5,
  morcant: { hp: 60, supportHp: 3, spearEvery: 3.6, rushEvery: 7, windup: 1, speed: 18, damage: 10 },
  rush: { windup: 1.1, speed: 18, length: 15, width: 1.8, damage: 18, stagger: 2.5, spikeDamage: 10 },
  duo: { every: 8, laneWindup: 1.2, lanes: 3, laneWidth: 1.6, laneLength: 22, laneDamage: 12, sweepDelay: .5, sweepSpeed: 10, sweepBand: .9, sweepDamage: 14, sweepReach: 18 },
  sile: { orbit: 7, height: 4, speed: .35, open: 7 },
  invert: { radius: 2.3, still: .8, reveal: 10, seat: 1.4 },
  spirit: { fly: 1.6, open: 7 },
};
const R = REMATCH;
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const LINES = {
  morcant: ['MORCANT', 'There will be no second retreat.'],
  sile: ['SILE', 'You started without me?'],
  mine: ['SILE', 'Veyr… that’s mine.'],
  share: ['VEYR', 'You were entrusted with a share. I intend to keep it.'],
};

export function createTriadRematch({ center, floor, random = Math.random }) {
  const C = center, at = (a, r, y = floor) => ({ x: C.x + Math.sin(a) * r, y, z: C.z + Math.cos(a) * r });
  const gateAt = at(-Math.PI / 2, 11.5), mHome = at(-Math.PI / 2, 6.5);
  const supportAt = [-1, 1].map(k => ({ x: gateAt.x + 1.2, y: floor + 2.6, z: gateAt.z + k * 3.6 }));
  const springAt = at(Math.PI / 2 + .5, 11.5), circleAt = at(2.3, 7), throwTo = at(-2.5, 8.5);
  // The conduit shards float in a ring 5.5 m around the circle (inside Gale's reach), kept on the courtyard.
  const shardHome = [.6, 2.7, 4.8].map(a => { const x = circleAt.x + Math.sin(a) * 5.5, z = circleAt.z + Math.cos(a) * 5.5, d = Math.hypot(x - C.x, z - C.z), k = Math.min(1, 11.5 / d); return { x: C.x + (x - C.x) * k, y: floor + 1.2, z: C.z + (z - C.z) * k }; });
  const entry = { x: C.x, z: C.z + 9, top: floor, yaw: 0 };
  const book = createSpellBook();
  let active = false, phase = 'idle', time = 0, events = [], subtitle = null, subT = 0;
  let playerHp, charge, chaos, chaosT, morcant, mHp, supports, gates, spears, rush, attackT, rushT, lastSwing, stillT, lastP;
  let inverted, sile, sileOpen, lanes, sweep, combo, shards, revealT, siphonCut, current, spirit, sealOpen, sealCut, gateK, thread;
  const emit = (type, extra = {}) => events.push({ type, ...extra });
  const say = id => { const [who, text] = LINES[id]; subtitle = { who, text }; subT = 4; hold.said(text); emit('line', { who, text }); };
  const hold = createLineHold(); // the cutscenes wait for each spoken line (linePace.js; LINE_AT below)
  function reset() {
    book.reset(); hold.reset(); playerHp = R.playerHp; charge = R.startCharge; chaos = false; chaosT = 0; subtitle = null; subT = 0;
    morcant = { ...gateAt, yaw: Math.PI / 2, pose: 'hidden', shown: false }; mHp = R.morcant.hp; supports = supportAt.map(() => R.morcant.supportHp);
    gates = []; spears = []; rush = null; attackT = 2.5; rushT = R.morcant.rushEvery; lastSwing = -1; stillT = 0; lastP = null;
    sile = { ...gateAt, y: floor + 1, yaw: Math.PI / 2, a: -Math.PI / 2, pose: 'hidden', shown: false }; sileOpen = 0;
    inverted = false; lanes = []; sweep = null; combo = 3; shards = shardHome.map(s => ({ ...s, seated: false })); revealT = 0; siphonCut = false;
    current = true; spirit = -1; sealOpen = 0; sealCut = false; gateK = 0; thread = 0;
  }
  reset();
  const go = p => { phase = p; time = 0; };
  const fighting = () => phase === 'morcant' || phase === 'duo';
  const supportsDown = () => supports.every(h => h <= 0);
  function damage(n, kind, io) {
    playerHp -= n; emit('playerHit', { kind }); if (io.immortal) playerHp = Math.max(30, playerHp); // dev: recording the finale
    if (chaos && n >= 12) { chaos = false; emit('calm', { knocked: true }); }
    if (playerHp > 0) return;
    playerHp = R.playerHp; chaos = false; gates = []; spears = []; rush = null; lanes = []; sweep = null; combo = 3; charge = Math.max(charge, 1);
    const spot = phase === 'duo' ? { ...throwTo, top: floor, yaw: 0 } : entry; emit('down', { spot }); io.onDown?.(spot);
  }
  const gain = (why, spot) => { charge = Math.min(R.maxCharge, charge + 1); emit('charge', { why, ...spot }); };
  function swingHits(io, spot, reach = 2.7) {
    const hit = io.swordHit; if (!hit || hit.id === lastSwing) return false;
    const p = io.player, dx = spot.x - p.x, dz = spot.z - p.z;
    if (Math.hypot(dx, dz) > reach + (hit.reach - 2.1) || Math.abs(spot.y - (p.y - .9)) > 2.8 || Math.abs(angleDiff(Math.atan2(dx, dz), hit.facing)) > hit.arc / 2 + .35) return false;
    lastSwing = hit.id; return true;
  }
  function chaosInput(io) {
    if (!io.chaosPress) return;
    if (chaos) { chaos = false; emit('calm'); }
    else if (charge > 0) { chaos = true; chaosT = R.chaos.base + R.chaos.per * charge; charge = 0; emit('chaos'); }
    else emit('noCharge');
  }
  // Morcant's portal spears: small gates open at new positions around the traveller, then loose.
  function stepSpears(dt, io) {
    const chest = { x: io.player.x, y: io.player.y - .7, z: io.player.z };
    for (const g of gates) {
      g.t += dt; if (g.fired || g.t < R.morcant.windup) continue; g.fired = true;
      const dx = chest.x - g.x, dy = chest.y - g.y, dz = chest.z - g.z, d = Math.hypot(dx, dy, dz) || 1, v = R.morcant.speed;
      spears.push({ x: g.x, y: g.y, z: g.z, vx: dx / d * v, vy: dy / d * v, vz: dz / d * v, life: 1.6, back: false }); emit('spear');
    }
    gates = gates.filter(g => !g.fired || g.t < R.morcant.windup + .2);
    spears = spears.filter(s => {
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.life -= dt;
      if (s.back) { // Refraction: a thrown-back spear flies home into his supports (or into him once they are gone)
        const t = s.target, d = Math.hypot(s.x - t.x, s.y - t.y, s.z - t.z);
        if (d < 1.2) { hitSupportOrHim(t, 'reflect'); return false; }
        return s.life > 0;
      }
      if (Math.hypot(s.x - chest.x, s.y - chest.y, s.z - chest.z) > 1.1) return s.life > 0;
      const caught = book.wardCatch();
      if (caught === 'reflect') { // aim it at the nearest standing support, else at Morcant
        const live = supportAt.filter((_, i) => supports[i] > 0), t = live.sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0] || { x: morcant.x, y: morcant.y + 1.6, z: morcant.z };
        const dx = t.x - s.x, dy = t.y - s.y, dz = t.z - s.z, d = Math.hypot(dx, dy, dz) || 1;
        Object.assign(s, { vx: dx / d * 26, vy: dy / d * 26, vz: dz / d * 26, back: true, target: t, life: 2 }); emit('reflect', { x: s.x, y: s.y, z: s.z }); gain('reflect', s);
        return true;
      }
      if (caught === 'catch') { emit('warded', { x: s.x, y: s.y, z: s.z }); gain('ward', s); return false; }
      const r = io.invulnerable ? 'dodged' : io.hurt?.({ x: s.x - s.vx, z: s.z - s.vz }, {}) ?? 'hit';
      if (r === 'hit') damage(R.morcant.damage, 'spear', io); else { emit(r, { x: s.x, y: s.y, z: s.z }); gain(r, s); }
      return false;
    });
  }
  function hitSupportOrHim(t, by) {
    const i = supportAt.indexOf(t);
    if (i >= 0 && supports[i] > 0) { supports[i]--; emit(supports[i] ? 'supportHit' : 'supportBroken', { index: i, by, ...supportAt[i] }); if (supportsDown()) emit('armourBreak'); return; }
    if (supportsDown()) hurtMorcant(by === 'reflect' ? 10 : 6, by);
  }
  function hurtMorcant(n, by) {
    mHp = Math.max(0, mHp - n); emit('strike', { by, x: morcant.x, y: morcant.y + 1.6, z: morcant.z });
    if (mHp <= 0 && phase === 'morcant') { gates = []; spears = []; rush = null; chaos = false; morcant.pose = 'kneel'; go('mKneel'); emit('kneel'); }
  }
  function stepLances(io) {
    for (const [i, s] of supportAt.entries()) {
      if (supports[i] <= 0) continue;
      for (const l of book.lancesAt(s, 1.1)) { if (l.chaos) hitSupportOrHim(s, 'lance'); else emit('deflect', { ...s, why: 'support' }); }
    }
    const mc = { x: morcant.x, y: morcant.y + 1.6, z: morcant.z };
    for (const l of book.lancesAt(mc, 1.2)) { if (supportsDown()) hurtMorcant(l.chaos ? 5 : 3, 'lance'); else emit('deflect', { ...mc, why: 'armour' }); }
  }
  // His bone rush: a marked lane, then he charges down it. A Stone Wall across it stops him; a Chaos wall impales him.
  function stepRush(dt, io) {
    if (!rush) return;
    rush.t += dt;
    if (rush.t < R.rush.windup) { morcant.yaw = rush.yaw; morcant.pose = 'stomp'; return; }
    morcant.pose = 'leap';
    const step = R.rush.speed * dt, nx = morcant.x + Math.sin(rush.yaw) * step, nz = morcant.z + Math.cos(rush.yaw) * step;
    const wall = book.wallAcross(morcant, { x: nx + Math.sin(rush.yaw) * .8, z: nz + Math.cos(rush.yaw) * .8 });
    if (wall) {
      emit(wall.spikes ? 'impaled' : 'wallStop', { x: nx, y: floor + 1, z: nz }); gain('wall', morcant);
      if (wall.spikes) { rush = null; morcant.pose = 'open'; morcant.stagger = R.rush.stagger; if (supportsDown()) hurtMorcant(R.rush.spikeDamage, 'spikes'); }
      else rush = null;
      return;
    }
    morcant.x = nx; morcant.z = nz; rush.run += step;
    const p = io.player;
    if (!rush.hit && Math.hypot(p.x - morcant.x, p.z - morcant.z) < R.rush.width && io.feet - floor < 1.2) {
      rush.hit = true; const r = io.invulnerable ? 'dodged' : io.hurt?.(morcant, { heavy: true }) ?? 'hit';
      if (r === 'hit') damage(R.rush.damage, 'rush', io); else { emit(r, { x: p.x, y: p.y, z: p.z }); gain(r, p); }
      if (!rush) return; // knocked out: the fight cleared its attacks
    }
    if (rush.run >= R.rush.length || Math.hypot(morcant.x - C.x, morcant.z - C.z) > 12) rush = null;
  }
  function stepMorcant(dt, io) {
    chaosInput(io); book.cast(io.cast, chaos, io.player, emit); book.step(dt);
    if (morcant.stagger > 0) { morcant.stagger -= dt; morcant.pose = 'open'; }
    else if (!rush) { // drift back toward his gate, facing you
      const dx = mHome.x - morcant.x, dz = mHome.z - morcant.z, d = Math.hypot(dx, dz);
      if (d > .3) { morcant.x += dx / d * Math.min(d, 3 * dt); morcant.z += dz / d * Math.min(d, 3 * dt); morcant.pose = 'walk'; } else morcant.pose = 'idle';
      morcant.yaw = Math.atan2(io.player.x - morcant.x, io.player.z - morcant.z);
      if ((attackT -= dt) <= 0) { attackT = R.morcant.spearEvery; const p = io.player; for (let i = 0; i < 3; i++) { const a = random() * Math.PI * 2, r = 5.5 + random() * 1.5; gates.push({ x: p.x + Math.sin(a) * r, y: p.y - .2 + random() * 1.2, z: p.z + Math.cos(a) * r, t: -i * .3, fired: false }); } emit('gates'); morcant.pose = 'cast'; }
      if ((rushT -= dt) <= 0) { rushT = R.morcant.rushEvery; rush = { t: 0, run: 0, hit: false, yaw: Math.atan2(io.player.x - morcant.x, io.player.z - morcant.z), x: morcant.x, z: morcant.z }; emit('rushWindup'); }
    }
    stepRush(dt, io); stepSpears(dt, io); stepLances(io);
    if (supportsDown() && swingHits(io, { x: morcant.x, y: morcant.y + 1.4, z: morcant.z }, 3)) hurtMorcant(chaos ? 10 : 6, 'sword');
    else if (!supportsDown() && swingHits(io, { x: morcant.x, y: morcant.y + 1.4, z: morcant.z }, 3)) emit('deflect', { x: morcant.x, y: morcant.y + 1.6, z: morcant.z, why: 'armour' });
  }
  // Both together: Morcant marks lanes, Sile's harvest wave sweeps what is left; then a breather for counters.
  function stepDuo(dt, io) {
    chaosInput(io); book.cast(io.cast, chaos, io.player, emit); book.step(dt);
    const p = io.player;
    // Calm stillness: the Prism Sigil shows the inversion circle and the route of the shards.
    const moved = lastP ? Math.hypot(p.x - lastP.x, p.z - lastP.z) : 1; lastP = { x: p.x, z: p.z };
    stillT = !chaos && moved < .02 ? stillT + dt : 0;
    if (stillT >= R.invert.still && revealT <= 0 && !siphonCut) emit('reveal');
    if (stillT >= R.invert.still) revealT = R.invert.reveal; else revealT = Math.max(0, revealT - dt);
    // Sile: orbiting above, or dragged down into the circle while inverted.
    if (sileOpen > 0) {
      sileOpen -= dt; sile.pose = 'open'; sile.x += (circleAt.x - sile.x) * Math.min(1, dt * 5); sile.z += (circleAt.z - sile.z) * Math.min(1, dt * 5); sile.y += (floor - sile.y) * Math.min(1, dt * 5);
      if (swingHits(io, { x: sile.x, y: sile.y + 1.1, z: sile.z }, 3)) { siphonCut = true; sileOpen = 0; emit('siphonCut', { x: sile.x, y: sile.y + 1.2, z: sile.z }); }
      else if (sileOpen <= 0) emit('sileRecovers');
    } else {
      sile.a += R.sile.speed * dt; const s = at(sile.a, R.sile.orbit, floor + R.sile.height + Math.sin(time * 1.3) * .4);
      sile.x += (s.x - sile.x) * Math.min(1, dt * 2); sile.y += (s.y - sile.y) * Math.min(1, dt * 2); sile.z += (s.z - sile.z) * Math.min(1, dt * 2); sile.pose = sweep ? 'cast' : 'fly';
    }
    sile.yaw = Math.atan2(p.x - sile.x, p.z - sile.z); morcant.yaw = Math.atan2(p.x - morcant.x, p.z - morcant.z);
    // Shards: a Chaos Gale pulls them toward you; inside the circle they seat.
    const inCircle = Math.hypot(p.x - circleAt.x, p.z - circleAt.z) < R.invert.radius;
    for (const s of shards) {
      if (s.seated) continue;
      if (book.galeAt(s) === 'pull' && revealT > 0) { s.vx = (p.x - s.x) * 2.2; s.vz = (p.z - s.z) * 2.2; if (!s.pulled) { s.pulled = true; emit('shardPulled', s); } }
      else if (book.galeAt(s) === 'push') emit('needPull', s);
      if (s.vx) { s.x += s.vx * dt; s.z += s.vz * dt; s.vx *= Math.exp(-2.5 * dt); s.vz *= Math.exp(-2.5 * dt); if (Math.hypot(s.vx, s.vz) < .3) s.vx = s.vz = 0; }
      if (Math.hypot(s.x - circleAt.x, s.z - circleAt.z) < R.invert.radius) { if (inCircle || !s.vx) { s.seated = true; s.vx = s.vz = 0; emit('shardSeated', s); } }
    }
    const seated = shards.every(s => s.seated);
    if (seated && !siphonCut && sileOpen <= 0 && (!inverted || (inCircle && book.freshPull))) { inverted = true; sileOpen = R.sile.open; emit('inverted', { x: sile.x, y: sile.y, z: sile.z }); }
    // Morcant's stolen current: a Stone Wall across it frees the water spirit, which bares his seal.
    if (current && !sealCut && book.wallAcross(springAt, morcant)) { current = false; spirit = 0; emit('currentCut', springAt); }
    if (spirit >= 0 && spirit < R.spirit.fly && (spirit += dt) >= R.spirit.fly) { sealOpen = R.spirit.open; emit('sealOpen', { x: morcant.x, y: morcant.y + 1.6, z: morcant.z }); }
    if (sealOpen > 0) {
      sealOpen -= dt; morcant.pose = 'open';
      const seal = { x: morcant.x, y: morcant.y + 1.6, z: morcant.z };
      if (swingHits(io, seal, 3) || book.lancesAt(seal, 1.2).length) { sealCut = true; sealOpen = 0; emit('sealCut', seal); }
      else if (sealOpen <= 0) { current = true; spirit = -1; emit('currentBack'); }
    }
    // The coordinated attack, scheduled by one clock: lanes, then the sweep, then a breather.
    if (!lanes.length && !sweep && sileOpen <= 0 && (combo -= dt) <= 0) {
      combo = R.duo.every; const toP = Math.atan2(p.x - morcant.x, p.z - morcant.z);
      lanes = [-.35, 0, .35].slice(0, R.duo.lanes).map(o => ({ x: morcant.x, z: morcant.z, yaw: toP + o, t: 0, erupted: false })); emit('lanes');
      if (sealOpen <= 0) morcant.pose = 'stomp';
    }
    lanes = lanes.filter(l => {
      l.t += dt;
      if (!l.erupted && l.t >= R.duo.laneWindup) {
        l.erupted = true; emit('laneErupt', { x: l.x, y: floor, z: l.z });
        const dx = p.x - l.x, dz = p.z - l.z, along = dx * Math.sin(l.yaw) + dz * Math.cos(l.yaw), side = dx * Math.cos(l.yaw) - dz * Math.sin(l.yaw);
        if (along > 0 && along < R.duo.laneLength && Math.abs(side) < R.duo.laneWidth / 2 && io.feet - floor < 1.2) { if (io.invulnerable) { emit('dodged', { x: p.x, y: p.y, z: p.z }); gain('dodged', p); } else damage(R.duo.laneDamage, 'lane', io); } // rolling through the spikes earns charge
        if (l === lanes[lanes.length - 1] && sileOpen <= 0) { sweep = { x: sile.x, z: sile.z, t: -R.duo.sweepDelay, hit: false }; emit('sweepWindup'); }
      }
      return l.t < R.duo.laneWindup + 1;
    });
    if (sweep) {
      sweep.t += dt; const r = sweep.t * R.duo.sweepSpeed;
      if (r > 0 && !sweep.hit && Math.abs(Math.hypot(p.x - sweep.x, p.z - sweep.z) - r) < R.duo.sweepBand && io.feet - floor < .6) {
        sweep.hit = true;
        if (io.invulnerable) { emit('dodged', { x: p.x, y: p.y, z: p.z }); gain('dodged', p); } // a roll through her wave earns charge
        else if (book.wallAcross(sweep, p)) { emit('sheltered', { x: p.x, y: p.y, z: p.z }); gain('wall', p); } else damage(R.duo.sweepDamage, 'sweep', io);
      }
      if (r > R.duo.sweepReach) { sweep = null; emit('breather'); }
    }
    if (siphonCut && sealCut) { lanes = []; sweep = null; chaos = false; go('claim'); say('mine'); }
  }
  const LENGTH = { mIntro: R.mIntro, mKneel: R.mKneel, claim: R.claim };
  // stepCinematic's say cues, and the beats that must wait for the line before them: the clock holds before these, and the end, for the voice
  const LINE_AT = { mIntro: [5.4], mKneel: [4.8, 6.6], claim: [3.6, 6.4] };
  const ENDS = {
    mIntro: () => { morcant = { ...mHome, yaw: 0, pose: 'idle', shown: true }; gateK = 1; go('morcant'); emit('fight', { who: 'morcant' }); },
    mKneel: () => { morcant = { ...mHome, yaw: 0, pose: 'idle', shown: true }; sile.shown = true; sile.a = -Math.PI / 2; thread = 0; go('duo'); emit('throwLand', { spot: { ...throwTo, top: floor, yaw: Math.PI } }); emit('fight', { who: 'duo' }); },
    claim: () => { morcant.shown = sile.shown = false; gateK = 0; go('done'); emit('done'); },
  };
  function stepCinematic(prev, io) {
    const cross = m => prev < m && time >= m;
    if (phase === 'mIntro') {
      if (cross(.1)) emit('rumble'); if (cross(.4)) emit('spearStrike', { x: C.x, y: floor, z: C.z + 5.5 });
      gateK = Math.min(1, Math.max(0, (time - 1.2) / 1.8));
      if (time >= 3) { morcant.shown = true; const k = Math.min(1, (time - 3) / 2.2); morcant.x = gateAt.x + (mHome.x - gateAt.x) * k; morcant.z = gateAt.z + (mHome.z - gateAt.z) * k; morcant.yaw = Math.PI / 2; morcant.pose = k < 1 ? 'walk' : 'talk'; }
      if (cross(3)) emit('emerge', { who: 'morcant' }); if (cross(5.4)) say('morcant');
    } else if (phase === 'mKneel') {
      morcant.pose = 'kneel';
      if (cross(2.2)) emit('thread'); thread = time > 2.2 ? Math.min(1, (time - 2.2) / .4) : 0;
      if (cross(2.9)) emit('laugh');
      if (time > 3.2) { sile.shown = true; const k = Math.min(1, (time - 3.2) / 1.5); sile.x = gateAt.x + 2 * k; sile.z = gateAt.z; sile.y = floor + 1 + 2.5 * k; sile.yaw = Math.atan2(io.player.x - sile.x, io.player.z - sile.z); sile.pose = 'talk'; }
      if (cross(3.3)) emit('emerge', { who: 'sile' }); if (cross(4.8)) say('sile'); if (cross(6.6)) emit('throw'); // she speaks once risen and done laughing
    } else if (phase === 'claim') {
      if (cross(.2)) emit('claimFlow'); if (cross(1.6)) emit('marks'); if (cross(3)) emit('veyrDescends'); if (cross(3.6)) say('share');
      if (cross(6.4)) emit('boneSpike'); if (cross(7.2)) emit('spikeBound'); if (cross(8)) emit('sileCuts'); if (cross(8.8)) emit('gateBreaks'); if (cross(10.6)) emit('silence');
      morcant.pose = time < 6.4 ? 'flinch' : time < 7.2 ? 'cast' : 'kneel'; sile.pose = time < 8 ? 'flinch' : 'hurt';
      if (time > 9.2) { const k = Math.min(1, (time - 9.2) / 1.8); for (const b of [morcant, sile]) { const dx = b.x - C.x, dz = b.z - C.z, d = Math.hypot(dx, dz) || 1; b.x += dx / d * k * .25; b.z += dz / d * k * .25; b.y -= k * k * .6; } } // they fall beyond the courtyard
    }
    if (time >= LENGTH[phase]) ENDS[phase]();
  }
  const cinematic = () => phase in LENGTH;
  function snapshot() {
    const hint = phase === 'morcant' ? (supportsDown() ? 'His armour is broken: strike him, or split your Flame Lance (Chaos).' : `REFRACTION: in Chaos (G) your Tide Ward (2) throws his spears back into the bone supports (${supports.filter(h => h <= 0).length}/2). Raise a Stone Wall (4) against his rush.`)
      : phase === 'duo' ? [charge || chaos ? '' : 'No charge: ROLL (F) through her sweep or his lanes, or shelter behind a wall.', siphonCut ? '' : sileOpen > 0 ? 'SILE IS DOWN: CUT HER SIPHON (LMB)' : revealT > 0 ? `Stand in the circle and cast a Chaos Gale (E): it PULLS the shards in (${shards.filter(s => s.seated).length}/3).` : 'Sile: stand still in Calm to let the Prism show her inversion circle.',
        sealCut ? '' : sealOpen > 0 ? 'MORCANT’S SEAL IS BARE: STRIKE IT' : 'Morcant: raise a Stone Wall (4) across his stolen current.'].filter(Boolean).join('  ·  ') : '';
    return {
      phase, time, fighting: fighting(), cinematic: cinematic(), hp: phase === 'morcant' ? mHp : (2 - siphonCut - sealCut) * 50, maxHp: phase === 'morcant' ? R.morcant.hp : 100,
      playerHp, charge, chaos, hint, subtitle, morcant, sile, gateAt, gateK, supports: supportAt.map((s, i) => ({ ...s, hp: supports[i], broken: supports[i] <= 0 })),
      gates: gates.map(g => ({ ...g, k: Math.min(1, Math.max(0, g.t / R.morcant.windup)) })), spears, rush: rush && { ...rush, k: Math.min(1, rush.t / R.rush.windup) },
      lanes: lanes.map(l => ({ ...l, k: Math.min(1, l.t / R.duo.laneWindup) })), sweep: sweep && { ...sweep, r: sweep.t * R.duo.sweepSpeed },
      shards, circleAt, revealed: revealT > 0, springAt, current, spirit: spirit >= 0 && spirit < R.spirit.fly ? spirit / R.spirit.fly : -1, sealOpen: sealOpen > 0, sealCut, siphonCut, sileOpen: sileOpen > 0, thread,
      spells: book.snapshot(), armour: !supportsDown(),
    };
  }
  return {
    entry, gateAt, throwTo, circleAt, springAt, supportAt,
    get active() { return active; }, get phase() { return phase; }, get cinematic() { return active && cinematic(); },
    get respawn() { return phase === 'duo' ? { ...throwTo, top: floor, yaw: 0 } : entry; },
    get targets() { if (!active) return []; return phase === 'morcant' ? [morcant, ...supportAt.filter((_, i) => supports[i] > 0)] : phase === 'duo' ? [morcant, sile, ...shards.filter(s => !s.seated)] : []; },
    get runes() { const s = book.snapshot(); return { cooldown: s.cooldown, max: s.cooldownMax, chaos }; },
    /** from: 'mIntro' or the dev jump-in 'duo' / 'claim'. */
    start(from = 'mIntro') { reset(); active = true; events = []; go(from); if (from !== 'mIntro') { ENDS.mIntro(); ENDS.mKneel(); go(from); if (from === 'claim') { siphonCut = sealCut = true; say('mine'); } } },
    stop() { active = false; phase = 'idle'; },
    skip() { if (cinematic()) time = LENGTH[phase]; },
    takeEvents() { const e = events; events = []; return e; },
    snapshot,
    update(dt, io) {
      if (!active) return snapshot();
      const prev = time; time += cinematic() ? hold.step(dt, time, nextAt(LINE_AT[phase], time, LENGTH[phase]), io.speaking) : dt;
      if ((subT -= dt) <= 0 && !io.speaking) subtitle = null; // stays while its voice plays
      if (chaos && (chaosT -= dt) <= 0) { chaos = false; emit('calm'); }
      if (cinematic()) stepCinematic(prev, io);
      else if (phase === 'morcant') stepMorcant(dt, io);
      else if (phase === 'duo') stepDuo(dt, io);
      return snapshot();
    },
  };
}
