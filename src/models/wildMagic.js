// Open-world wind magic and the Grimoire Tower's five lost pages. Click throws a gale: it clears leaf piles, wakes a
// wind vent that lifts the traveller, and rings chimes. In chaos the gale is wider, farther and lifts twice as high.
// One page answers only to stillness. Pure logic, no Three.js; rendering/wildMagic.js draws it.
import { MOVEMENT } from './movementConfig.js';

export const GALE = {
  cooldown: 0.8, chaosAt: 0.65,
  calm: { range: 13, halfAngle: 0.6 }, chaos: { range: 22, halfAngle: 1.3 },
};
const GRAVITY = 25; // controllers/player.js
// Heights in metres above the vent. Both stay under MOVEMENT.maxFallDistance, so dropping back is never a "fall".
export const VENT = { reach: 1.9, awake: 7, calmLift: 5.5, chaosLift: 11, lowPage: 5, highPage: 10.6 };
export const CHIMES = { count: 3, radius: 5, window: 12 };
export const STILL = { near: 7, chaos: 0.15 }; // standing or sneaking (C) settles under this; walking does not
const TAKE = 1.7; // reach to a page, sideways and vertically
export const NOSE = 45; // how far the dog can smell a page

export const LOST_PAGES = {
  leaves: { title: 'THE FIRST GUST', text: 'The Accord’s first mage could not light a candle. She learned to move the air around it instead.' },
  low: { title: 'BREATH OF THE TOWER', text: 'Under the plaza the old wind still turns. Wake it gently and it will carry you.' },
  high: { title: 'THE WILD UPDRAFT', text: 'Calm air lifts a leaf. Wild air lifts a mountain. The Triad only ever wrote down the second half.' },
  chimes: { title: 'THREE NOTES', text: 'One note for the living, one for the lost, one for whoever is listening. Ring them in one breath.' },
  still: { title: 'WHAT THE QUIET KEEPS', text: 'I hid this where no one running could ever see it. If you are reading, you stopped. Thank you.' },
};
export const PAGE_COUNT = Object.keys(LOST_PAGES).length;

