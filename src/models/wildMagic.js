// Open-world wind magic and the seventeen lost pages: five around the Grimoire Tower and three in each kingdom. Click
// throws a gale. In chaos it is wider, farther and lifts twice as high, which some secrets need and others cannot stand.
// Pure logic, no Three.js; rendering/wildMagic.js draws it.
import { MOVEMENT } from './movementConfig.js';

export const GALE = {
  cooldown: 0.8, chaosAt: 0.65,
  calm: { range: 13, halfAngle: 0.6 }, chaos: { range: 22, halfAngle: 1.3 },
};
const GRAVITY = 25; // controllers/player.js
// Heights in metres above the vent. Both stay under MOVEMENT.maxFallDistance, so dropping back is never a "fall".
export const VENT = { reach: 1.9, awake: 7, calmLift: 5.5, chaosLift: 11, lowPage: 5, highPage: 10.6 };
export const BELLS = { count: 3, radius: 5, window: 12 };
export const STILL = { near: 7, chaos: 0.15 }; // standing or sneaking (C) settles under this; walking does not
export const SEEDS = { drift: 4.5 };           // seconds the dandelion's seeds fly to where the page is
export const VANE = { steps: 6, start: 3 };    // sixths of a turn; 0 points at the crystal. Calm turns it one, chaos two
const TAKE = 1.7;  // reach to a page, sideways and vertically
const LEVEL = 7;   // a gale or hint only counts on the same floor: not from a castle hall or the Sky Garden overhead
export const NOSE = 45; // how far the dog can smell a page around the Tower
export const LEAN = 95; // how far the wind leans toward a page in the kingdoms, where the dog does not go

export const REGIONS = { hub: 'THE TOWER', clover: 'CLOVER', heart: 'HEART', diamond: 'DIAMOND', spade: 'SPADE' };
const REGION_OF = { hub: 'hub', trees: 'clover', crystals: 'heart', pillars: 'diamond', wisps: 'spade' }; // world biome kinds
export const regionOf = biomeKind => REGION_OF[biomeKind];

