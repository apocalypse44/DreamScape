// Clover's buildings, laid by masonry.js: the Rootkeeper Archive, the growth shrines on the root landings, the upper
// terrace's gate, and the vines that hang off every cliff. Collision stays in models/cloverCampaign.js and
// cloverArchiveProps.js: what is drawn here stands where those say.
import { createMason, PAINT } from './masonry.js';
import { windowOn } from './diamondMasonry.js';
import { bakeLight } from './spadeInterior.js';

const TAU = Math.PI * 2, GREEN = [.28, .85, .34], AMBER = [1.9, 1.15, .3], FLAME = [2.4, 1, .25];
const BOOKS = [PAINT.cover, PAINT.teal, PAINT.leaf, PAINT.timber, PAINT.gold, PAINT.shutter, PAINT.pine, PAINT.copper, PAINT.page];
const both = (m, g) => (x, y, z, yaw, fn) => m.at(x, y, z, yaw, () => g.at(x, y, z, yaw, fn));

/** One hanging or climbing leaf, facing +z. */
const leaf = (m, x, y, z, s) => { const k = .55 + m.rnd() * .7; m.at(x, y, z, (m.rnd() - .5) * 1.2, () => m.quad([0, -s, .06], [s * .62, 0, 0], [0, s * .5, .02], [-s * .62, 0, 0], PAINT.leaf, [k * 1.2, k, k * .6, k]), (m.rnd() - .5) * 1.4); };
/** Ivy over a wall facing +z: thick at the foot of the patch, thinning upward. */
function creeper(m, x, w, h, leaves, z = .12) { for (let i = 0; i < leaves; i++) { const t = Math.pow(m.rnd(), 1.5); leaf(m, x + (m.rnd() - .5) * w * (1 - t * .6), .15 + t * h, z + m.rnd() * .12, .17 + m.rnd() * .14); } }
/** A four-leaf clover in stained glass, about 2r across. */
function glassClover(g, x, y, z, r, rgb = AMBER) {
  const lobe = [[0, .76], [.26, 1], [.56, .95], [.72, .6]]; // half a heart-shaped leaf: angle from its middle, distance
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const q = ([t, d]) => { const a = i * TAU / 4 + TAU / 8 + s * t; return [x + Math.sin(a) * d * r, y + Math.cos(a) * d * r, z]; }, p = q(lobe[k]), n = q(lobe[k + 1]);
    g.tri(q([0, .07]), ...(s > 0 ? [n, p] : [p, n]), rgb, [.7, 1.1, 1.1]);
  }
}
const pane = (m, g, x) => { windowOn(m, g, x, 2.7, 1.7, 3.2, { rgb: GREEN, trim: PAINT.marbleTrim }); glassClover(g, x, 4.6, .19, .62); };

/** A bookcase w wide and h tall, its back on z = 0. */
function bookcase(m, w, h) {
  m.box(0, 0, .02, w, h, .06, PAINT.woodDark, 1, .7); m.box(0, 0, .3, w + .1, .22, .62, PAINT.wood); m.box(0, h, .32, w + .24, .2, .7, PAINT.wood); m.box(0, h + .2, .3, w + .1, .07, .6, PAINT.gold);
  for (const x of [-w / 2, -w / 6, w / 6, w / 2]) m.box(x, .22, .28, .12, h - .22, .54, PAINT.wood);
  const rows = Math.round(h / .62), H = (h - .22) / rows;
  for (let r = 0; r < rows; r++) {
    const y = .22 + r * H; if (r) m.box(0, y - .05, .28, w, .06, .5, PAINT.wood);
    for (let x = -w / 2 + .1; x < w / 2 - .16;) {
      const b = .07 + m.rnd() * .09, t = H * (.6 + m.rnd() * .25), k = .7 + m.rnd() * .6, rgb = BOOKS[Math.floor(m.rnd() * BOOKS.length)], z = .4 + m.rnd() * .08;
      if (m.rnd() < .07) { x += b * 2.5; continue; }
      m.quad([x, y + .02, z], [x + b - .01, y + .02, z], [x + b - .01, y + t, z], [x, y + t, z], rgb, [k * .6, k * .6, k, k]); m.quad([x, y + t, z], [x + b - .01, y + t, z], [x + b - .01, y + t, z - .3], [x, y + t, z - .3], PAINT.page, [.8, .8, .4, .4]); x += b;
    }
  }
}
export const ARCHIVE_SHELVES = [ // local to the hall: x or -x wall, centre z, width
  { wall: 1, z: -3.05, w: 4.4 }, { wall: 1, z: 1.75, w: 4.4 }, { wall: 1, z: 6.55, w: 4.4 }, { wall: -1, z: -6.4, w: 4.4 }];