// Deterministic spots on ground that chaos does not move, clear of everything already there.
// blocked(x, z): a landmark, path or collider stands there. Falls back to the steadiest ground if the seed is hilly.
const RINGS = { leaves: [17, 32], vent: [28, 48], chimes: [34, 58], still: [44, 72] };
const APART = 15;
export function placeWild(world, blocked = () => false) {
  const sites = {}, taken = [];
  const shift = (x, z) => Math.max(...[[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].map(([dx, dz]) =>
    Math.abs(world.heightAt(x + dx, z + dz, 0.95) - world.heightAt(x + dx, z + dz, 0.06))));
  Object.entries(RINGS).forEach(([id, [near, far]], ring) => {
    let best = null;
    for (let i = 0; i < 160 && (!best || best.shift > 0.1); i++) {
      const angle = world.hash(i + ring * 211, 1733) * Math.PI * 2, r = near + world.hash(1741, i + ring * 211) * (far - near);
      const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
      if (blocked(x, z) || taken.some(s => Math.hypot(s.x - x, s.z - z) < APART)) continue;
      const found = { x, z, shift: shift(x, z) };
      if (!best || found.shift < best.shift) best = found;
    }
    if (!best) return; // nowhere at all: this secret sits the seed out
    taken.push(best); sites[id] = { x: best.x, z: best.z };
  });
  if (sites.chimes) sites.chimes.posts = Array.from({ length: CHIMES.count }, (_, i) => {
    const a = i / CHIMES.count * Math.PI * 2 + 0.4;
    return { x: sites.chimes.x + Math.cos(a) * CHIMES.radius, z: sites.chimes.z + Math.sin(a) * CHIMES.radius };
  });
  return sites;
}

/** groundAt(x, z): the drawn ground. */
export function createWildMagic({ sites, groundAt }) {
  const pages = Object.keys(LOST_PAGES).filter(id => sites[id === 'low' || id === 'high' ? 'vent' : id]);
  const siteOf = id => sites[id === 'low' || id === 'high' ? 'vent' : id];
  let found, cleared, rung, awake, wild, cooldown, time, stillness, footing;
  function reset() {
    found = new Set(); cleared = false; rung = new Map(); awake = 0; wild = false; cooldown = 0; time = 0; stillness = 0; footing = 1;
  }
  reset();
  const lift = { leaves: 0.9, low: VENT.lowPage, high: VENT.highPage, chimes: 1.3, still: 1.3 };
  const near = (p, q, r) => Math.hypot(p.x - q.x, p.z - q.z) < r;
  const chimesDone = () => rung.size === CHIMES.count;
  const revealed = id => id === 'leaves' ? cleared : id === 'chimes' ? chimesDone() : id === 'still' ? stillness >= 1 : true;

  const model = {
    sites, total: pages.length,
    get found() { return found.size; },
    get complete() { return found.size === pages.length; },
    has: id => found.has(id),
    get cleared() { return cleared; },
    get ventAwake() { return awake; }, get ventWild() { return wild; },
    isRung: i => rung.has(i),
    get stillness() { return stillness; },
    get ready() { return cooldown <= 0; },
    /** Pages to draw: { id, x, y, z, show 0..1 }. */
    get pages() {
      return pages.filter(id => !found.has(id)).map(id => {
        const s = siteOf(id);
        return { id, x: s.x, y: groundAt(s.x, s.z) + lift[id], z: s.z, show: id === 'still' ? stillness : revealed(id) ? 1 : 0 };
      });
    },
    /** Throw a gale from `from` toward the camera yaw. Null while it recovers, else what it touched. */
    cast(from, yaw, chaos) {
      if (cooldown > 0) return null;
      cooldown = GALE.cooldown;
      const strong = chaos >= GALE.chaosAt, { range, halfAngle } = strong ? GALE.chaos : GALE.calm, hit = [];
      const inGale = p => {
        const dx = p.x - from.x, dz = p.z - from.z, d = Math.hypot(dx, dz);
        if (d > range) return false;
        return d < 2.5 || (dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) / d > Math.cos(halfAngle); // underfoot always counts
      };
      if (sites.leaves && !cleared && inGale(sites.leaves)) { cleared = true; hit.push('leaves'); }
      if (sites.vent && inGale(sites.vent)) { awake = VENT.awake; wild = strong; hit.push('vent'); }
      sites.chimes?.posts.forEach((post, i) => {
        if (!inGale(post)) return;
        hit.push(`chime-${i}`);
        if (!chimesDone()) rung.set(i, time);
      });
      return { strong, range, hit };
    },
    /** Returns { lift, taken }: an upward speed to give the traveller this frame (or 0), and a page id just picked up (or null). */
    update(dt, player, chaos) {
      time += dt; cooldown = Math.max(0, cooldown - dt); awake = Math.max(0, awake - dt);
      if (!chimesDone()) for (const [i, at] of rung) if (time - at > CHIMES.window) rung.delete(i);
      const p = player.position, feet = p.y - MOVEMENT.eyeHeight;
      const quiet = sites.still && near(p, sites.still, STILL.near) && chaos < STILL.chaos;
      stillness = Math.min(1, Math.max(0, stillness + (quiet ? dt / 1.5 : -dt * 2)));
      let up = 0, taken = null;
      // A moment on the ground between lifts: relaunched on the landing frame, the fall recovery would count one endless fall.
      footing = player.grounded ? footing + dt : 0;
      if (awake > 0 && footing > 0.2 && near(p, sites.vent, VENT.reach) && Math.abs(feet - groundAt(p.x, p.z)) < 0.5)
        up = Math.sqrt(2 * GRAVITY * (wild ? VENT.chaosLift : VENT.calmLift));
      for (const page of model.pages) {
        if (page.show < 1 || !near(p, page, TAKE) || Math.abs(feet + 1 - page.y) > TAKE) continue;
        found.add(page.id); taken = page.id; break;
      }
      return { lift: up, taken };
    },
    /** The nearest place with a page left that the dog can smell, or null. */
    scent(p) {
      let best = null, bestD = NOSE;
      for (const id of pages) {
        if (found.has(id)) continue;
        const s = siteOf(id), d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d < bestD) { best = s; bestD = d; }
      }
      return best;
    },
    /** What to do at the place the traveller stands in, or null. */
    hint(p, chaos) {
      if (sites.leaves && !found.has('leaves') && near(p, sites.leaves, 9)) return cleared ? null : 'CLICK · BLOW THE LEAVES AWAY';
      if (sites.vent && near(p, sites.vent, 9) && !(found.has('low') && found.has('high'))) {
        if (awake > 0) return 'STEP INTO THE WIND';
        if (!found.has('low')) return 'CLICK · WAKE THE WIND IN THE STONE RING';
        return chaos >= GALE.chaosAt ? 'CLICK · THE WIND IS WILD NOW' : 'ONE PAGE FLOATS HIGHER · ONLY A GALE THROWN IN CHAOS REACHES IT';
      }
      if (sites.chimes && !found.has('chimes') && !chimesDone() && near(p, sites.chimes, 11))
        return `CLICK · RING ALL THREE CHIMES IN ONE BREATH · ${rung.size}/${CHIMES.count}`;
      if (sites.still && !found.has('still') && stillness < 1 && near(p, sites.still, STILL.near + 2))
        return chaos < STILL.chaos ? 'SOMETHING IS APPEARING · STAY STILL' : 'SOMETHING HIDES FROM MOVEMENT · STAND STILL BY THE STONES';
      return null;
    },
    snapshot: () => ({ found: [...found] }),
    restore(saved) {
      reset();
      for (const id of saved.found) if (pages.includes(id)) found.add(id);
      cleared = found.has('leaves');
      if (found.has('chimes')) for (let i = 0; i < CHIMES.count; i++) rung.set(i, 0);
    },
    reset,
  };
  return model;
}
