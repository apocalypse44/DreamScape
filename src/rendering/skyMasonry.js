// The Sky Garden's stonework, laid by masonry.js: the Clover Sanctum on the island, the four springs, and the great
// fountain of Heavenly Falls below. Collision stays in models/skyIsland.js and the files that place these.
import { createMason, PAINT } from './masonry.js';
import { royalTower, windowOn } from './diamondMasonry.js';

const TAU = Math.PI * 2, GREEN = [.28, .85, .34], LAMP = [2.2, 1.25, .4];
const both = (m, g) => (x, y, z, yaw, fn) => m.at(x, y, z, yaw, () => g.at(x, y, z, yaw, fn));
const done = (m, g) => ({ solid: m.geometry(), light: g.triangles ? g.geometry() : null });
const leaf = (m, x, y, z, s) => { const k = .55 + m.rnd() * .7; m.at(x, y, z, (m.rnd() - .5) * 1.2, () => m.quad([0, -s, .06], [s * .62, 0, 0], [0, s * .5, .02], [-s * .62, 0, 0], PAINT.leaf, [k * 1.2, k, k * .6, k]), (m.rnd() - .5) * 1.4); };
/** A curved bar through points [out, up] in the plane of +x and y, w wide and t thick. */
function rib(m, pts, w, t, rgb) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l * t, ny = -(b[0] - a[0]) / l * t, z = w / 2, k = .8 + i * .08;
    const A = s => [a[0], a[1], s * z], B = s => [b[0], b[1], s * z], C = s => [b[0] + nx, b[1] + ny, s * z], D = s => [a[0] + nx, a[1] + ny, s * z], c = [k, k, k, k];
    m.quad(D(-1), C(-1), C(1), D(1), rgb, [k * 1.2, k * 1.2, k * 1.2, k * 1.2]); m.quad(A(1), B(1), B(-1), A(-1), rgb, [.5, .5, .5, .5]); m.quad(D(1), C(1), B(1), A(1), rgb, c); m.quad(A(-1), B(-1), C(-1), D(-1), rgb, c);
  }
}
const inward = (m, y0, y1, r, sides, rgb, k0 = .7, k1 = .9) => m.band(y1, y0, r, r, sides, rgb, k1, k0); // a band seen from inside