/**
 * The library: x across, z along the ridge, floor at y = 0, centred on the hall. Doors: a walk-in at the north end of
 * the east wall and the road's door in the west wall. outside: { solid, light }; inside: unlit, lamplight baked in.
 */
export function rootkeeperArchive({ w, d, h, doorHeight, east, west }) {
  const tint = (x, y, z, c) => { const k = Math.max(0, 1 - y / 2.6) * .55; c[0] += (PAINT.moss[0] - c[0]) * k * .7; c[1] += (PAINT.moss[1] - c[1]) * k * .6; c[2] += (PAINT.moss[2] - c[2]) * k * .7; }; // moss creeps up the foot
  const m = createMason({ seed: 47, tint }), g = createMason({ seed: 47 }), X = w / 2 + .3, Z = d / 2 + .3, rise = 5.2;
  const doorOn = { 1: [-east[1], -east[0]], 3: west }, WALL = PAINT.marble, panes = [-4, 0, 4];
  m.sides(2 * X, 2 * Z, (fw, side) => {
    const D = doorOn[side], F = fw / 2, spans = D ? [[-F, D[0], 0], [D[1], F, 0], [D[0], D[1], doorHeight]] : [[-F, F, 0]];
    for (const [p, q, y] of spans) m.quad([p, y, .01], [q, y, .01], [q, h + .3, .01], [p, h + .3, .01], PAINT.mortar, [.8, .8, .8, .8]);
    m.ashlar(fw, h + .3, 1.2, .62, { rgb: WALL, plain: true, relief: .1, skip: (x0, y0, x1) => D && x1 > D[0] && x0 < D[1] && y0 < doorHeight });
    m.flush(() => {
      for (const [p, q, y] of spans) if (!y) { m.box((p + q) / 2, 0, .1, q - p, 1.1, .2, PAINT.sage); m.box((p + q) / 2, 1.1, .1, q - p, .14, .26, PAINT.sageTrim); }
      m.box(0, h - .3, .1, fw + .2, .3, .24, PAINT.timber); m.box(0, h - .38, .08, fw + .1, .08, .2, PAINT.gold); m.box(0, h, .16, fw + .3, .3, .36, PAINT.wood);
      for (const x of side % 2 ? side === 1 ? [-F, -4.2] : [-F, -5.4, 6.4, F] : [-F, -2, 2, F]) { m.box(x, 0, .24, .8, h * .6, .6, PAINT.sage); m.box(x, h * .6, .22, .9, .14, .64, PAINT.sageTrim); m.box(x, h * .6 + .14, .14, .66, 1, .42, PAINT.sage, .4); }
      if (D) { // jambs and a timber hood, shallow enough for the name board above
        for (const s of [0, 1]) m.box(D[s] + (s ? .3 : -.3), 0, -.12, .72, doorHeight, .86, PAINT.sageTrim);
        m.box((D[0] + D[1]) / 2, doorHeight - .02, -.12, D[1] - D[0] + 1.3, .42, .84, PAINT.wood); m.box((D[0] + D[1]) / 2, doorHeight + .4, -.1, D[1] - D[0] + 1.4, .08, .82, PAINT.gold);
      }
    });
    if (!(side % 2)) g.sides(2 * X, 2 * Z, () => panes.forEach(x => pane(m, g, x)), [side]);
    for (const [x, cw, ch, n] of side === 0 ? [[-6.6, 2.4, 6, 120], [6.7, 2, 4.4, 80]] : side === 1 ? [[-9.4, 1.8, 5.2, 90], [-2.6, 1.5, 2.4, 45]] : side === 2 ? [[6.6, 2.4, 5.4, 110], [-6.4, 1.8, 3.4, 60]] : [[-8, 3, 5.6, 120], [8.4, 2.4, 3.2, 70]]) creeper(m, x, cw, ch, n);
  });
  for (const [z, turn] of [[-Z, Math.PI], [Z, 0]]) both(m, g)(0, h + .3, z, turn, () => { // timbered gables, a clover rose window
    m.tri([-X, 0, .02], [X, 0, .02], [0, rise, .02], PAINT.stucco, [.9, .9, .65]);
    for (const s of [-1, 1]) for (const x of [2.4, 4.4, 6.4]) m.box(s * x, 0, .07, .24, (X - x) / X * rise - .15, .14, PAINT.wood);
    for (const s of [-1, 1]) m.at(s * 6.9, .05, .06, 0, () => m.box(0, 0, 0, .2, 2.2, .12, PAINT.wood), s * .95);
    m.box(0, 0, .08, 2 * X, .22, .16, PAINT.wood); m.box(0, 3.25, .07, (rise - 3.25) / rise * 2 * X, .2, .14, PAINT.wood);
    for (let i = 0; i < 16; i++) { const p = i / 16 * TAU, q = p + TAU / 16, c = (a, r, zz) => [Math.sin(a) * r, 1.62 + Math.cos(a) * r, zz]; m.quad(c(q, 1.05, .2), c(q, 1.4, .2), c(p, 1.4, .2), c(p, 1.05, .2), i % 2 ? PAINT.marbleTrim : PAINT.sageTrim); g.tri([0, 1.62, .12], c(q, 1.1, .12), c(p, 1.1, .12), GREEN, [1.1, .6, .6]); }
  });
  const EX = X + .85, EZ = Z + .75, y0 = h - .05, top = h + rise + .5, bend = t => y0 + (top - y0) * (t * .88 + t * t * .12);
  for (const s of [-1, 1]) {
    m.slope((p, t) => [s * EX * (1 - t), bend(t), s * (EZ - p * 2 * EZ)], 13, 24, { rgb: PAINT.emerald });
    m.quad([s * EX, y0 - .06, -s * EZ], [s * EX, y0 - .06, s * EZ], [0, top - .12, s * EZ], [0, top - .12, -s * EZ], PAINT.timber, [.5, .5, .4, .4]);
    const turn = Math.atan2(top - y0, EX), len = Math.hypot(top - y0, EX) + .2; for (const z of [-EZ, EZ]) m.at(s * EX / 2, (y0 + top) / 2 - .2, z, 0, () => m.box(0, 0, 0, len, .34, .16, PAINT.wood), -s * turn);
    for (let i = 0; i < 70; i++) { const t = Math.pow(m.rnd(), 2) * .5, z = -EZ + Math.pow(m.rnd(), 1.4) * EZ * .9; m.at(s * EX * (1 - t), bend(t) + .16, s * z, s * Math.PI / 2, () => leaf(m, 0, 0, 0, .26)); } // moss and ivy over a corner
  }
  for (let i = 0; i < 16; i++) m.box(0, top - .05, -EZ + (i + .5) * EZ / 8, .5, .26, EZ / 8 - .04, PAINT.sageTrim, .6);

  // Inside
  const n = createMason({ seed: 59 }), f = createMason({ seed: 59 }), IX = w / 2 - .3, IZ = d / 2 - .3, inDoor = { 1: [-west[1], -west[0]], 3: [east[0], east[1]] };
  const lamps = [{ x: 0, y: 4.9, z: 0, rgb: [5.2, 3.3, 1.6], reach: 17 }, ...[-1, 1].flatMap(s => panes.map(x => ({ x, y: 4.2, z: s * (IZ - 1.4), rgb: [1.1, 2, .95], reach: 9 }))), ...[-1, 1].flatMap(s => [-6.5, 6.5].map(z => ({ x: s * 5.5, y: 4.4, z, rgb: [2, 1.15, .5], reach: 8 })))];
  for (const [yaw, W, D, side] of [[Math.PI, 2 * IX, IZ, 0], [0, 2 * IX, IZ, 2], [Math.PI / 2, 2 * IZ, IX, 1], [-Math.PI / 2, 2 * IZ, IX, 3]]) both(n, f)(0, 0, 0, yaw, () => both(n, f)(0, 0, -D, 0, () => {
    const O = inDoor[side], F = W / 2, spans = O ? [[-F, O[0], 0], [O[1], F, 0], [O[0], O[1], doorHeight]].filter(s => s[1] - s[0] > .05) : [[-F, F, 0]];
    for (const [p, q, y] of spans) {
      const L = q - p, x = (p + q) / 2; for (let a = y; a < h; a += 1.3) n.quad([p, a, -.02], [q, a, -.02], [q, Math.min(h, a + 1.3), -.02], [p, Math.min(h, a + 1.3), -.02], PAINT.mortar);
      if (y) continue;
      for (let i = 0, k = Math.max(1, Math.round(L / .9)); i < k; i++) { const c = p + (i + .5) * L / k, b = L / k; n.box(c, 0, .05, b, 1.3, .06, PAINT.wood, 1, .8); n.quad([c - b / 2 + .1, .28, .085], [c + b / 2 - .1, .28, .085], [c + b / 2 - .1, 1.12, .085], [c - b / 2 + .1, 1.12, .085], PAINT.sage, [.8, .8, 1.05, 1.05]); }
      n.box(x, 1.3, .08, L, .12, .2, PAINT.wood); n.box(x, 1.42, .06, L, .04, .14, PAINT.gold);
    }
    n.ashlar(W, h, 1.1, .6, { rgb: PAINT.marble, plain: true, relief: .05, skip: (x0, y0, x1) => O && x1 > O[0] && x0 < O[1] && y0 < doorHeight });
    if (O) { for (const s of [0, 1]) if (Math.abs(O[s]) < F - .1) n.box(O[s] + (s ? .4 : -.4), 0, .04, .8, doorHeight, .2, PAINT.sageTrim); n.box((O[0] + O[1]) / 2, doorHeight, .05, Math.min(O[1] - O[0] + 1.8, 2 * F), .5, .24, PAINT.wood); }
    n.box(0, h - .45, .14, W, .45, .34, PAINT.wood); n.box(0, h - .53, .1, W, .09, .24, PAINT.gold);
    if (!(side % 2)) for (const x of panes) pane(n, f, x);
    if (side === 0) n.at(5.3, 0, .1, 0, () => bookcase(n, 4.6, 2.4)); // beside Iven, under the window
    for (const s of ARCHIVE_SHELVES) if ((side === 3 && s.wall > 0) || (side === 1 && s.wall < 0)) n.at(s.wall > 0 ? s.z : -s.z, 0, .1, 0, () => bookcase(n, s.w, 3.7));
  }));
  n.quad([-IX, .012, IZ], [IX, .012, IZ], [IX, .012, -IZ], [-IX, .012, -IZ], PAINT.gold, [.55, .55, .55, .55]);
  for (let i = 0; i < 13; i++) for (let j = 0; j < 17; j++) { const x0 = -IX + i * 2 * IX / 13, x1 = x0 + 2 * IX / 13, z0 = -IZ + j * 2 * IZ / 17, z1 = z0 + 2 * IZ / 17, k = .85 + n.rnd() * .22, e = .015; n.quad([x0 + e, .024, z1 - e], [x1 - e, .024, z1 - e], [x1 - e, .024, z0 + e], [x0 + e, .024, z0 + e], (i + j) % 2 ? PAINT.marbleTrim : PAINT.sage, [k, k, k, k]); }
  for (let i = 0; i < 18; i++) { const x = -IX + i * IX / 9, k = .7 + n.rnd() * .35; for (let j = 0; j < 5; j++) n.quad([x + .015, h, -IZ + j * IZ / 2.5], [x + IX / 9 - .015, h, -IZ + j * IZ / 2.5], [x + IX / 9 - .015, h, -IZ + (j + 1) * IZ / 2.5], [x + .015, h, -IZ + (j + 1) * IZ / 2.5], PAINT.timber, [k, k, k, k]); }
  n.quad([-IX, h + .01, -IZ], [IX, h + .01, -IZ], [IX, h + .01, IZ], [-IX, h + .01, IZ], PAINT.woodDark, [.5, .5, .5, .5]);
  for (const z of [-7.4, -2.6, 2.6, 7.4]) { n.box(0, h - .7, z, 2 * IX, .44, .42, PAINT.wood); for (const s of [-1, 1]) n.at(s * (IX - .15), h - 2, z, 0, () => n.box(0, 0, 0, .24, 1.9, .24, PAINT.wood), s * .8); }
  for (const s of [-1, 1]) for (const z of [-6.5, 6.5]) both(n, f)(s * 5.5, 0, z, 0, () => { n.box(0, h - 1.7, 0, .04, 1.2, .04, PAINT.iron); n.band(h - 2, h - 1.7, .2, .06, 6, PAINT.gold); f.band(h - 2.4, h - 2, .1, .17, 6, FLAME, .8, 1); });
  return { outside: { solid: m.geometry(), light: g.geometry() }, inside: { solid: bakeLight(n.geometry(), lamps, [.36, .34, .27]), light: f.geometry() } };
}

