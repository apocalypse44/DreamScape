// What the Ember Hound's fire tears out of the plaza (views/houndChaseArena.js), laid with the same mason as the kingdoms.
// Scenery only: every top is flat at y = 0 and matches its stone in models/houndChase.js; nothing taller than a kerb stands on it.
import { createMason, PAINT } from './masonry.js';

const srgb = hex => { const c = new THREE.Color(hex).convertSRGBToLinear(); return [c.r, c.g, c.b]; };
const GOLD = srgb(0xffc066), VIOLET = srgb(0x8a4cff), BASALT = srgb(0x2c2638), BASALT_LIT = srgb(0x4b4262), EARTH = srgb(0x5a4334), TURF = srgb(0x6f9a48);
const SOIL = srgb(0x3d2c20), ROOT = srgb(0x6b4f38);
const TAU = Math.PI * 2;

/** A rough lump of earth or rock hanging `l` below y = 0, `s` across at its root: broken facets, never a smooth cone. */
function crag(m, l, s, rgb) {
  const r = m.rnd, n = 7, rows = [[.25, 1], [-l * .3, .86], [-l * .66, .52], [-l, .1]].map(([y, k], j) => Array.from({ length: n }, (_, i) => { const a = (i + (j % 2) / 2) / n * TAU, q = s * k * (.78 + r() * .44); return [Math.sin(a) * q, y + (j ? (r() - .5) * l * .2 : 0), Math.cos(a) * q]; }));
  for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const o = (i + 1) % n, t = (.95 - j * .2) * (.75 + r() * .4), A = rows[j], B = rows[j + 1], tone = [t * .8, t, t]; // staggered rows: two triangles to a facet
    if (j % 2) { m.tri(B[i], A[o], A[i], rgb, tone); m.tri(B[i], B[o], A[o], rgb, tone); } else { m.tri(B[i], A[o], A[i], rgb, tone); m.tri(B[i], B[o], A[o], rgb, tone); } }
}
/** A root, torn off in the air: thin, crooked, tapering. */
function root(m, l, s) {
  const r = m.rnd; let x = 0, z = 0, y = .2; const k = 4;
  for (let i = 0; i < k; i++) { const nx = x + (r() - .5) * l * .22, nz = z + (r() - .5) * l * .22, ny = y - l / k, w0 = s * (1 - i / k), w1 = s * (1 - (i + 1) / k) + .004;
    for (let q = 0; q < 3; q++) { const a = q / 3 * TAU, b = (q + 1) / 3 * TAU, at = (t, w, X, Y, Z) => [X + Math.sin(t) * w, Y, Z + Math.cos(t) * w]; m.quad(at(a, w1, nx, ny, nz), at(b, w1, nx, ny, nz), at(b, w0, x, y, z), at(a, w0, x, y, z), ROOT, [.6, .6, .85, .85]); } x = nx; y = ny; z = nz; }
}