/** Six columns 4.8 m out round the crystal; their feet are at the sanctum's floor. The first stands toward +x. */
export const SANCTUM_COLUMNS = Array.from({ length: 6 }, (_, i) => [Math.cos(i * TAU / 6) * 4.8, Math.sin(i * TAU / 6) * 4.8]);
/** The Clover Sanctum, its grand stair toward +z. rails: { x, z, width, depth } on the terrace; stair: { z, width, depth }. The terrace top is y = rise. */
export function skySanctum({ size, rise, rails, stair }) {
  const m = createMason({ seed: 113 }), g = createMason({ seed: 113 }), half = size / 2;
  m.sides(size, size, (w, side) => {
    m.quad([-half, 0, -.03], [half, 0, -.03], [half, rise, -.03], [-half, rise, -.03], PAINT.marbleDark, [.5, .5, .6, .6]);
    m.ashlar(w, rise - .3, 1.2, .6, { rgb: PAINT.marble, plain: true, relief: .05 });
    m.flush(() => {
      m.box(0, 0, .14, w, .75, .34, PAINT.sage); m.box(0, .75, .1, w, .12, .3, PAINT.sageTrim); m.box(0, rise - .5, .08, w, .16, .24, PAINT.gold); m.box(0, rise - .34, .16, w + .5, .32, .4, PAINT.marbleTrim);
      for (const x of side ? [-3, 0, 3] : [-3.1, 3.1]) { m.box(x, .87, .1, .55, rise - 1.37, .28, PAINT.marbleTrim); m.box(x, rise - .68, .12, .75, .18, .34, PAINT.gold); }
    });
    if (side) both(m, g)(0, 0, 0, 0, () => g.sides(size, size, () => { for (const x of [-1.5, 1.5]) windowOn(m, g, x, 1.15, .95, 1.75, { rgb: GREEN }); }, [side]));
    for (let i = 0; i < 46; i++) { const x = (m.rnd() < .5 ? -1 : 1) * (4.6 - Math.pow(m.rnd(), 1.4) * 2.4); leaf(m, x, .2 + Math.pow(m.rnd(), 1.4) * 3.2, .2 + m.rnd() * .12, .2); }
  });
  // The floor: rings of cream and sage round the crystal, filled out to the square.
  m.quad([-half, rise - .03, half], [half, rise - .03, half], [half, rise - .03, -half], [-half, rise - .03, -half], PAINT.marbleDark, [.5, .5, .5, .5]);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const s = size / 12, x = -half + i * s, z = -half + j * s, k = .66 + m.rnd() * .2; m.quad([x + .02, rise - .012, z + s - .02], [x + s - .02, rise - .012, z + s - .02], [x + s - .02, rise - .012, z + .02], [x + .02, rise - .012, z + .02], (i + j) % 2 ? PAINT.marble : PAINT.sageTrim, [k, k, k, k]); }
  for (const r of rails) { // balustrade: turned posts under a gilded rail
    const along = r.width > r.depth, L = along ? r.width : r.depth, n = Math.round(L / .62);
    m.at(r.x, rise, r.z, along ? 0 : Math.PI / 2, () => {
      m.box(0, 0, 0, L, .14, .3, PAINT.marbleTrim); m.box(0, .92, 0, L, .12, .3, PAINT.marbleTrim); m.box(0, 1.04, 0, L, .06, .2, PAINT.gold);
      for (let i = 0; i <= n; i++) { const x = -L / 2 + i * L / n, end = i === 0 || i === n; if (end) m.box(x, 0, 0, .34, 1.2, .34, PAINT.marbleTrim); else { m.at(x, 0, 0, 0, () => { m.band(.14, .42, .06, .12, 6, PAINT.marble); m.band(.42, .92, .12, .05, 6, PAINT.marble); }); } }
    });
  }
  for (const x of [-half, half]) for (const z of [-half, half]) both(m, g)(x, 0, z, 0, () => royalTower(m, g, 1.2, 12.4, 6.6, { windows: [6.6, 9.4], tile: PAINT.emerald, detail: 1.15 }));
  // The open dome over the crystal: columns, an entablature and gilded ribs meeting under a lantern.
  both(m, g)(0, rise, 0, 0, () => {
    for (const [x, z] of SANCTUM_COLUMNS) m.at(x, 0, z, 0, () => {
      m.box(0, 0, 0, .8, .22, .8, PAINT.sage); m.band(.22, .42, .36, .28, 10, PAINT.marbleTrim); m.band(.42, 5.7, .24, .2, 10, PAINT.marble, .75, 1.1); m.band(5.5, 5.62, .26, .26, 10, PAINT.gold); m.band(5.7, 6, .22, .38, 10, PAINT.marbleTrim); m.box(0, 6, 0, .84, .16, .84, PAINT.marbleTrim);
      for (let i = 0, a = m.rnd() * TAU; i < 26; i++) { const t = i / 26; m.onWall(a + t * 6, .27, .4 + t * 4.6, () => leaf(m, 0, 0, 0, .13)); }
    });
    m.at(0, 0, 0, TAU / 12, () => {
      m.band(6.16, 6.75, 5.1, 5.1, 6, PAINT.marble); inward(m, 6.16, 6.75, 4.5, 6, PAINT.marble); m.disc(6.16, 4.5, 5.1, 6, PAINT.marbleTrim, false); m.band(6.75, 6.92, 5.25, 5.25, 6, PAINT.gold); m.disc(6.92, 4.3, 5.25, 6, PAINT.gold); m.disc(6.75, 5.1, 5.25, 6, PAINT.gold, false); inward(m, 6.75, 6.92, 4.3, 6, PAINT.gold);
      for (let i = 0; i < 6; i++) m.at(0, 0, 0, i * TAU / 6 + TAU / 4, () => rib(m, Array.from({ length: 8 }, (_, k) => { const a = k / 7 * TAU / 4; return [.45 + Math.cos(a) * 4.2, 6.9 + Math.sin(a) * 2.6]; }), .26, .24, PAINT.gold));
      for (const [y, r] of [[8.2, 4.12]]) { m.band(y, y + .14, r + .14, r + .08, 6, PAINT.emerald); inward(m, y, y + .14, r, 6, PAINT.emerald); m.disc(y + .14, r, r + .1, 6, PAINT.emerald); }
      m.band(9.35, 9.7, .62, .62, 8, PAINT.marbleTrim); m.disc(9.35, 0, .62, 8, PAINT.gold, false); m.band(9.7, 10.4, .62, .05, 8, PAINT.emerald);
    });
    m.band(0, .3, 2.25, 2.1, 12, PAINT.sage); m.disc(.3, 1.6, 2.1, 12, PAINT.sageTrim); m.band(.3, .62, 1.75, 1.6, 12, PAINT.marbleTrim); m.band(.62, .72, 1.68, 1.68, 12, PAINT.gold); m.disc(.72, 0, 1.68, 12, PAINT.emerald);
  });
  // The grand stair: sixteen real steps between carved cheeks.
  m.at(0, 0, stair.z, 0, () => {
    const n = 16, D = stair.depth / n, H = rise / n;
    for (let i = 0; i < n; i++) { const z = stair.depth / 2 - (i + .5) * D, y = (i + .5) * H; m.box(0, 0, z, stair.width - .1, y, D, i % 2 ? PAINT.marble : PAINT.marbleTrim, 1, .82 + m.rnd() * .1); m.quad([-stair.width / 2 + .1, y - .05, z + D / 2 + .012], [stair.width / 2 - .1, y - .05, z + D / 2 + .012], [stair.width / 2 - .1, y + .005, z + D / 2 + .012], [-stair.width / 2 + .1, y + .005, z + D / 2 + .012], PAINT.gold); }
    const pitch = Math.atan2(rise, stair.depth), L = Math.hypot(rise, stair.depth);
    for (const s of [-1, 1]) {
      const x = s * (stair.width / 2 - .07);
      for (let i = 0; i <= 14; i++) { const z = stair.depth / 2 - i / 14 * stair.depth, y = i / 14 * rise; m.box(x, y - .3, z, .16, 1.25, .16, PAINT.marble); }
      m.at(x, rise / 2 + .98, 0, 0, () => { m.box(0, 0, 0, .3, .12, L, PAINT.marbleTrim); m.box(0, .12, 0, .2, .06, L, PAINT.gold); }, 0, pitch);
      const o = x + s * .12, q = (y0, y1) => s > 0 ? [[o, 0, 5], [o, 0, -5], [o, y1, -5], [o, y0, 5]] : [[o, 0, -5], [o, 0, 5], [o, y0, 5], [o, y1, -5]]; m.quad(...q(.1, rise + .1), PAINT.sage, [.6, .6, 1, 1]);
      m.at(s * (stair.width / 2 + .15), 0, stair.depth / 2 + .2, 0, () => { m.box(0, 0, 0, .8, 1.3, .8, PAINT.marble); m.box(0, 1.3, 0, .95, .14, .95, PAINT.gold); m.band(1.44, 2.1, .12, .42, 8, PAINT.marbleTrim); m.disc(2.1, 0, .42, 8, PAINT.moss); for (let i = 0; i < 26; i++) { const a = m.rnd() * TAU; m.onWall(a, .15 + m.rnd() * .35, 2.15 + m.rnd() * .4, () => leaf(m, 0, 0, 0, .2)); } });
    }
  });
  return done(m, g);
}

