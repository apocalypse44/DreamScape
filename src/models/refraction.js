// The grimoire's four spells for the finale, with Page V, Refraction (GRIMOIRE_SPELLS_PLAN.md): in Chaos every spell
// splits like light through a prism. Flame Lance fires three, Tide Ward hurls spears back, Stone Wall grows spikes,
// Gale pulls instead of pushing. Pure simulation, shared by the Triad rematch and Veyr's ward (models/triadRematch.js,
// models/veyrFight.js); the encounters ask it questions (does this wall cut that line? does the ward catch this?).
export const SPELLBOOK = {
  wind: { cooldown: 1.2, range: 8, arc: 1.7, pull: 10 },
  flame: { cooldown: .8, speed: 26, life: 1.3, radius: .7, spread: .2 },
  tide: { cooldown: 4, last: 2.5, lastChaos: 4, radius: 1.7 },
  earth: { cooldown: 6, ahead: 3.4, width: 4.4, last: 6 },
};
const B = SPELLBOOK;
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
// 2D segment intersection: does p1-p2 cross q1-q2?
export function crosses(p1, p2, q1, q2) {
  const d = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
  return d(p1, p2, q1) * d(p1, p2, q2) < 0 && d(q1, q2, p1) * d(q1, q2, p2) < 0;
}

export function createSpellBook() {
  let lances, walls, ward, wardChaos, gale, cooldown;
  const reset = () => { lances = []; walls = []; ward = 0; wardChaos = false; gale = null; cooldown = { wind: 0, flame: 0, tide: 0, earth: 0 }; };
  reset();
  const wallEnds = w => [{ x: w.x - Math.cos(w.yaw) * w.half, z: w.z + Math.sin(w.yaw) * w.half }, { x: w.x + Math.cos(w.yaw) * w.half, z: w.z - Math.sin(w.yaw) * w.half }];
  return {
    reset,
    /** c: { rune, from, aim, facing } from the lab's cast; p: the traveller's eye position. Returns true when cast. */
    cast(c, chaos, p, emit) {
      if (!c) return false;
      if (cooldown[c.rune] > 0) { emit('cooling', { rune: c.rune }); return false; }
      const spell = B[c.rune]; cooldown[c.rune] = spell.cooldown; emit('cast', { rune: c.rune, chaos });
      if (chaos) emit('refract', { rune: c.rune });
      if (c.rune === 'flame') {
        const dx = c.aim.x - c.from.x, dy = c.aim.y - c.from.y, dz = c.aim.z - c.from.z, d = Math.hypot(dx, dy, dz) || 1, yaw = Math.atan2(dx, dz), flat = Math.hypot(dx, dz) / d;
        for (const off of chaos ? [-spell.spread, 0, spell.spread] : [0]) // Refraction: the lance splits into three
          lances.push({ x: c.from.x, y: c.from.y, z: c.from.z, vx: Math.sin(yaw + off) * flat * spell.speed, vy: dy / d * spell.speed, vz: Math.cos(yaw + off) * flat * spell.speed, life: spell.life, chaos });
      } else if (c.rune === 'tide') { ward = chaos ? spell.lastChaos : spell.last; wardChaos = chaos; }
      else if (c.rune === 'earth') walls = [{ x: p.x + Math.sin(c.facing) * spell.ahead, z: p.z + Math.cos(c.facing) * spell.ahead, yaw: c.facing, half: spell.width / 2 * (chaos ? 1.5 : 1), t: spell.last, spikes: chaos }];
      else gale = { x: p.x, z: p.z, yaw: c.facing, t: 0, pull: chaos }; // Refraction: Gale pulls
      return true;
    },
    step(dt) {
      for (const k in cooldown) cooldown[k] = Math.max(0, cooldown[k] - dt);
      ward = Math.max(0, ward - dt); walls = walls.filter(w => (w.t -= dt) > 0);
      if (gale && (gale.t += dt) > .45) gale = null;
      lances = lances.filter(l => { l.x += l.vx * dt; l.y += l.vy * dt; l.z += l.vz * dt; return (l.life -= dt) > 0; });
    },
    /** Lances that reach a target this step are spent; returns them. */
    lancesAt(t, radius = 1) { const hit = lances.filter(l => Math.hypot(l.x - t.x, l.y - t.y, l.z - t.z) < radius + B.flame.radius); if (hit.length) lances = lances.filter(l => !hit.includes(l)); return hit; },
    /** Is spot inside this step's gale fan? 'pull' (Chaos) or 'push', else null. */
    galeAt(spot) {
      if (!gale || gale.t > dt0) return null; const dx = spot.x - gale.x, dz = spot.z - gale.z;
      return Math.hypot(dx, dz) < B.wind.range && Math.abs(angleDiff(Math.atan2(dx, dz), gale.yaw)) < B.wind.arc / 2 ? (gale.pull ? 'pull' : 'push') : null;
    },
    /** The first wall standing across a line on the ground, or null. */
    wallAcross(from, to) { return walls.find(w => { const [a, b] = wallEnds(w); return crosses(from, to, a, b); }) || null; },
    /** A spear reaching the traveller: 'reflect' with a Chaos ward, 'catch' with a Calm one, else null. */
    wardCatch() { return ward > 0 ? (wardChaos ? 'reflect' : 'catch') : null; },
    /** A Chaos Gale cast this very moment (it pulls). */
    get freshPull() { return Boolean(gale && gale.pull && gale.t <= dt0); },
    get chaosWard() { return ward > 0 && wardChaos; },
    snapshot() { return { lances, walls: walls.map(w => ({ ...w, ends: wallEnds(w) })), ward, wardChaos, gale, cooldown: { ...cooldown }, cooldownMax: { wind: B.wind.cooldown, flame: B.flame.cooldown, tide: B.tide.cooldown, earth: B.earth.cooldown } }; },
  };
}
const dt0 = .05; // a gale acts during its first moments only
