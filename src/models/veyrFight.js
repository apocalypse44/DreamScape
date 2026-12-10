// The Last Page (FINALE_DESIGN.md §5-9): Veyr the Binder and the Hollow Crown. Pure simulation, no THREE:
// views/finaleArena.js draws it and drives the cameras. Runs after the Triad rematch (models/triadRematch.js).
//
// His identity is binding (CHARACTER_PLAN.md: chain loops, a palm sigil, people treated as material):
//  - Binding glyph: his palm sigil burns under you; stay in it and chains root you. Swing to struggle free.
//  - Chain lances: three chains whip out of his palm along marked lines. Block, roll or ward them; a Chaos ward
//    (Refraction) snaps them back. Caught, you are bound.
//  - Marionettes: wisps (Spade's people) strung up as thralls. Cutting a string frees the person and gives charge.
//  - False anchors (FOURFOLD_ACCORD_STORY.md): each outer fragment holds a true anchor and a decoy. Calm stillness
//    lets Clover's Root Sigil trace the true ones; a decoy struck lashes you. True anchors break only in Chaos (sword or
//    a split Flame Lance from across the gap).
//  - In the Hollow: two chain arms sweep the floor (jump them), the Crown's tethers are chains to cut, and the void
//    blade cuts any binding on you at once.
// Phases: intro (cin) -> ward -> monologue (cin, where his chains came from) -> chainShot (cin, his signature: chains from five burning portals) -> transform (cin) -> hollow -> clashShot (cin) -> calm -> ending (cin) -> done.
import { createSpellBook } from './refraction.js';
import { createLineHold, nextAt } from './linePace.js';
export const VEYR_FIGHT = {
  intro: 9, hp: 100,
  perch: { dist: 9, height: 5 },
  seal: { ring: 19, top: 1.6, reach: 2.7, spread: 1.6 }, // outer fragments; two anchors on each
  ground: { radius: 13 },
  chaos: { base: 5, per: 2 },
  every: 3.2, hollowEvery: 2.8,
  glyph: { windup: 1, radius: 2.1, bind: 1.6, damage: 8 },
  lance: { mark: .7, speed: 30, length: 24, spread: .28, damage: 9, bind: .9 },
  thrall: { speed: 2.2, reach: 1.1, damage: 8, max: 4, edge: 11 },
  root: { still: .8, reveal: 6 },
  decoy: { bind: 1.4, damage: 6 },
  struggle: .45,
  descend: 1.2, strike: { reach: 3 },
  // The signature attack (seconds): he raises his hands, five portals open one cut at a time, the chains converge, a held
  // moment, then impact. Actors run slowed from the first portal to the impact; the camera keeps real time.
  chains: { raise: 1.1, portal: .5, count: 5, converge: 1.3, hold: .6, impact: .8 }, slow: .12,
  // The fall and the rise (seconds): down in the Hollow, the black pages, the get-up, the line, the blade's first flourish.
  monologue: 11.5, // his chains' story, between the failed strike and the signature attack
  transform: 8, rise: { pages: 1.6, up: 3.4, blade: 4, stand: 4.8, line: 5, flourish: 7.2 },
  tether: { ring: 8.5, hits: 2, reach: 2.6, armor: 20 },
  sweep: { windup: .9, turn: 2.2, length: 11, inner: 1.2, band: .14, damage: 14 },
  blade: { windup: 1.6, active: .25, width: 2.4, length: 17, damage: 25, open: 3.4, rest: 1.2 },
  // The clash and his fate (seconds): the Crown breaks at 3.4; his chains turn on him; the Hollow drains the stolen
  // power back to the four kingdoms; he crumbles to ash inside the chains.
  clash: 13, fate: { turn: 3.6, drain: 6, crumble: 9.8, ash: 11.8 }, clashGap: 3.2, clashSlow: [0, 3], clashScale: .1,
  ending: 9,
};
const V = VEYR_FIGHT;
const CH = V.chains, PORTAL_AT = Array.from({ length: CH.count }, (_, i) => CH.raise + i * CH.portal);
const CONVERGE_AT = CH.raise + CH.count * CH.portal, HOLD_AT = CONVERGE_AT + CH.converge, IMPACT_AT = HOLD_AT + CH.hold, CHAIN_END = IMPACT_AT + CH.impact;
const SHOT_AT = { portals: PORTAL_AT, converge: CONVERGE_AT, hold: HOLD_AT, impact: IMPACT_AT, end: CHAIN_END };
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const clamp01 = x => Math.min(1, Math.max(0, x));
const LINES = {
  intro: ['VEYR', 'Spade spent centuries in darkness to keep your kingdoms safe. Look at me when you tell me it was fair.'],
  spear: ['VEYR', 'You have carried enough.'],
  bind1: ['VEYR', 'When the Accord drank Spade’s light, I watched my people fade in the dark, one by one. Nothing I loved would stay.'],
  bind2: ['VEYR', 'So I learned to bind. I practised on the ones who ran, until every link held. Each chain is a promise: nothing leaves me again.'],
  bind3: ['VEYR', 'Not my people. Not the light. And not you.'],
  mine: ['VEYR', 'No… let go. You are mine. You were always mine.'],
  last: ['VEYR', 'Nothing… leaves… me…'],
  void: ['TRAVELLER', 'Your chains held a kingdom in the dark. They won’t hold me.'],
  stop: ['NERIS', 'The Crown is broken. You can stop.'],
  warm: ['NERIS', 'It’s warm.'],
  accord: ['THE GRIMOIRE', 'The Fourfold Accord. Renewed by those who returned.'],
};