function pillar(m, height, r = .33) {
  m.box(0, -.15, 0, .95, .4, .95, PAINT.sage, .94); m.band(.25, .45, r + .14, r + .05, 10, PAINT.marbleTrim);
  const drums = Math.round(height / .85), H = (height - .45) / drums; for (let i = 0; i < drums; i++) { const k = .86 + m.rnd() * .26; m.band(.45 + i * H + .02, .45 + (i + 1) * H, r, r - .02, 10, PAINT.marble, k * .8, k * 1.12); }
  m.band(.4, height, r - .03, r - .045, 10, PAINT.mortar);
  m.band(height - .06, height + .06, r + .05, r + .05, 10, PAINT.gold); m.band(height + .06, height + .22, r + .02, r + .16, 10, PAINT.marbleTrim); m.box(0, height + .22, 0, .92, .16, .92, PAINT.marbleTrim);
  for (let i = 0, n = 26 + Math.floor(m.rnd() * 22), a = m.rnd() * TAU; i < n; i++) { const t = i / n; m.onWall(a + t * 5 + (m.rnd() - .5), r + .06, .2 + t * height * .85, () => leaf(m, 0, 0, 0, .15)); }
}
/** Everything carved on the root landings: pillars, arches over the road, planters round the blocking stones, the dials' pedestals. */
export function growthShrines({ pillars, archPillars, arches, span, planters, pedestals }) {
  const m = createMason({ seed: 73 });
  for (const p of pillars) m.at(p.x, p.floor, p.z, 0, () => pillar(m, 3.2));
  for (const p of archPillars) m.at(p.x, p.floor, p.z, 0, () => pillar(m, 4.1));
  for (const a of arches) m.at(a.x, a.floor + 4.46, a.z, Math.atan2(-a.dx, -a.dz), () => {
    const n = 13, R0 = span - .3, R1 = span + .3, z = .28;
    for (let i = 0; i < n; i++) { // voussoirs, every third one gilded
      const p = i / n * Math.PI + .003, q = (i + 1) / n * Math.PI - .003, c = (t, r, s) => [Math.cos(t) * r, Math.sin(t) * r, s * z], rgb = i % 3 === 0 ? PAINT.sageTrim : PAINT.marble, k = .85 + m.rnd() * .28;
      for (const s of [1, -1]) { const f = [c(p, R0, s), c(p, R1, s), c(q, R1, s), c(q, R0, s)]; m.quad(...(s > 0 ? f : f.reverse()), rgb, [k * .85, k * 1.1, k * 1.1, k * .85]); }
      m.quad(c(p, R1, 1), c(p, R1, -1), c(q, R1, -1), c(q, R1, 1), rgb, [k, k, k, k]); m.quad(c(p, R0, -1), c(p, R0, 1), c(q, R0, 1), c(q, R0, -1), rgb, [k * .55, k * .55, k * .55, k * .55]);
    }
    m.at(0, span - .5, 0, 0, () => m.box(0, 0, 0, .7, 1.1, .74, PAINT.marbleTrim, 1.2));
    for (const s of [-1, 1]) for (let i = 0; i < 46; i++) { const t = Math.pow(m.rnd(), .8) * 1.25, r = span + .32 + (m.rnd() - .3) * .15, x = Math.cos(t) * r * s; m.at(x, Math.sin(t) * r, 0, m.rnd() < .5 ? 0 : Math.PI, () => leaf(m, 0, -m.rnd() * .35, .3, .2)); }
  });
  for (const p of planters) m.at(p.x, p.floor, p.z, 0, () => { m.roundWall({ y0: 0, y1: .5, courses: 2, around: 22, radius: () => p.radius - .06, rgb: PAINT.sage, plain: true, relief: .05 }); m.band(.02, .5, p.radius - .1, p.radius - .1, 24, PAINT.mortar); m.band(.5, .62, p.radius, p.radius, 24, PAINT.marbleTrim); m.disc(.62, p.radius - .3, p.radius, 24, PAINT.marbleTrim); });
  for (const p of pedestals) m.at(p.x, p.floor, p.z, 0, () => { m.band(0, .14, .86, .86, 8, PAINT.sage); m.disc(.14, .6, .86, 8, PAINT.sage); m.band(.14, .42, .72, .58, 8, PAINT.marble); m.band(.42, .55, .68, .68, 8, PAINT.gold); m.disc(.55, 0, .68, 8, PAINT.marbleTrim); });
  return m.geometry();
}