// Places. radius: clear ground it needs around it. thing: what a pile hides the page under.
export const SITES = {
  leaves: { region: 'hub', kind: 'pile', thing: 'LEAVES' },
  vent: { region: 'hub', kind: 'vent' },
  chimes: { region: 'hub', kind: 'bells', radius: BELLS.radius },
  still: { region: 'hub', kind: 'still' },
  dandelion: { region: 'clover', kind: 'seeds' },
  thermal: { region: 'clover', kind: 'vent' },
  mushrooms: { region: 'clover', kind: 'still' },
  urns: { region: 'heart', kind: 'urns', radius: BELLS.radius },
  petals: { region: 'heart', kind: 'pile', thing: 'ROSE PETALS' },
  vigil: { region: 'heart', kind: 'still' },
  vane: { region: 'diamond', kind: 'vane', radius: 8 },
  sand: { region: 'diamond', kind: 'pile', thing: 'SAND' },
  shaft: { region: 'diamond', kind: 'vent' },
  bells: { region: 'spade', kind: 'bells', ordered: true, radius: BELLS.radius },
  ash: { region: 'spade', kind: 'pile', thing: 'ASH' },
  grave: { region: 'spade', kind: 'still' },
};
// Pages. site defaults to the page's own id; high: floats where only a chaos gale lifts you.
export const LOST_PAGES = {
  leaves: { title: 'THE FIRST GUST', text: 'The Accord’s first mage could not light a candle. She learned to move the air around it instead.' },
  low: { site: 'vent', title: 'BREATH OF THE TOWER', text: 'Under the plaza the old wind still turns. Wake it gently and it will carry you.' },
  high: { site: 'vent', high: true, title: 'THE WILD UPDRAFT', text: 'Calm air lifts a leaf. Wild air lifts a mountain. The Triad only ever wrote down the second half.' },
  chimes: { title: 'THREE NOTES', text: 'One note for the living, one for the lost, one for whoever is listening. Ring them in one breath.' },
  still: { title: 'WHAT THE QUIET KEEPS', text: 'I hid this where no one running could ever see it. If you are reading, you stopped. Thank you.' },
  dandelion: { title: 'A WISH, IN PIECES', text: 'Clover children blow a dandelion and run after it. The wish is not in the flower. It is in the running.' },
  thermal: { high: true, title: 'ABOVE THE CANOPY', text: 'The roots remember the ground. Nobody asked the trees what they remember. From up here, you could.' },
  mushrooms: { title: 'THE ROOTKEEPER’S NAP', text: 'Iven says he was listening to the soil. He was asleep. The soil did not mind.' },
  urns: { title: 'THE LAST WARM NIGHT', text: 'When the water stopped, Tidewell lit fires so the springs could find their way home. A soft breath keeps them.' },
  petals: { title: 'ROSA’S FIRST GARDEN', text: 'She planted roses in a dry canal. Everyone laughed. Then everyone brought water.' },
  vigil: { title: 'THE QUEEN’S PAUSE', text: 'Elowen stood here before she walked to the reef. She was not brave yet. She was waiting to be.' },
  vane: { title: 'WHERE THE LIGHT POINTS', text: 'A prism has no light of its own. It only decides where the light goes next.' },
  sand: { title: 'MINER’S TALLY', text: 'Forty days, forty marks, and one drawing of a door with nobody guarding it.' },
  shaft: { high: true, title: 'THE VIEW FROM NOWHERE', text: 'From the citadel you see the workers as dots. From here you see the citadel as one too.' },
  bells: { title: 'SHORT, MIDDLE, TALL', text: 'The youngest sings first, so no one can sing over her. That is how Spade kept its names.' },
  ash: { title: 'UNDER THE BLACK SNOW', text: 'Neris swept this step every morning after the Severing. Then one day she wrote on it instead.' },
  grave: { title: 'NOBODY’S STONE', text: 'We buried no one here. We only needed one place where Morcant’s watchers would lower their voices.' },
};
const siteId = id => LOST_PAGES[id].site ?? id;

// Rings of metres round the Tower for its own places (kingdoms use areas: see kingdomAreas in wildAreas.js).
const RINGS = { leaves: [17, 32], vent: [28, 48], chimes: [34, 58], still: [44, 72] };
const APART = 15, TRIES = 220;
/**
 * Deterministic spots on ground that chaos does not move, clear of everything already there.
 * blocked(x, z, radius): something stands within radius of there. areas: { region: (a, b) => {x, z} } maps two numbers
 * in 0..1 onto a kingdom's ground. Falls back to the steadiest ground if the seed is hilly.
 */