/** A piece of the plaza, torn loose: paving (and turf at its rim) on top, coursed stone, then broken earth with its roots hanging out. p: a stone of COURSE. */
export function tornStone(p, seed = 1) {
  const m = createMason({ seed: 601 + seed * 13 }), a = p.w / 2, b = p.d / 2, r = m.rnd, rock = Math.max(.5, p.deep - .9), n = p.w > 12 ? 30 : 16;
  const on = (x, z, pad = 0) => p.round ? Math.hypot(x, z) < a - pad : Math.abs(x) < a - pad && Math.abs(z) < b - pad;
  // Top: a bed of turf, and flags wherever they still hold.
  if (p.round) { m.disc(0, 0, a, n, TURF, true, .95); m.band(-.32, 0, a - .03, a, n, PAINT.trim); } else { m.quad([-a, 0, b], [a, 0, b], [a, 0, -b], [-a, 0, -b], TURF, [.9, 1, 1, .9]); m.box(0, -.32, 0, p.w, .315, p.d, PAINT.trim); }
  const nx = Math.round(p.w / 1.1), nz = Math.round(p.d / 1.1), fx = p.w / nx, fz = p.d / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = -a + (i + .5) * fx, z = -b + (j + .5) * fz, h = .46; if (!on(x + Math.sign(x) * h * fx * .8, z + Math.sign(z) * h * fz * .8) || r() < .07) continue;
    const k = .78 + r() * .3, y = .012; m.quad([x - fx * h, y, z + fz * h], [x + fx * h, y, z + fz * h], [x + fx * h, y, z - fz * h], [x - fx * h, y, z - fz * h], r() < .15 ? PAINT.stoneDark : PAINT.stone, [k, k * 1.05, k * .95, k * .9]);
  }
  // Sides: coursed stone above, raw rock below.
  if (p.round) m.band(-.32 - rock * .5, -.3, a - .09 - rock * .05, a - .09, n, PAINT.mortar, .3, .7); // behind the joints, so no sky shows through
  if (p.round) m.roundWall({ y0: -.32 - rock * .5, y1: -.32, courses: Math.max(1, Math.round(rock / 1)), around: n, radius: y => a - .08 + y * .1, rgb: PAINT.stoneDark, plain: true });
  else m.at(0, -.32 - rock, 0, 0, () => m.sides(p.w - .12, p.d - .12, fw => {
    m.quad([-fw / 2, 0, -.03], [fw / 2, 0, -.03], [fw / 2, rock, -.03], [-fw / 2, rock, -.03], PAINT.mortar, [.3, .3, .8, .8]);
    m.ashlar(fw, rock, 1.2, .62, { rgb: PAINT.stone, plain: true, relief: .05, joint: .03, skip: (x0, y0) => p.deep < 4 && y0 < rock * .4 && r() < .4 });
  }));
  const low = -.32 - rock * (p.round ? .5 : 1), lumps = p.round ? Math.round(p.w * 1.1) : 7;
  for (let i = 0; i < lumps; i++) {
    const t = i * 2.4, k = Math.sqrt((i + .4) / lumps) * .72, x = Math.sin(t) * a * k, z = Math.cos(t) * b * k, s = Math.min(a, b) * (p.round ? .42 : .55) * (.7 + r() * .5), l = .7 + r() * 1.3 + (1 - k) * Math.min(2, a * .25);
    m.at(x, low, z, r() * 3, () => crag(m, l, s, i % 3 ? EARTH : PAINT.stoneDark));
    for (let q = i % 3; q < 3; q++) m.at(x + (r() - .5) * s * 1.3, low - l * .2, z + (r() - .5) * s * 1.3, 0, () => root(m, .7 + r() * 1.1, .035 + r() * .035));
  }
  if (p.round) m.disc(low, 0, a - .1, n, SOIL, false, .8); else m.quad([-a + .07, low, -b + .07], [a - .07, low, -b + .07], [a - .07, low, b - .07], [-a + .07, low, b - .07], SOIL, [.7, .7, .7, .7]);
  return { solid: m.geometry(), light: null };
}
/** What makes a face climbable: proud, pale holds over chipped stone, in exactly the wall's lanes. Local: x = u (right), y = v, +z out. */
export function climbHolds(w, seed = 1) {
  const m = createMason({ seed: 641 + seed }), g = createMason({ seed: 641 }), r = m.rnd, half = w.w / 2;
  const reach = (x, y) => w.lanes.some(([u0, u1, v0, v1]) => x > u0 - .3 && x < u1 + .3 && y > v0 + .1 && y < Math.min(w.h - .25, v1 + 1.35));
  for (let y = .35, row = 0; y < w.h; y += .58, row++) for (let x = -half + .25 + (row % 2) * .38; x < half - .15; x += .78) {
    const hx = x + (r() - .5) * .34, hy = y + (r() - .5) * .26; if (Math.abs(hx) > half - .25 || !reach(hx, hy)) continue;
    const wide = .24 + r() * .3, tall = .1 + r() * .1;
    m.at(hx, hy, .06, 0, () => m.box(0, 0, 0, wide, tall, .16 + r() * .07, r() < .3 ? PAINT.stone : PAINT.trim, .72, 1 + r() * .25), (r() - .5) * .5);
    if (r() < .6) m.quad([hx - wide * .5, hy - .13, .032], [hx + wide * .5, hy - .13, .032], [hx + wide * .42, hy + .02, .032], [hx - wide * .42, hy + .02, .032], PAINT.mortar, [1.1, 1.1, .6, .6]); // chipped under the hold
  }
  // Ivy marks the way from afar: it grows only where the stone can be held.
  for (let i = 0; i < w.w * w.h * 9; i++) {
    const x = (r() - .5) * w.w, y = r() * w.h, s = .09 + r() * .09, t = .7 + r() * .7; if (!reach(x, y) || Math.sin(x * 2.3 + y * .9) + Math.sin(y * 2.1 - x * 1.4) < .35) continue;
    m.at(x, y, .05 + r() * .06, 0, () => m.quad([0, -s, .03], [s * .7, 0, 0], [0, s * .6, .02], [-s * .7, 0, 0], PAINT.leaf, [t * 1.2, t, t * .6, t]), (r() - .5) * 1.6);
  }
  for (const [u0, u1, v0, v1] of w.lanes) {
    if (v1 >= w.h - .8) for (const s of [-1, 0, 1]) g.box((u0 + u1) / 2 + s * (u1 - u0) * .33, w.h - .2, .05, (u1 - u0) * .26, .1, .08, GOLD, 1, 1); // the lip to catch
    else if (v0 === 0 && w.lanes.length > 2) { m.box((-half + u1 + .5) / 2, v1 + 2.12, .2, u1 + .5 + half, .34, .46, PAINT.trim, .94); m.box((-half + u1 + .5) / 2, v1 + 1.9, .12, u1 + .3 + half, .22, .28, PAINT.stoneDark); } // a cornice: no way up here, go round
  }
  return { solid: m.geometry(), light: g.geometry() };
}
/** A smooth wall to run along: a curved-looking slab of dressed stone, with streaks that lead the way. Local axes as above; the face is z = 0. */
export function sweepWall(w) {
  const m = createMason({ seed: 661 }), g = createMason({ seed: 661 }), a = w.w / 2;
  m.box(0, 0, -.33, w.w, w.h, .54, PAINT.stoneDark, 1);
  m.ashlar(w.w, w.h, 2.3, .92, { rgb: PAINT.marble, plain: true, relief: .03, joint: .02 });
  m.box(0, w.h, -.3, w.w + .2, .26, .8, PAINT.trim); m.box(0, -.26, -.3, w.w + .2, .26, .8, PAINT.trim);
  for (let i = 0; i < 5; i++) m.at(-a + 1 + i * 1.85, -.2, -.3, i, () => m.band(-1.2 - (i % 3) * .7, 0, .04, .75, 6, EARTH, .35, .75));
  for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) g.box((-a + 1.3 + k * 2.3 + i * .35), 1.35 + i * .42, .03, 1.3 - i * .3, .05, .03, GOLD, 1, .9 - i * .2);
  return { solid: m.geometry(), light: g.geometry() };
}
/** The wound in the ground where a stone came out, laid at y = 0: dark soil inside a broken bank of clods, sods and stones. */
export function scar(radius, seed = 1) {
  const m = createMason({ seed: 681 + seed }), r = m.rnd, n = 36, shift = r() * 9;
  const rim = Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return radius * (.86 + .09 * Math.sin(a * 2 + shift) + .06 * Math.sin(a * 5 - shift * 2) + (r() - .5) * .2); }), bank = rim.map((_, i) => .02 + Math.max(0, .5 + .5 * Math.sin(i * .9 + shift)) * .1 + r() * .1);
  const rings = [[.45, .03, 0, .5], [.74, .05, .2, .72], [.88, 0, 1, .95], [1.06, -.05, 0, .5]], at = (i, [k, y, lift]) => { const a = i / n * TAU, q = rim[i % n] * k; return [Math.sin(a) * q, y + bank[i % n] * lift, Math.cos(a) * q]; };
  for (let i = 0; i < n; i++) {
    const t = .85 + r() * .3; m.tri(at(i, rings[0]), at(i + 1, rings[0]), [0, .02, 0], SOIL, [.5 * t, .5 * t, .35]);
    for (let j = 0; j < 3; j++) { const k0 = rings[j][3] * t, k1 = rings[j + 1][3] * t; m.quad(at(i, rings[j + 1]), at(i + 1, rings[j + 1]), at(i + 1, rings[j]), at(i, rings[j]), j < 1 ? SOIL : EARTH, [k1, k1, k0, k0]); }
  }
  const lump = (s, rgb, top = rgb) => { const q = [0, 1, 2, 3, 4].map(i => { const a = i / 5 * TAU, w = s * (.75 + r() * .5); return [Math.sin(a) * w, Math.cos(a) * w]; }), t = .8 + r() * .35, h = s * (.55 + r() * .4);
    q.forEach((c, i) => { const d = q[(i + 1) % 5]; m.quad([c[0], -s * .3, c[1]], [d[0], -s * .3, d[1]], [d[0] * .62, h, d[1] * .62], [c[0] * .62, h, c[1] * .62], rgb, [t * .55, t * .55, t, t]); m.tri([c[0] * .62, h, c[1] * .62], [d[0] * .62, h, d[1] * .62], [0, h * 1.1, 0], top, [t * 1.1, t * 1.1, t * 1.2]); }); };
  for (let i = 0; i < radius * 26; i++) { // thickest on the bank, a few thrown clear, a few fallen in
    const a = r() * TAU, k = i % 4 === 0 ? 1 + r() * .4 : i % 5 === 0 ? .2 + r() * .5 : .8 + r() * .24, q = rim[Math.floor(a / TAU * n) % n] * k, s = (i % 7 ? .07 : .05) + r() * r() * .2;
    m.at(Math.sin(a) * q, k > .8 && k < 1 ? .07 : .02, Math.cos(a) * q, r() * 6, () => lump(s, i % 4 === 1 ? PAINT.stoneDark : i % 4 === 2 ? SOIL : EARTH, i % 6 === 3 ? TURF : undefined), (r() - .5) * .8, (r() - .5) * .8);
  }
  return { solid: m.geometry(), light: null };
}
/** A shard of basalt that only chaos holds up: top at y = 0, radius r. */
export function chaosShard({ r = 1.9, seed = 1 }) {
  const m = createMason({ seed: 701 + seed }), g = createMason({ seed: 701 + seed }), n = 9, at = (i, k, y) => { const a = i / n * TAU; return [Math.sin(a) * k, y, Math.cos(a) * k]; };
  for (let i = 0; i < n; i++) {
    const c = .8 + m.rnd() * .5; m.tri(at(i, r, 0), at(i + 1, r, 0), [0, 0, 0], BASALT_LIT, [c, c, c * .8]);
    m.quad(at(i, r * .8, -.7), at(i + 1, r * .8, -.7), at(i + 1, r, 0), at(i, r, 0), BASALT, [c * .6, c * .6, c * 1.3, c * 1.3]);
    m.tri([0, -2.6 - (i % 3) * .2, 0], at(i + 1, r * .8, -.7), at(i, r * .8, -.7), BASALT, [.2, c * .6, c * .6]);
    g.quad(at(i, r * .97, .012), at(i + 1, r * .97, .012), at(i + 1, r * .9, .012), at(i, r * .9, .012), VIOLET, [1.1, 1.1, .6, .6]);
    if (i % 3 === 0) g.tri(at(i, r * .8, .012), at(i + .35, r * .5, .012), [0, .012, 0], VIOLET, [.9, .6, 1]);
  }
  return { solid: m.geometry(), light: g.geometry() };
}
/** The plaza's land in the lab: paved round the tower, grass beyond, rising to wooded hills. height(x, z), from the tower's axis. */
export function plazaLand(height, radius, paved = { x: 0, z: 11, r: 10.5 }) {
  const m = createMason({ seed: 711 }), rings = [0, 3, 6, 9, 12, 16, 20, 25, 30, 35, 40, 45, 51, 58, radius], n = 48, at = (i, r) => { const a = i / n * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, height(x, z) - .012, z]; };
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) { const t = .86 + m.rnd() * .16; m.quad(at(i, rings[k + 1]), at(i + 1, rings[k + 1]), at(i + 1, rings[k]), at(i, rings[k]), TURF, [t, t * 1.02, t, t * .98]); }
  for (let x = -16; x <= 16; x += 1.25) for (let z = -6; z <= 24; z += 1.25) { // flags: the plaza's circle, a ring round the tower and the walk between
    const d = Math.hypot(x - paved.x, z - paved.z), t = Math.hypot(x, z); if (d > paved.r && (t > 5 || t < 2.6)) continue; if (d > paved.r - 1.6 && t > 5 && m.rnd() < .35) continue;
    const s = .58, k = .8 + m.rnd() * .26; m.quad([x - s, 0, z + s], [x + s, 0, z + s], [x + s, 0, z - s], [x - s, 0, z - s], m.rnd() < .12 ? PAINT.stoneDark : PAINT.stone, [k, k, k * .96, k * .96]);
  }
  for (let i = 0; i < 90; i++) { // pines on the hills
    const a = i * 2.399, r = 41 + (i * 7.3) % 24, x = Math.sin(a) * r, z = Math.cos(a) * r, s = 1 + m.rnd() * .9;
    m.at(x, height(x, z) - .2, z, a, () => { m.band(0, 1.5 * s, .2 * s, .15 * s, 5, PAINT.woodDark); for (let k = 0; k < 3; k++) m.band((1 + k * 1.25) * s, (3 + k * 1.25) * s, (1.5 - k * .36) * s, .05, 7, PAINT.pine, .6, 1.25); });
  }
  return m.geometry();
}