/** The upper terrace's gate: two piers 7 m apart under a carved beam, standing on y = 0. */
export function terraceGate() {
  const m = createMason({ seed: 83 });
  for (const s of [-1, 1]) m.at(s * 3.5, 0, 0, 0, () => {
    m.box(0, 0, 0, 1.3, .5, 1.3, PAINT.sage); m.box(0, .5, 0, .92, 3.1, .92, PAINT.mortar); m.at(0, .5, 0, 0, () => m.sides(.96, .96, w => m.ashlar(w, 3.1, .5, .44, { rgb: PAINT.sage, plain: true })));
    m.box(0, 3.6, 0, 1.25, .2, 1.25, PAINT.sageTrim); m.sides(1, 1, () => creeper(m, 0, .9, 3.4, 26, .05));
  });
  m.box(0, 3.8, 0, 8.6, .5, .8, PAINT.wood); m.box(0, 4.3, 0, 9.4, .22, 1.2, PAINT.sageTrim, 1.03); m.box(0, 4.52, 0, 9.7, .26, 1.4, PAINT.emerald, .9);
  for (const z of [-.42, .42]) m.box(0, 4.0, z, 7.6, .08, .06, PAINT.gold); m.sides(8.6, .8, w => { if (w > 2) for (let i = 0; i < 60; i++) leaf(m, (m.rnd() - .5) * w, 3.95 - Math.pow(m.rnd(), 2) * 1.1, .12, .18); });
  return m.geometry();
}