/** Crystals and roots under the island, seen from the fountain. radius: the island's; y = 0 is its grass, down to -depth. */
export function islandRoots(radius, depth) {
  const m = createMason({ seed: 127 }), g = createMason({ seed: 127 });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, t = m.rnd(), r = radius * (.62 - t * .45), y = -depth * (.5 + t * .42), n = 2 + Math.floor(m.rnd() * 3);
    g.at(Math.sin(a) * r, y, Math.cos(a) * r, a, () => { for (let k = 0; k < n; k++) { const l = 1.6 + g.rnd() * 3, w = .28 + g.rnd() * .3; g.at((k - 1) * .6, .6, 0, 0, () => { g.band(-l * .7, 0, w, w * .7, 5, k % 2 ? [.12, .75, .7] : [.2, .95, .6], 1.1, .45); g.band(-l, -l * .7, .01, w, 5, k % 2 ? [.12, .75, .7] : [.2, .95, .6], 1.5, 1.1); }, (g.rnd() - .5) * .7); } });
  }
  for (let i = 0; i < 40; i++) { const a = i * 1.7, r = radius * (.35 + m.rnd() * .5), y = -depth * (.95 - r / radius * .8), l = 2 + m.rnd() * 5; m.at(Math.sin(a) * r, y, Math.cos(a) * r, a, () => m.band(-l, 0, .02, .1 + m.rnd() * .1, 4, PAINT.timber, .5, .7)); }
  return done(m, g);
}