export function placeWild(world, blocked = () => false, areas = {}) {
  const sites = {}, taken = [];
  // How far the ground moves in chaos, and how far it tilts under the place.
  const shift = (x, z, tilt) => {
    const calm = [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].map(([dx, dz]) => [world.heightAt(x + dx, z + dz, 0.06), world.heightAt(x + dx, z + dz, 0.95)]);
    return Math.max(...calm.map(([a, b]) => Math.abs(b - a)), tilt ? Math.max(...calm.map(([a]) => Math.abs(a - calm[0][0]))) - 0.4 : 0);
  };
  Object.entries(SITES).forEach(([id, spec], index) => {
    const ring = RINGS[id], area = areas[spec.region], clear = spec.radius ?? 0;
    if (!ring && !area) return;
    let best = null;
    for (let i = 0; i < TRIES && (!best || best.shift > 0.1); i++) {
      const a = world.hash(i + index * 211, 1733), b = world.hash(1741, i + index * 211);
      const { x, z } = ring ? { x: Math.cos(a * Math.PI * 2) * (ring[0] + b * (ring[1] - ring[0])), z: Math.sin(a * Math.PI * 2) * (ring[0] + b * (ring[1] - ring[0])) } : area(a, b);
      if (blocked(x, z, clear) || taken.some(s => Math.hypot(s.x - x, s.z - z) < APART)) continue;
      const found = { x, z, shift: shift(x, z, !ring) };
      if (!best || found.shift < best.shift) best = found;
    }
    if (!best) return; // nowhere at all: this secret sits the seed out
    taken.push(best);
    const site = sites[id] = { x: best.x, z: best.z };
    if (spec.kind === 'bells' || spec.kind === 'urns') site.posts = Array.from({ length: BELLS.count }, (_, i) => {
      const a = i / BELLS.count * Math.PI * 2 + 0.4;
      return { x: site.x + Math.cos(a) * BELLS.radius, z: site.z + Math.sin(a) * BELLS.radius };
    });
    if (spec.kind === 'vane') { const a = world.hash(index, 97) * Math.PI * 2; site.angle = a; site.crystal = { x: site.x + Math.sin(a) * 6, z: site.z + Math.cos(a) * 6 }; }
    if (spec.kind === 'seeds') { // the seeds come down on the farthest clear, level ground within 28 m
      let land = null;
      for (let r = 28; r >= 12 && !land; r -= 4) for (let k = 0; k < 16 && !land; k++) {
        const x = site.x + Math.cos(k * Math.PI / 8) * r, z = site.z + Math.sin(k * Math.PI / 8) * r;
        if (!blocked(x, z, 0) && shift(x, z, true) < 0.6) land = { x, z };
      }
      site.land = land ?? { x: site.x, z: site.z }; taken.push(site.land);
    }
  });
  return sites;
}