/** Vines hanging off cliff tops. ledges: { x, z, top, bottom, outline? | width, depth }; the lips droop over the edge. */
export function hangingVines(ledges) {
  const m = createMason({ seed: 97 });
  for (const p of ledges) {
    const w = p.width / 2, d = p.depth / 2, edge = p.outline || [[-w, -d], [w, -d], [w, d], [-w, d]];
    edge.forEach((a, i) => {
      const b = edge[(i + 1) % edge.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; if (nx * (a[0] + b[0]) + nz * (a[1] + b[1]) < 0) { nx = -nx; nz = -nz; }
      for (let s = m.rnd() * 2; s < L; s += 1.1 + m.rnd() * 2.4) {
        const long = Math.min(p.top - p.bottom - 3, .8 + Math.pow(m.rnd(), 2) * 4.5), t = s / L, x = p.x + a[0] + (b[0] - a[0]) * t + nx * .34, z = p.z + a[1] + (b[1] - a[1]) * t + nz * .34;
        m.at(x, p.top - .25, z, Math.atan2(nx, nz), () => { for (let y = 0; y < long; y += .34) leaf(m, Math.sin(y * 1.7 + s) * .16 + (m.rnd() - .5) * .2 * (1 - y / long), -y, .1, .3 - .14 * y / long); });
      }
    });
  }
  return m.geometry();
}