/** A spring: a round basin at the origin and a channel that widens from it to the rim, `run` metres toward +z. */
export function springBasin(run, mouth) {
  const m = createMason({ seed: 131 }), g = createMason({ seed: 131 });
  m.roundWall({ y0: 0, y1: .62, courses: 2, around: 12, radius: () => 1.4, rgb: PAINT.marble, relief: .06, skip: (a, lo) => lo > .2 && Math.cos(a) > .9 }); m.band(0, .6, 1.33, 1.33, 16, PAINT.marbleDark, .5, .7);
  for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * TAU; if (Math.cos(a) < .9) m.onWall(a, 1.3, .62, () => m.box(0, 0, 0, .56, .16, .42, i % 4 ? PAINT.marbleTrim : PAINT.gold)); }
  inward(m, .1, .62, 1.12, 16, PAINT.marbleDark); m.disc(.08, 0, 1.15, 16, PAINT.teal, true, .6);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const t = (i + .5) / 5, x = s * (.55 + (mouth / 2 - .55) * t * t + .2), z = 1.3 + t * (run - 1.3); m.box(x, -.2, z, .42, .46, (run - 1.3) / 5 - .05, i % 2 ? PAINT.marble : PAINT.marbleTrim, .9); }
  for (const s of [-1, 1]) m.at(s * (mouth / 2 + .35), 0, run - .2, 0, () => { m.box(0, -.4, 0, .8, 1.3, .8, PAINT.marble); m.box(0, .9, 0, .95, .14, .95, PAINT.gold); m.box(0, 1.04, 0, .7, .6, .7, PAINT.marbleTrim, .1); for (let i = 0; i < 12; i++) leaf(m, (m.rnd() - .5) * .7, m.rnd() * .8, .45, .15); });
  return m.geometry();
}