/** groundAt(x, z): the drawn ground. */
export function createWildMagic({ sites, groundAt }) {
  const pages = Object.keys(LOST_PAGES).filter(id => sites[siteId(id)]);
  const specOf = id => SITES[siteId(id)];
  let found, places, cooldown, time, footing;
  // Per place: open (its page shows), awake/wild (vents), rung/lit (bells and urns), step (vane), t (seeds), still (0..1).
  const fresh = () => Object.fromEntries(Object.keys(sites).map(id => [id, { open: false, awake: 0, wild: false, rung: new Map(), step: VANE.start, t: -1, still: 0 }]));
  function reset() { found = new Set(); places = fresh(); cooldown = 0; time = 0; footing = 1; }
  reset();
  const near = (p, q, r) => Math.hypot(p.x - q.x, p.z - q.z) < r;
  const level = (p, q) => Math.abs((p.y ?? groundAt(q.x, q.z) + MOVEMENT.eyeHeight) - MOVEMENT.eyeHeight - groundAt(q.x, q.z)) < LEVEL;
  // Where a page is: the seeds' landing place, the vane's crystal, else the place itself.
  const spot = id => { const site = sites[siteId(id)]; return site.land ?? site.crystal ?? site; };
  const rise = id => specOf(id).kind === 'vent' ? LOST_PAGES[id].high ? VENT.highPage : VENT.lowPage : specOf(id).kind === 'pile' ? 0.9 : 1.3;
  const show = id => { const kind = specOf(id).kind; return kind === 'vent' ? 1 : kind === 'still' ? places[id].still : places[id].open ? 1 : 0; };
  const inRegion = region => pages.filter(id => specOf(id).region === region);
  /** Nearest place with a page left, of the given regions, within reach. */
  function nearest(p, reach, wanted) {
    let best = null, bestD = reach;
    for (const id of pages) {
      if (found.has(id) || !wanted(specOf(id).region)) continue;
      const s = places[siteId(id)].open ? spot(id) : sites[siteId(id)], d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < bestD) { best = s; bestD = d; }
    }
    return best;
  }

  const model = {
    sites, total: pages.length,
    get found() { return found.size; },
    get complete() { return found.size === pages.length; },
    get ready() { return cooldown <= 0; },
    has: id => found.has(id),
    /** { found, total, complete } for 'hub' | 'clover' | 'heart' | 'diamond' | 'spade'. */
    region(name) { const ids = inRegion(name), got = ids.filter(id => found.has(id)).length; return { found: got, total: ids.length, complete: ids.length > 0 && got === ids.length }; },
    place: id => places[id],
    /** Pages to draw: { id, x, y, z, show 0..1 }. */
    get pages() {
      return pages.filter(id => !found.has(id)).map(id => { const s = spot(id); return { id, x: s.x, y: groundAt(s.x, s.z) + rise(id), z: s.z, show: show(id) }; });
    },
    /** Throw a gale from `from` toward the camera yaw. Null while it recovers, else { strong, range, hit: [{ site, kind, post?, snuffed? }] }. */
    cast(from, yaw, chaos) {
      if (cooldown > 0) return null;
      cooldown = GALE.cooldown;
      const strong = chaos >= GALE.chaosAt, { range, halfAngle } = strong ? GALE.chaos : GALE.calm, hit = [];
      const inGale = p => {
        const dx = p.x - from.x, dz = p.z - from.z, d = Math.hypot(dx, dz);
        if (d > range || !level(from, p)) return false;
        return d < 2.5 || (dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) / d > Math.cos(halfAngle); // underfoot always counts
      };
      for (const [id, site] of Object.entries(sites)) {
        const { kind, ordered } = SITES[id], place = places[id];
        if (site.posts) {
          const struck = site.posts.map((post, i) => i).filter(i => inGale(site.posts[i]));
          // One blast over several ordered bells rings them shortest first: a chaos gale from the right side can do it.
          for (const post of struck) {
            hit.push({ site: id, kind, post, snuffed: kind === 'urns' && strong });
            if (place.open) continue;
            if (kind === 'urns' && strong) place.rung.delete(post);
            else if (ordered && post !== place.rung.size && !place.rung.has(post)) place.rung.clear(); // out of turn: all fall silent
            else if (!ordered || !place.rung.has(post)) place.rung.set(post, time);
          }
          if (place.rung.size === site.posts.length) place.open = true;
          continue;
        }
        if (!inGale(site) || kind === 'still') continue;
        if (kind === 'pile') { if (place.open) continue; place.open = true; }
        if (kind === 'vent') { place.awake = VENT.awake; place.wild = strong; }
        if (kind === 'seeds') { if (place.t >= 0) continue; place.t = 0; }
        if (kind === 'vane') { if (place.open) continue; place.step = (place.step + (strong ? 2 : 1)) % VANE.steps; place.open = place.step === 0; }
        hit.push({ site: id, kind });
      }
      return { strong, range, hit };
    },
    /** Returns { lift, taken }: an upward speed to give the traveller this frame (or 0), and a page id just picked up (or null). */
    update(dt, player, chaos) {
      time += dt; cooldown = Math.max(0, cooldown - dt);
      const p = player.position, feet = p.y - MOVEMENT.eyeHeight;
      let up = 0, taken = null;
      // A moment on the ground between lifts: relaunched on the landing frame, the fall recovery would count one endless fall.
      footing = player.grounded ? footing + dt : 0;
      for (const [id, site] of Object.entries(sites)) {
        const place = places[id], { kind } = SITES[id];
        if (kind === 'bells' && !place.open) for (const [i, at] of place.rung) if (time - at > BELLS.window) place.rung.delete(i);
        if (kind === 'seeds' && place.t >= 0 && !place.open) { place.t += dt / SEEDS.drift; if (place.t >= 1) place.open = true; }
        if (kind === 'still') {
          const quiet = chaos < STILL.chaos && near(p, site, STILL.near) && level(p, site);
          place.still = Math.min(1, Math.max(0, place.still + (quiet ? dt / 1.5 : -dt * 2)));
        }
        if (kind === 'vent') {
          place.awake = Math.max(0, place.awake - dt);
          if (place.awake > 0 && footing > 0.2 && near(p, site, VENT.reach) && Math.abs(feet - groundAt(p.x, p.z)) < 0.5)
            up = Math.sqrt(2 * GRAVITY * (place.wild ? VENT.chaosLift : VENT.calmLift));
        }
      }
      for (const page of model.pages) {
        if (page.show < 1 || !near(p, page, TAKE) || Math.abs(feet + 1 - page.y) > TAKE) continue;
        found.add(page.id); taken = page.id; break;
      }
      return { lift: up, taken };
    },
    /** The nearest page the dog can smell (around the Tower), or null. */
    scent: p => nearest(p, NOSE, region => region === 'hub'),
    /** Where the wind leans in a kingdom, or null. Not on arrival: within 10 m the place speaks for itself. */
    lean(p) { const s = nearest(p, LEAN, region => region !== 'hub'); return s && !near(p, s, 10) ? s : null; },
    /** What to do at the place the traveller stands in, or null. */
    hint(p, chaos) {
      const left = id => pages.includes(id) && !found.has(id), wildNow = chaos >= GALE.chaosAt;
      for (const [id, site] of Object.entries(sites)) {
        const { kind, thing, ordered } = SITES[id], place = places[id], reach = site.posts ? 11 : 9;
        if (!near(p, site, reach) || !level(p, site)) continue;
        if (kind === 'vent') {
          const low = pages.find(page => siteId(page) === id && !LOST_PAGES[page].high), high = pages.find(page => siteId(page) === id && LOST_PAGES[page].high);
          if (!left(low) && !left(high)) continue;
          if (place.awake > 0) return left(low) || place.wild ? 'STEP INTO THE WIND' : 'TOO GENTLE TO REACH THE PAGE · THROW ONE IN CHAOS';
          if (left(low)) return 'CLICK · WAKE THE WIND IN THE STONE RING';
          return wildNow ? 'CLICK · THE WIND IS WILD NOW' : 'A PAGE FLOATS HIGH ABOVE · ONLY A GALE THROWN IN CHAOS REACHES IT';
        }
        if (!left(id)) continue;
        if (kind === 'still') {
          if (place.still >= 1 || !near(p, site, STILL.near + 2)) continue;
          return chaos < STILL.chaos ? 'SOMETHING IS APPEARING · STAY STILL' : 'SOMETHING HIDES FROM MOVEMENT · STAND STILL BY THE STONES';
        }
        if (place.open) continue;
        if (kind === 'pile') return `CLICK · BLOW THE ${thing} AWAY`;
        if (kind === 'seeds') return place.t < 0 ? 'CLICK · BLOW THE DANDELION CLOCK' : 'FOLLOW THE SEEDS';
        if (kind === 'vane') return 'CLICK · SPIN THE VANE UNTIL ITS LIGHT MEETS THE CRYSTAL · CHAOS SPINS IT TWICE AS FAR';
        if (kind === 'urns') return wildNow ? 'TOO WILD · A CHAOS GALE BLOWS THE FIRES OUT' : `CLICK · FEED ALL THREE FIRES WITH A CALM GALE · ${place.rung.size}/${site.posts.length}`;
        if (ordered) return `CLICK · RING THE BELLS, SHORTEST FIRST · ${place.rung.size}/${site.posts.length}`;
        return `CLICK · RING ALL THREE CHIMES IN ONE BREATH · ${place.rung.size}/${site.posts.length}`;
      }
      return null;
    },
    snapshot: () => ({ found: [...found] }),
    /** Pages found stay found, and the places that gave them stay as they were left. */
    restore(saved) {
      reset();
      for (const id of saved.found) if (pages.includes(id)) found.add(id);
      for (const [id, site] of Object.entries(sites)) {
        if (!found.has(id) || SITES[id].kind === 'vent') continue;
        const place = places[id];
        place.open = true; place.step = 0; if (SITES[id].kind === 'seeds') place.t = 1;
        site.posts?.forEach((_, i) => place.rung.set(i, 0));
      }
    },
    reset,
  };
  return model;
}