/** How far chain i has come from its portal to the hero (0..1) at cinematic time t: its head creeps out of the portal
 *  in slow motion when its portal opens, all of them race in together, hang a breath from the hero, then strike. */
export function chainProgress(i, t) {
  const ease = x => x * x * (3 - 2 * x), seg = (a, b, u0, u1) => u0 + (u1 - u0) * ease(clamp01((t - a) / (b - a)));
  if (t < PORTAL_AT[i]) return 0; if (t < CONVERGE_AT) return seg(PORTAL_AT[i], CONVERGE_AT, 0, .22);
  if (t < HOLD_AT) return seg(CONVERGE_AT, HOLD_AT, .22, .9); if (t < IMPACT_AT) return seg(HOLD_AT, IMPACT_AT, .9, .95); return 1;
}

export function createVeyrFight({ center, floor, hollowFloor = floor - 30, random = Math.random }) {
  const C = center, at = (a, r, y) => ({ x: C.x + Math.sin(a) * r, y, z: C.z + Math.cos(a) * r }); // angle 0 faces the entry (+z)
  const perch = { x: C.x, y: floor + V.perch.height, z: C.z - V.perch.dist };
  const entry = { x: C.x, z: C.z + 9, top: floor, yaw: 0 }, hollowEntry = { x: C.x, z: C.z + 8, top: hollowFloor, yaw: 0 };
  const fragAngles = [Math.PI / 3, -Math.PI / 3, Math.PI];
  const fragmentAt = fragAngles.map(a => at(a, V.seal.ring, floor + V.seal.top));
  const anchorAt = fragAngles.flatMap((a, i) => [-1, 1].map(k => ({ ...at(a, V.seal.ring, floor + V.seal.top + 1.3), x: C.x + Math.sin(a) * V.seal.ring + Math.cos(a) * k * V.seal.spread, z: C.z + Math.cos(a) * V.seal.ring - Math.sin(a) * k * V.seal.spread, fragment: i })));
  const tetherAt = [0, 1, 2].map(i => at(i * Math.PI * 2 / 3 + Math.PI / 3, V.tether.ring, hollowFloor + 1));
  const book = createSpellBook();
  let active = false, phase = 'idle', time = 0, events = [];
  let hp, playerHp, charge, chaos, chaosT, real, broken, tethers, glyphs, lances, thralls, sweep, blade, openT, attackT, attackN, lastSwing, subtitle, subT;
  let veyr, descendT, heroAt, voidForm, platformBroken, crownBroken, feed, boundT, stillT, revealT, lastP, freed;
  const emit = (type, extra = {}) => events.push({ type, ...extra });
  const say = id => { const [who, text] = LINES[id]; subtitle = { who, text }; subT = 4.5; hold.said(text); emit('line', { who, text }); };
  const hold = createLineHold(); // the cutscenes wait for each spoken line (linePace.js; LINE_AT below)
  function reset() {
    book.reset(); hold.reset(); hp = V.hp; playerHp = 100; charge = 1; chaos = false; chaosT = 0;
    real = fragmentAt.map(() => (random() < .5 ? 0 : 1)); broken = anchorAt.map(() => false); tethers = tetherAt.map(() => V.tether.hits);
    glyphs = []; lances = []; thralls = []; sweep = null; blade = null; openT = 0; attackT = 2; attackN = 0; lastSwing = -1; subtitle = null; subT = 0;
    veyr = { ...perch, yaw: 0, pose: 'idle' }; descendT = -1; heroAt = null; voidForm = false; platformBroken = false; crownBroken = false; feed = 0;
    boundT = 0; stillT = 0; revealT = 0; lastP = null; freed = 0;
  }
  reset();
  const isReal = i => anchorAt[i].fragment !== undefined && i % 2 === real[anchorAt[i].fragment];
  const realLeft = () => anchorAt.filter((_, i) => isReal(i) && !broken[i]).length;
  const go = p => { phase = p; time = 0; };
  const clearAttacks = () => { glyphs = []; lances = []; thralls = []; sweep = null; blade = null; openT = 0; attackT = 1.5; boundT = 0; };
  const floorNow = () => (platformBroken ? hollowFloor : floor);
  const hand = () => ({ x: veyr.x + Math.sin(veyr.yaw) * .5, y: veyr.y + 1.6, z: veyr.z + Math.cos(veyr.yaw) * .5 });
  function damage(n, kind, io) {
    playerHp -= n; emit('playerHit', { kind }); if (io.immortal) playerHp = Math.max(30, playerHp); // dev: recording the finale
    if (playerHp > 0) return;
    playerHp = 100; chaos = false; clearAttacks(); emit('down', { spot: platformBroken ? hollowEntry : entry }); io.onDown?.(platformBroken ? hollowEntry : entry); // anchors and tethers stay broken
  }
  const bind = (s, kind) => { boundT = Math.max(boundT, s); emit('bound', { kind }); };
  const gain = (why, spot = {}) => { charge = Math.min(3, charge + 1); emit('charge', { why, ...spot }); };
  // A swing that reaches spot: in range, roughly in front, and not far above or below. Consumes the swing.
  function swingHits(io, spot, reach) {
    const hit = io.swordHit; if (!hit || hit.id === lastSwing) return false;
    const p = io.player, dx = spot.x - p.x, dz = spot.z - p.z;
    if (Math.hypot(dx, dz) > reach + (hit.reach - 2.1) || Math.abs(spot.y - (p.y - .9)) > 2.6 || Math.abs(angleDiff(Math.atan2(dx, dz), hit.facing)) > hit.arc / 2 + .35) return false;
    lastSwing = hit.id; return true;
  }
  const face = (io, from = veyr) => Math.atan2(io.player.x - from.x, io.player.z - from.z);
  function chaosInput(io) {
    if (!io.chaosPress) return;
    if (chaos) { chaos = false; emit('calm'); }
    else if (charge > 0) { chaos = true; chaosT = V.chaos.base + V.chaos.per * charge; charge = 0; emit('chaos'); }
    else emit('noCharge');
  }
  // Bound: chains hold you. Every swing struggles; the void blade cuts them outright.
  function stepBound(dt, io) {
    if (boundT <= 0) return;
    if (io.swordHit && io.swordHit.id !== lastSwing) { lastSwing = io.swordHit.id; boundT = voidForm ? 0 : boundT - V.struggle; emit(voidForm ? 'voidCut' : 'struggle'); }
    if ((boundT -= dt) <= 0) { boundT = 0; emit('unbound'); }
  }
  // ---- his binding magic ----
  function castGlyph(io) { glyphs.push({ x: io.player.x, z: io.player.z, y: floorNow(), t: 0, fired: false }); emit('glyph'); }
  function castLances(io) {
    const h = hand(), yaw = face(io, h), chest = { x: io.player.x, y: io.player.y - .7, z: io.player.z }, d = Math.hypot(chest.x - h.x, chest.z - h.z) || 1, pitch = Math.atan2(chest.y - h.y, d);
    for (const o of [-V.lance.spread, 0, V.lance.spread]) lances.push({ ...h, yaw: yaw + o, pitch, t: 0, len: 0, state: 'mark', resolved: false });
    emit('lances'); veyr.pose = 'cast';
  }
  function spawnThralls() {
    for (let i = 0; i < 2 && thralls.length < V.thrall.max; i++) { const a = random() * Math.PI * 2, s = at(a, V.thrall.edge, floorNow()); thralls.push({ ...s, t: 0, cd: 0, yaw: 0 }); }
    emit('thralls');
  }
  function stepGlyphs(dt, io) {
    glyphs = glyphs.filter(g => {
      g.t += dt;
      if (!g.fired && g.t >= V.glyph.windup) {
        g.fired = true; emit('glyphSnap', g);
        if (!io.invulnerable && Math.hypot(io.player.x - g.x, io.player.z - g.z) < V.glyph.radius && io.feet - g.y < 1.2) { damage(V.glyph.damage, 'glyph', io); bind(V.glyph.bind, 'glyph'); }
      }
      return g.t < V.glyph.windup + .7;
    });
  }
  function stepLances(dt, io) {
    const chest = { x: io.player.x, y: io.player.y - .7, z: io.player.z };
    lances = lances.filter(l => {
      l.t += dt;
      if (l.state === 'mark') { if (l.t >= V.lance.mark) { l.state = 'fly'; emit('lanceFly'); } return true; }
      if (l.state === 'retract') { l.len -= V.lance.speed * 1.4 * dt; return l.len > 0; }
      l.len += V.lance.speed * dt;
      const tip = { x: l.x + Math.sin(l.yaw) * Math.cos(l.pitch) * l.len, y: l.y + Math.sin(l.pitch) * l.len, z: l.z + Math.cos(l.yaw) * Math.cos(l.pitch) * l.len };
      if (!l.resolved && Math.hypot(tip.x - chest.x, tip.y - chest.y, tip.z - chest.z) < 1.1) {
        l.resolved = true; l.state = 'retract'; const w = book.wardCatch();
        if (w === 'reflect') { emit('recoil', tip); gain('recoil', tip); veyr.flinch = .5; } // Refraction: the chain snaps back into his hand
        else if (w === 'catch') { emit('warded', tip); gain('ward', tip); }
        else { const r = io.invulnerable ? 'dodged' : io.hurt?.(l, {}) ?? 'hit'; if (r === 'hit') { damage(V.lance.damage, 'lance', io); bind(V.lance.bind, 'lance'); } else { emit(r, tip); gain(r, tip); } }
      }
      if (l.len >= V.lance.length) l.state = 'retract';
      return true;
    });
  }
  function stepThralls(dt, io) {
    const p = io.player;
    thralls = thralls.filter(th => {
      th.t += dt; th.cd = Math.max(0, th.cd - dt);
      const dx = p.x - th.x, dz = p.z - th.z, d = Math.hypot(dx, dz) || 1; th.yaw = Math.atan2(dx, dz);
      if (d > V.thrall.reach * .8) { th.x += dx / d * V.thrall.speed * dt; th.z += dz / d * V.thrall.speed * dt; }
      const spot = { x: th.x, y: th.y + 1, z: th.z };
      if (swingHits(io, spot, 2.4) || book.lancesAt(spot, .9).length) { freed++; emit('freed', spot); gain('freed', spot); return false; } // the string is cut: the person goes free
      if (d < V.thrall.reach && th.cd <= 0 && !io.invulnerable) { th.cd = 1.5; damage(V.thrall.damage, 'thrall', io); th.x -= dx / d * 2.5; th.z -= dz / d * 2.5; }
      return true;
    });
  }
  function schedule(dt, io, list, every) {
    if ((attackT -= dt) > 0) return;
    attackT = every; const kind = list[attackN++ % list.length];
    if (kind === 'glyph') castGlyph(io); else if (kind === 'lances') castLances(io); else if (kind === 'thralls') spawnThralls();
    else if (kind === 'sweep') { sweep = { t: 0, a0: face(io) + Math.PI / 2, hit: 0 }; emit('sweepWindup'); }
  }
  // ---- the ward: true and false anchors ----
  function stepRoots(dt, io) {
    const p = io.player, moved = lastP ? Math.hypot(p.x - lastP.x, p.z - lastP.z) : 1; lastP = { x: p.x, z: p.z };
    stillT = !chaos && boundT <= 0 && moved < .02 ? stillT + dt : 0;
    if (stillT >= V.root.still) { if (revealT <= 0) emit('rootReveal'); revealT = V.root.reveal; } else revealT = Math.max(0, revealT - dt);
  }
  function strikeAnchor(i, by, io, chaotic = chaos) {
    const a = anchorAt[i];
    if (!isReal(i)) { broken[i] = true; emit('decoy', { index: i, ...a }); damage(V.decoy.damage, 'decoy', io); bind(V.decoy.bind, 'decoy'); return; }
    if (!chaotic) { emit('needChaos', { index: i, ...a, by }); return; }
    broken[i] = true; hp -= 10; emit('anchorBroken', { index: i, ...a, by });
    if (!realLeft()) { descendT = 0; clearAttacks(); anchorAt.forEach((_, j) => { broken[j] = true; }); emit('wardDown'); }
  }
  function stepWard(dt, io) {
    chaosInput(io); book.cast(io.cast, chaos, io.player, emit); book.step(dt); stepBound(dt, io); stepRoots(dt, io);
    if (descendT >= 0) { // the ward is down: he comes to meet the blade
      descendT += dt; const k = clamp01(descendT / V.descend), ground = { x: C.x, y: floor, z: C.z - 4 };
      veyr.x = perch.x + (ground.x - perch.x) * k; veyr.z = perch.z + (ground.z - perch.z) * k; veyr.y = perch.y + (ground.y - perch.y) * k + Math.sin(k * Math.PI) * 1.5;
      veyr.pose = k < 1 ? 'leap' : 'idle'; veyr.yaw = face(io);
      if (k >= 1 && swingHits(io, { x: veyr.x, y: veyr.y + 1.2, z: veyr.z }, V.strike.reach)) { // the inner defense catches the blade
        emit('clang'); heroAt = { x: io.player.x, y: io.player.y, z: io.player.z }; clearAttacks();
        veyr = { ...perch, yaw: Math.atan2(heroAt.x - perch.x, heroAt.z - perch.z), pose: 'talk' }; go('monologue');
      }
      return;
    }
    veyr.yaw = face(io); veyr.flinch = Math.max(0, (veyr.flinch || 0) - dt); veyr.pose = veyr.flinch > 0 ? 'flinch' : attackT < .5 ? 'cast' : 'idle';
    schedule(dt, io, ['lances', 'glyph', 'thralls', 'lances', 'glyph'], V.every);
    stepGlyphs(dt, io); stepLances(dt, io); stepThralls(dt, io);
    const near = i => Math.hypot(anchorAt[i].x - io.player.x, anchorAt[i].z - io.player.z);
    for (const i of anchorAt.map((_, i) => i).filter(i => !broken[i]).sort((x, y) => near(x) - near(y))) if (swingHits(io, anchorAt[i], V.seal.reach)) { strikeAnchor(i, 'sword', io); break; } // the nearest anchor takes the swing
    anchorAt.forEach((a, i) => {
      if (broken[i]) return;
      const hit = book.lancesAt(a, .8); if (hit.length) strikeAnchor(i, 'lance', io, hit.some(l => l.chaos)); // a split (Chaos) lance breaks it from across the gap
    });
  }
  function stepHollow(dt, io) {
    chaosInput(io); stepBound(dt, io);
    const p = io.player, d = Math.hypot(p.x - veyr.x, p.z - veyr.z);
    veyr.yaw = blade ? blade.yaw : face(io);
    if (openT > 0) { // he staggers after the great blade misses: strike now
      openT -= dt; veyr.pose = 'open';
      if (swingHits(io, { x: veyr.x, y: veyr.y + 1.2, z: veyr.z }, V.strike.reach)) {
        const dx = veyr.x - p.x, dz = veyr.z - p.z, dd = Math.hypot(dx, dz) || 1; if (dd < V.clashGap) { veyr.x = p.x + dx / dd * V.clashGap; veyr.z = p.z + dz / dd * V.clashGap; } // a blade's length apart for the close shots
        clearAttacks(); emit('clash'); veyr.yaw = face(io); go('clashShot'); return;
      }
      if (openT <= 0) { attackT = V.blade.rest; emit('recover'); }
      return;
    }
    const allCut = tethers.every(h => h <= 0);
    if (blade) {
      blade.t += dt; veyr.pose = blade.t < V.blade.windup ? 'stomp' : 'cast';
      if (!blade.done && blade.t >= V.blade.windup) {
        const dx = p.x - veyr.x, dz = p.z - veyr.z, along = dx * Math.sin(blade.yaw) + dz * Math.cos(blade.yaw), side = dx * Math.cos(blade.yaw) - dz * Math.sin(blade.yaw);
        if (along > -1 && along < V.blade.length && Math.abs(side) < V.blade.width / 2 && !io.invulnerable) { blade.done = 'hit'; damage(V.blade.damage, 'blade', io); }
        else if (blade.t >= V.blade.windup + V.blade.active) blade.done = 'miss';
        if (blade?.done) emit('bladeFall', { hit: blade.done === 'hit' }); // blade is null if that blow knocked the traveller out
      }
      if (blade?.done && blade.t >= V.blade.windup + V.blade.active) { if (blade.done === 'miss') { openT = V.blade.open; emit('open'); } else attackT = V.blade.rest; blade = null; }
      return;
    }
    if (d > 6 && !sweep) { veyr.x += (p.x - veyr.x) / d * 1.4 * dt; veyr.z += (p.z - veyr.z) / d * 1.4 * dt; veyr.pose = 'walk'; } else veyr.pose = sweep ? 'stomp' : 'idle';
    if (allCut) { if ((attackT -= dt) <= 0 && !sweep) { blade = { t: 0, yaw: face(io), done: null }; emit('greatBlade'); } }
    else if (!sweep) schedule(dt, io, ['sweep', 'lances', 'glyph'], V.hollowEvery);
    if (sweep) { // two chain arms turn once around him, at ankle height
      sweep.t += dt; const k = sweep.t - V.sweep.windup;
      if (k >= 0) {
        const a = sweep.a0 + k * V.sweep.turn, pa = Math.atan2(p.x - veyr.x, p.z - veyr.z);
        if (!io.invulnerable && io.feet - hollowFloor < .45 && d > V.sweep.inner && d < V.sweep.length && sweep.hit <= 0 && [a, a + Math.PI].some(x => Math.abs(angleDiff(pa, x)) < V.sweep.band + .4 / d)) { sweep.hit = .6; damage(V.sweep.damage, 'sweep', io); if (!sweep) return; } // knocked out: attacks cleared
        sweep.hit -= dt;
        if (k * V.sweep.turn >= Math.PI * 2) { sweep = null; attackT = 1; }
      }
    }
    stepGlyphs(dt, io); stepLances(dt, io);
    tethers.forEach((h, i) => {
      if (h <= 0 || !swingHits(io, tetherAt[i], V.tether.reach)) return;
      tethers[i]--; emit(tethers[i] ? 'tetherHit' : 'tetherCut', { index: i, ...tetherAt[i] });
      if (!tethers[i]) { hp -= V.tether.armor; if (tethers.every(x => x <= 0)) { clearAttacks(); attackT = 1.2; emit('allCut'); } }
    });
  }
  // Cinematic ends do every state change themselves, so skipping lands on the same state as watching.
  const ENDS = {
    intro: () => { go('ward'); emit('fight'); },
    monologue: () => { veyr.pose = 'cast'; go('chainShot'); say('spear'); },
    chainShot: () => { platformBroken = true; go('transform'); emit('toHollow', { spot: hollowEntry }); },
    transform: () => { voidForm = true; hp = 75; veyr = { x: C.x, y: hollowFloor, z: C.z - 3, yaw: 0, pose: 'idle' }; attackT = 2.5; attackN = 0; go('hollow'); emit('fight2'); },
    clashShot: () => { crownBroken = true; hp = 0; chaos = true; go('calm'); say('stop'); emit('calmPhase'); },
    ending: () => { voidForm = false; chaos = false; go('done'); emit('done'); },
  };
  const LENGTH = { intro: V.intro, monologue: V.monologue, chainShot: CHAIN_END, transform: V.transform, clashShot: V.clash, ending: V.ending };
  // When each cutscene speaks (stepCinematic's say cues): the clock holds before these, and before the end, for the voice.
  const LINE_AT = { intro: [1.2], monologue: [.3, 4.6, 9.4], transform: [V.rise.line, V.rise.flourish], clashShot: [V.fate.turn + .6, V.fate.crumble, V.fate.ash], ending: [5, 7] };
  function stepCinematic(prev) {
    const cross = m => prev < m && time >= m;
    if (phase === 'intro') { if (cross(.1)) emit('rumble'); if (cross(1.2)) say('intro'); }
    else if (phase === 'monologue') { if (cross(.3)) say('bind1'); if (cross(4.6)) say('bind2'); if (cross(9.4)) say('bind3'); }
    else if (phase === 'chainShot') { if (cross(.05)) emit('raise'); PORTAL_AT.forEach((m, i) => { if (cross(m)) emit('portal', { index: i }); }); if (cross(CONVERGE_AT)) emit('converge'); if (cross(HOLD_AT)) emit('suspend'); if (cross(IMPACT_AT)) emit('impact'); }
    else if (phase === 'transform') { const U = V.rise; if (cross(.05)) emit('knocked'); if (cross(U.pages)) emit('pages'); if (cross(U.up)) emit('rise'); if (cross(U.blade)) { voidForm = true; emit('voidBlade'); } if (cross(U.line)) say('void'); if (cross(U.flourish)) emit('flourish'); }
    else if (phase === 'clashShot') { if (cross(.4)) emit('colors'); if (cross(1.4)) emit('wisps'); if (cross(3)) emit('fracture'); if (cross(3.4)) { crownBroken = true; emit('crownBreak'); } const F = V.fate; if (cross(F.turn)) emit('turnChains'); if (cross(F.turn + .6)) say('mine'); if (cross(F.drain)) emit('drain'); if (cross(F.crumble)) { emit('crumble'); say('last'); } if (cross(F.ash)) emit('ash'); }
    else if (phase === 'ending') { if (cross(.1)) { voidForm = false; chaos = false; emit('calm'); } if (cross(4)) emit('sun'); if (cross(5)) say('warm'); if (cross(7)) say('accord'); }
    if (time >= LENGTH[phase]) ENDS[phase]();
  }
  const cinematicPhase = () => phase in LENGTH;
  function snapshot() {
    const fighting = ['ward', 'hollow', 'calm'].includes(phase);
    const bound = boundT > 0 ? (voidForm ? 'BOUND · SWING: THE VOID CUTS CHAINS' : 'BOUND · SWING TO STRUGGLE FREE') : '';
    const hint = bound || (phase === 'ward' ? (descendT >= 0 ? 'The ward is down. He comes for you: STRIKE HIM (LMB).'
      : `Break the Crown’s TRUE anchors (${3 - realLeft()}/3). Stand still in Calm and the Root Sigil traces them; decoys lash you. True anchors break only in Chaos (G): sword, or a split Flame Lance (1) across the gap. Free his thralls for charge.`)
      : phase === 'hollow' ? (openT > 0 ? 'HE IS OPEN: STRIKE HIM!' : blade ? 'THE GREAT BLADE: ROLL (F) OR GET OUT OF ITS LINE' : tethers.every(h => h <= 0) ? 'He gathers the Hollow into a blade. Dodge it, then strike.' : `Cut the Crown’s chains (${tethers.filter(h => h <= 0).length}/3). JUMP the chain sweep.`)
      : phase === 'calm' ? 'RETURN TO CALM (G). Every swing feeds the rift.' : '');
    return {
      phase, time, fighting, cinematic: cinematicPhase(), hp: Math.max(0, hp), maxHp: V.hp, playerHp, charge, chaos, hint, subtitle,
      veyr, perch, anchors: anchorAt.map((a, i) => ({ ...a, real: isReal(i), broken: broken[i] })), revealed: revealT > 0, fragments: fragmentAt,
      tethers: tetherAt.map((s, i) => ({ ...s, hp: tethers[i], cut: tethers[i] <= 0 })),
      glyphs: glyphs.map(g => ({ ...g, k: clamp01(g.t / V.glyph.windup) })), lances, thralls, freed,
      sweep: sweep && { ...sweep, angle: sweep.a0 + Math.max(0, sweep.t - V.sweep.windup) * V.sweep.turn, k: clamp01(sweep.t / V.sweep.windup) },
      blade: blade && { ...blade, k: clamp01(blade.t / V.blade.windup) }, open: openT > 0, descending: descendT >= 0, bound: boundT > 0,
      chainU: phase === 'chainShot' ? PORTAL_AT.map((_, i) => chainProgress(i, time)) : null, heroAt, voidForm, platformBroken, crownBroken, feed, floor: floorNow(),
      spells: book.snapshot(), spellsOn: phase === 'ward' && descendT < 0,
      timeScale: phase === 'chainShot' && time >= PORTAL_AT[0] && time < IMPACT_AT ? V.slow : phase === 'clashShot' && time >= V.clashSlow[0] && time < V.clashSlow[1] ? V.clashScale : 1,
    };
  }
  return {
    entry, hollowEntry, perch, fragmentAt, anchorAt, tetherAt, shotAt: SHOT_AT,
    get active() { return active; }, get phase() { return phase; }, get cinematic() { return active && cinematicPhase(); },
    get bound() { return active && boundT > 0; },
    get respawn() { return platformBroken ? hollowEntry : entry; },
    get runes() { const s = book.snapshot(); return { cooldown: s.cooldown, max: s.cooldownMax, chaos }; },
    get targets() {
      if (!active) return []; const v = { x: veyr.x, y: veyr.y + 1.2, z: veyr.z };
      return phase === 'ward' ? [...anchorAt.filter((_, i) => !broken[i]), ...thralls.map(t => ({ x: t.x, y: t.y + 1, z: t.z })), ...(descendT >= 0 ? [v] : [])]
        : phase === 'hollow' ? [...tetherAt.filter((_, i) => tethers[i] > 0), v] : [];
    },
    /** from: 'intro', or a dev jump-in: 'chainShot', 'hollow', 'clashShot'. */
    start(from = 'intro') {
      reset(); active = true; events = [];
      if (from === 'hollow' || from === 'clashShot') { platformBroken = true; ENDS.transform(); if (from === 'clashShot') tethers = tethers.map(() => 0); }
      if (from === 'chainShot') { broken = broken.map(() => true); veyr = { ...perch, yaw: 0, pose: 'cast' }; }
      go(from); if (from === 'chainShot') say('spear');
    },
    stop() { active = false; phase = 'idle'; },
    skip() { if (cinematicPhase()) time = LENGTH[phase]; },
    takeEvents() { const e = events; events = []; return e; },
    snapshot,
    /** io: { player, feet, grounded, chaosPress, invulnerable, swordHit, cast, hurt(from, o), onDown(spot) } */
    update(dt, io) {
      if (!active) return snapshot();
      const prev = time; time += cinematicPhase() ? hold.step(dt, time, nextAt(LINE_AT[phase], time, LENGTH[phase]), io.speaking) : dt;
      if ((subT -= dt) <= 0 && !io.speaking) subtitle = null; // stays while its voice plays
      if (chaos && phase !== 'calm' && (chaosT -= dt) <= 0) { chaos = false; emit('calm'); }
      if (cinematicPhase()) stepCinematic(prev);
      else if (phase === 'ward') stepWard(dt, io);
      else if (phase === 'hollow') stepHollow(dt, io);
      else if (phase === 'calm') {
        if (io.swordHit && io.swordHit.id !== lastSwing) { lastSwing = io.swordHit.id; feed = Math.min(1, feed + .2); emit('feed'); }
        if (io.chaosPress) { go('ending'); emit('return'); }
      }
      return snapshot();
    },
  };
}