function lamp(m, g) {
  m.box(0, 0, 0, .7, .3, .7, PAINT.marbleDark, .9); m.box(0, .3, 0, .46, .3, .46, PAINT.marbleTrim); m.band(.6, 2.7, .11, .07, 6, PAINT.iron); m.band(1.5, 1.6, .14, .14, 6, PAINT.gold); m.box(0, 2.7, 0, .5, .1, .5, PAINT.gold);
  for (const x of [-.18, .18]) for (const z of [-.18, .18]) m.box(x, 2.8, z, .05, .58, .05, PAINT.gold); m.box(0, 3.38, 0, .66, .4, .66, PAINT.emerald, .08); g.box(0, 2.82, 0, .28, .52, .28, LAMP, .8, 1);
}
export const FOUNTAIN = { tiers: [{ r: 6.4, y: 2.1 }, { r: 4, y: 5.4 }, { r: 2.2, y: 8.4 }], gem: 9.2, gemHeight: 4.9, water: .28 }; // heights over the ground datum
/** The great fountain and its plaza, round the origin. at: { a: world angle, ... } lists for lamps, benches and shores; arch: { a, r }. */
export function heavenlyFountain({ rim, plaza, outer, lamps, benches, shores, arch, plaque }) {
  const m = createMason({ seed: 137 }), g = createMason({ seed: 137 }), spot = (a, r, y, fn) => both(m, g)(Math.cos(a) * r, y, Math.sin(a) * r, Math.PI * 1.5 - a, fn); // +z looks at the water
  const ring = (rim.inner + rim.outer) / 2, n = 84, w = TAU * ring / n;
  for (let i = 0; i < n; i++) m.onWall((i + .5) / n * TAU, ring, 0, () => { m.box(0, -.6, 0, w - .03, rim.top + .38, rim.outer - rim.inner - .14, i % 7 ? PAINT.marble : PAINT.sage); m.box(0, rim.top - .22, 0, w + .03, .22, rim.outer - rim.inner + .1, i % 7 ? PAINT.marbleTrim : PAINT.gold); });
  // A step under the rim's water side: it hides the lake bed where that rises to the shore.
  m.disc(1.4, 28, rim.inner + .1, 72, PAINT.marbleTrim, true, .85); inward(m, .2, 1.4, 28, 72, PAINT.sageTrim); for (let i = 0; i < 36; i++) m.onWall(i / 36 * TAU, 28.25, 1.4, () => m.box(0, 0, 0, .5, .05, .5, i % 3 ? PAINT.emerald : PAINT.gold));
  // Paving: four rings of slabs, the second and the last inlaid.
  m.disc(plaza + .015, rim.outer - .2, outer, 96, PAINT.marbleDark, true, .55); m.band(plaza - 1.2, plaza + .015, outer + .15, outer, 96, PAINT.sage, .6, 1);
  const rows = 4, D = (outer - rim.outer) / rows;
  for (let r = 0; r < rows; r++) { const r0 = rim.outer + r * D, k = 96 + r * 6; for (let i = 0; i < k; i++) { const a = (i + r % 2 / 2) / k * TAU, b = a + TAU / k, e = .03 / r0, t = .58 + m.rnd() * .24, q = (c, d) => [Math.sin(c) * d, plaza + .035, Math.cos(c) * d], rgb = r === 1 ? (i % 6 ? PAINT.sageTrim : PAINT.gold) : r === 3 && i % 2 ? PAINT.sage : PAINT.marble; m.quad(q(a + e, r0 + D - .03), q(b - e, r0 + D - .03), q(b - e, r0 + .03), q(a + e, r0 + .03), rgb, [t, t * .95, t, t * 1.05]); } }
  for (const s of shores) spot(s, 34, plaza + .05, () => { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, b = a + TAU / 16, q = (c, r) => [Math.sin(c) * r, 0, Math.cos(c) * r]; m.quad(q(a, 1.7), q(b, 1.7), q(b, 1.25), q(a, 1.25), i % 2 ? PAINT.gold : PAINT.emerald, [.9, .9, .8, .8]); } m.disc(.004, 0, 1.25, 16, PAINT.marbleTrim, true, .85); });
  // The centre: three leaf-lipped bowls on a carved stem.
  m.band(-1, 1.1, 7.6, 7.2, 24, PAINT.sage); m.disc(1.1, 3, 7.2, 24, PAINT.sageTrim); m.band(1.1, 1.3, 3.4, 3, 16, PAINT.gold);
  let foot = 1.1; FOUNTAIN.tiers.forEach(({ r, y }, i) => {
    const stem = r * .3, top = y;
    m.band(foot, top - r * .22, stem * 1.35, stem, 12, PAINT.marble, .7, 1); m.band(foot, foot + .3, stem * 1.7, stem * 1.45, 12, PAINT.gold); m.band(top - r * .22, top - .14, stem, r * .96, 24, PAINT.marbleTrim, .55, .95);
    for (let k = 0, c = 16 - i * 4; k < c; k++) m.onWall((k + .5) / c * TAU, r, top - .2, () => m.box(0, 0, 0, TAU * r / c - .04, .42, .34, k % 4 ? PAINT.marbleTrim : PAINT.gold, .9)); inward(m, top - .2, top + .2, r - .18, 24, PAINT.marbleDark); foot = top - .1;
  });
  m.band(8.3, 9.3, .5, .28, 8, PAINT.gold); m.band(9.3, 9.6, .28, .7, 8, PAINT.gold); m.disc(9.6, 0, .7, 8, PAINT.emerald);
  for (const s of shores) spot(s, FOUNTAIN.gem, 0, () => { m.band(-.8, 1.3, .95, .8, 8, PAINT.sage); m.band(1.3, 3, .55, .42, 8, PAINT.marble); m.band(2.1, 2.25, .6, .6, 8, PAINT.gold); m.band(3, 3.4, .42, .95, 8, PAINT.marbleTrim); m.disc(3.4, 0, .95, 8, PAINT.gold); });
  for (const a of lamps) spot(a, 37, plaza, () => lamp(m, g));
  for (const a of benches) spot(a, 34.3, plaza, () => { for (const s of [-1, 1]) m.box(s * .9, 0, 0, .28, .42, .6, PAINT.sage); m.box(0, .42, 0, 2.4, .14, .72, PAINT.marbleTrim); m.box(0, .56, -.32, 2.4, .62, .14, PAINT.marble, .96); m.box(0, 1.18, -.32, 2.5, .08, .2, PAINT.gold); });
  spot(plaque.a, plaque.r, plaza, () => { m.box(0, 0, 0, .8, .95, .5, PAINT.sage, .9); m.box(0, .95, 0, .95, .1, .6, PAINT.gold); });
  // The entrance: a carved arch with a name board on its brow and a lantern tower either side.
  spot(arch.a, arch.r, plaza, () => {
    for (const yaw of [0, Math.PI]) m.at(0, 0, 0, yaw, () => { m.archFrame(5.6, 6, .95, .5, 0, PAINT.marble); m.at(0, 0, .5, 0, () => m.archFrame(5.6, 6, .28, .06, .06, PAINT.gold)); m.flush(() => { for (const s of [-1, 1]) m.box(s * 3.4, 0, .5, 1.3, 1, .3, PAINT.sage); }); });
    m.box(0, 6.6, 0, 7.4, 1.9, .9, PAINT.marble); m.box(0, 8.5, 0, 7.9, .25, 1.3, PAINT.marbleTrim); m.box(0, 8.75, 0, 7.5, .5, 1.1, PAINT.emerald, .8); m.box(0, 6.5, 0, 7.6, .14, 1.1, PAINT.gold);
    for (const s of [-1, 1]) both(m, g)(s * 3.95, 0, 0, 0, () => royalTower(m, g, .72, 8.6, 3.6, { windows: [], tile: PAINT.emerald, detail: 1.3 }));
    for (let i = 0; i < 90; i++) { const s = m.rnd() < .5 ? -1 : 1, t = Math.pow(m.rnd(), 1.3); m.at(s * (3 + m.rnd() * .6), .2 + t * 6, 0, m.rnd() < .5 ? 0 : Math.PI, () => leaf(m, 0, 0, .56, .19)); }
  });
  return done(m, g);
}
