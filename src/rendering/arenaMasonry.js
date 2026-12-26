// The boss arenas' stone, bone and crystal, laid with the same mason as the kingdoms (masonry.js): Morcant's Gatehall, the
// Prism forecourt and the Last Page (views/*Arena.js). Scenery only: nothing here moves a floor, a collider or an attack.
// Every builder returns { solid, light }: painted stone, and the parts that shine by themselves. Built when a fight starts.
import { createMason, masonryMaterial, PAINT } from './masonry.js';
import { royalTower } from './diamondMasonry.js';

const TAU = Math.PI * 2, mix3 = (c, k) => c.map(v => v * k), srgb = hex => { const c = new THREE.Color(hex).convertSRGBToLinear(); return [c.r, c.g, c.b]; };
const BONE = srgb(0xd9ccb0), BONE_DARK = srgb(0x8d7c66), CHAR = srgb(0x4a4358), CHAR_DARK = srgb(0x2b2636), CHAR_TRIM = srgb(0x6d6280), GOLD = srgb(0xe0a84a), VIOLET = srgb(0x8a4cff), EMBER = srgb(0xffb050);
const DUSK = srgb(0x9d90b4), DUSK_TRIM = srgb(0xcfc2dc), DUSK_DARK = srgb(0x5c5074), CRAG = srgb(0x564c6e), CRAG_LOW = srgb(0x221c34), AMETHYST = srgb(0x9a62ff), ICE = srgb(0x9fe4ff);
const FROST = srgb(0x747aa0), FROST_TRIM = srgb(0xa3a9c6), FROST_DARK = srgb(0x43476a), NIGHT = srgb(0x1b1728), NIGHT_LIT = srgb(0x35304c);
const PAVE = mix3(DUSK, .62), PAVE_LIT = mix3(DUSK_TRIM, .5), COURT_PAVE = mix3(FROST, .72), COURT_LIT = mix3(FROST_TRIM, .56); // floors stay dark enough for the attack marks to read
export const SUITS = [0xffb347, 0x6fdc8c, 0x5fc8ff, 0xf2f0ff]; // lantern, root, tide, prism
const done = (m, g) => ({ solid: m.geometry(), light: g.triangles ? g.geometry() : null });
const both = (m, g) => (x, y, z, yaw, fn) => m.at(x, y, z, yaw, () => g.at(x, y, z, yaw, fn));
const spot = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** A round limb through points, radii per point: ribs, horns, spurs. ridge: every other ring this much thicker. */
function tube(m, points, radii, sides, rgb, { ridge = 0, k = 1 } = {}) {
  const P = points.map(p => new THREE.Vector3(...p)), t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), ref = new THREE.Vector3(.31, .12, .94);
  const rings = P.map((p, i) => {
    t.subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(); u.copy(ref).addScaledVector(t, -ref.dot(t)).normalize(); v.crossVectors(t, u);
    const r = radii[i] * (i % 2 ? 1 + ridge : 1); return Array.from({ length: sides }, (_, s) => { const a = s / sides * TAU, c = Math.cos(a) * r, d = Math.sin(a) * r; return [p.x + u.x * c + v.x * d, p.y + u.y * c + v.y * d, p.z + u.z * c + v.z * d]; });
  });
  for (let i = 0; i + 1 < rings.length; i++) for (let s = 0; s < sides; s++) { const n = (s + 1) % sides, a = k * (ridge && i % 2 ? .72 : .95), b = k * (ridge && i % 2 ? 1 : 1.08); m.quad(rings[i][s], rings[i][n], rings[i + 1][n], rings[i + 1][s], rgb, [a, a, b, b]); }
}
/** Points along a smooth curve through the given ones. */
const curve = (P, n) => Array.from({ length: n + 1 }, (_, j) => {
  const f = j / n * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), t = f - i, [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
  return b.map((v, k) => v + .5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + t * (3 * (v - c[k]) + d[k] - a[k]))));
});
/** A chain hanging from a to b, as flat links. */
function chain(m, a, b, size, rgb, sag = 0) {
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / size)), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1.15) / n); tube(m, [p, at((i + .57) / n), q], [size * .1, size * (i % 2 ? .3 : .2), size * .1], 4, rgb, { k: i % 2 ? 1.1 : .75 }); }
}
/** Rings of flagstones between two radii over a dark bed; a0..a1 limits them to a wedge. Tops lie at y = 0. */
function pave(m, r0, r1, rgb, { size = 1.5, a0 = 0, a1 = TAU, joint = .035, bed = CHAR_DARK } = {}) {
  const rows = Math.max(1, Math.round((r1 - r0) / size)), h = (r1 - r0) / rows, arc = a1 - a0;
  for (let i = 0, n = Math.max(3, Math.round(arc / TAU * 40)); i < n; i++) { const a = a0 + arc * i / n, b = a0 + arc * (i + 1) / n; m.quad(spot(a, r1, -.04), spot(b, r1, -.04), spot(b, r0, -.04), spot(a, r0, -.04), bed, [.5, .5, .5, .5]); }
  for (let r = 0; r < rows; r++) {
    const lo = r0 + r * h, hi = lo + h, n = Math.max(arc < TAU ? 1 : 6, Math.round(arc * (lo + hi) / 2 / size / 1.25)), shift = arc < TAU ? 0 : (r % 2) / 2;
    for (let i = 0; i < n; i++) {
      const A = a0 + (i + shift) / n * arc, B = A + arc / n, e = joint / Math.max(.6, lo), k = .8 + m.rnd() * .34, q = (a, rr) => spot(a, rr);
      const M = (A + B) / 2, s = m.rnd() < .1 ? .8 : 1; // an odd darker, worn stone
      if (arc / n > .3) { m.quad(q(A + e, hi - joint), q(M, hi - joint), q(M, lo + joint), q(A + e, lo + joint), rgb, [k * s, k * s * 1.06, k * .92, k * .86]); m.quad(q(M, hi - joint), q(B - e, hi - joint), q(B - e, lo + joint), q(M, lo + joint), rgb, [k * s * 1.06, k * s, k * .86, k * .92]); }
      else m.quad(q(A + e, hi - joint), q(B - e, hi - joint), q(B - e, lo + joint), q(A + e, lo + joint), rgb, [k * s, k * s * 1.05, k * .92, k * .86]);
    }
  }
}
/** A flat band of inlay in the floor, just over the stones. */
function inlay(g, r0, r1, rgb, { sides = 64, a0 = 0, a1 = TAU, y = .012, k = 1 } = {}) {
  for (let i = 0; i < sides; i++) { const a = a0 + (a1 - a0) * i / sides, b = a0 + (a1 - a0) * (i + 1) / sides, s = k * (.88 + .24 * hash(i, r1)); g.quad(spot(a, r1, y), spot(b, r1, y), spot(b, r0, y), spot(a, r0, y), rgb, [s, s, s * .8, s * .8]); }
}
const lozenge = (g, a, r, w, l, rgb, k = 1, y = .014) => g.at(...spot(a, r, y), a, () => g.quad([0, 0, l], [w, 0, 0], [0, 0, -l], [-w, 0, 0], rgb, [k * 1.2, k, k * .8, k]));
/** Hanging rock in ragged ledges, top rim at y = 0. a0..a1 cuts a wedge out of it and closes the cut faces. */
function crag(m, radius, depth, { seed = 1, around = 36, ledges = 9, a0 = 0, a1 = TAU, rgb = CRAG, low = CRAG_LOW, round = 1.5 } = {}) {
  const wedge = a1 - a0 < TAU - .01, n = around, idx = i => (wedge ? i : i % n);
  const R = s => radius * Math.pow(1 - s / (ledges + .35), 1 / round), Y = s => -depth * Math.pow(s / ledges, 1.15);
  const p = (s, i, out = 1) => { const j = s ? (.86 + hash(idx(i) + seed, s * 3.7) * .26) * out : 1; return spot(a0 + (a1 - a0) * i / n, R(s) * j, Y(s) + (s && s < ledges ? (hash(idx(i) * 7, s + seed) - .5) * depth * .05 : 0)); };
  for (let s = 0; s < ledges; s++) for (let i = 0; i < n; i++) {
    const t = s / ledges, c = mix(rgb, low, t), k = (.75 + hash(idx(i), s + seed + 40) * .5) * (s % 2 ? 1.15 : .85);
    m.quad(p(s + 1, i, 1.1), p(s + 1, i + 1, 1.1), p(s, i + 1), p(s, i), c, [k * .55, k * .55, k * 1.1, k * 1.1]);
    m.quad(p(s + 1, i), p(s + 1, i + 1), p(s + 1, i + 1, 1.1), p(s + 1, i, 1.1), low, [.5, .5, .6, .6]); // the ledge's underside
  }
  if (!wedge) return;
  for (let s = 0; s < ledges; s++) for (const [i, flip] of [[0, false], [n, true]]) { // the torn faces, down to the axis
    const a = p(s, i), b = p(s + 1, i, 1.05), c = [0, Y(s + 1), 0], d = [0, Y(s), 0], k = .7 + hash(s, i + seed) * .5; flip ? m.quad(b, c, d, a, mix(rgb, low, s / ledges), [k, k * .5, k * .5, k]) : m.quad(c, b, a, d, mix(rgb, low, s / ledges), [k * .5, k, k, k * .5]);
  }
}
/** A six-sided crystal standing on y, leaning by tilt toward yaw. */
const shard = (g, x, y, z, w, l, yaw, tilt, rgb, k = 1) => g.at(x, y, z, yaw, () => {
  const ring = (r, h) => Array.from({ length: 6 }, (_, i) => spot(i / 6 * TAU, r, h)), a = ring(w * .72, 0), b = ring(w, l * .7);
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, f = k * [1.05, .62, .4, .5, .78, 1.25][i]; g.quad(a[i], a[j], b[j], b[i], rgb, [f * .35, f * .35, f, f]); g.tri(b[i], b[j], [0, l, 0], rgb, [f * 1.3, f * 1.3, f * 1.7]); }
}, 0, tilt);

// ---------------------------------------------------------------- Morcant's Gatehall
/** One vertebra after another: the pillars that feed his armour. Stands on y = 0, n tall. */
export function spine(n, step) {
  const m = createMason({ seed: 401 });
  for (let k = 0; k < n; k++) {
    const y = k * step, s = 1 - k * .055;
    m.band(y, y + step * .3, .5 * s, .4 * s, 9, BONE, .6, 1); m.band(y + step * .3, y + step * .62, .4 * s, .46 * s, 9, BONE, .95, 1.1); m.band(y + step * .62, y + step * .74, .46 * s, .3 * s, 9, BONE, 1.1, .7); m.band(y + step * .74, y + step, .28 * s, .3 * s, 9, BONE_DARK, .45, .6);
    const turn = k * .5;
    for (const [a, l, r] of [[0, .95, .13], [2.3, .7, .1], [-2.3, .7, .1]]) { const b = a + turn, d = (q, h) => [Math.sin(b) * q, y + h, Math.cos(b) * q]; tube(m, [d(.34 * s, step * .45), d(.34 + l * .45, step * .42), d(.34 + l * .8 * s, step * .7), d(.34 + l * s, step * 1.05)], [r * 1.2, r, r * .6, .01], 5, BONE); }
  }
  m.disc(n * step, 0, .3, 9, BONE_DARK); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, d = (q, h) => [Math.sin(a) * q, n * step + h, Math.cos(a) * q]; tube(m, [d(.26, -.1), d(.48, .3), d(.46, .75), d(.3, 1.1)], [.1, .09, .06, .01], 4, BONE); } // claws round the core
  return m.geometry();
}
/** A horned skull looking along +z, its upper jaw at y = 0. */
function skull(m, g, size) {
  const W = 30, H = 20, S = size, at = (i, j) => {
    const a = i / W * TAU, b = Math.PI / 2 - j / H * 2.35, d = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], yaw = Math.atan2(d[0], d[2]);
    const eye = Math.hypot((Math.abs(yaw) - .47) / .3, (b + .1 + Math.abs(yaw) * .22) / .27), nose = Math.hypot(yaw / (.13 + (-.38 - b) * .3), (b + .46) / .17), cheek = Math.max(0, 1 - Math.hypot((Math.abs(yaw) - .85) / .4, (b + .42) / .2)), brow = Math.max(0, 1 - Math.hypot((Math.abs(yaw) - .45) / .45, (b - .22) / .12));
    let r = 1 + cheek * .13 + brow * .09 - Math.max(0, -b - .45) * .22, dark = 1 - Math.max(0, -d[2]) * .3; if (eye < 1) { r -= .3 * (1 - eye * eye * .6); dark = .1 + eye * .12; } else if (nose < 1) { r -= .16; dark = .12; }
    return { p: [d[0] * r * S, (d[1] * 1.02 * r + .72) * S, d[2] * r * 1.12 * S], k: dark * (.78 + (d[1] + 1) * .22) };
  };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)]; m.quad(...q.map(v => v.p), BONE, q.map(v => v.k)); }
  for (let i = -5; i < 5; i++) { const a = (i + .5) * .15, r = S * .74, l = S * (Math.abs(i + .5) > 3 && Math.abs(i + .5) < 4 ? .42 : .24); m.at(Math.sin(a) * r, S * .06, Math.cos(a) * r * 1.12, a, () => { m.band(-l * .3, S * .1, S * .05, S * .065, 5, BONE, 1, .8); m.band(-l, -l * .3, .01, S * .05, 5, BONE, 1.15, 1); }); }
  for (const k of [-1, 1]) {
    tube(m, curve([[k * .7, 1.35, .1], [k * 1.35, 1.65, -.1], [k * 1.85, 2.2, .1], [k * 1.75, 2.95, .55], [k * 1.3, 3.3, 1.0]].map(p => p.map(v => v * S)), 14), Array.from({ length: 15 }, (_, i) => S * .27 * Math.pow(1 - i / 14.4, .8)), 8, BONE_DARK, { ridge: .16, k: 1.15 });
    g.at(k * .39 * S, .7 * S, .8 * S, k * .4, () => { for (const [r, c, f] of [[.13, VIOLET, 1.6], [.065, [1, .82, 1], 1.4]]) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = a + TAU / 8, z = r < .1 ? .012 * S : 0; g.tri([0, 0, z], [Math.cos(a) * r * S, Math.sin(a) * r * S, z], [Math.cos(b) * r * S, Math.sin(b) * r * S, z], c, [f, f * .7, f * .7]); } });
  }
}
/** The drum: paving, wall, eight gate frames (his, gold, at angle pi), a vault of ribs, his skull, braziers. */
export function gatehall({ radius: R, wall: H, half, height, bigHalf, bigHeight }) {
  const m = createMason({ seed: 409 }), g = createMason({ seed: 409 }), fire = createMason({ seed: 409 }), put = both(m, g), W = R + 1.5;
  pave(m, .8, 5, CHAR, { size: 1.05 }); pave(m, 5.16, 10, CHAR, { size: 1.6 }); pave(m, 10.16, 14, CHAR_TRIM, { size: 1.9 }); pave(m, 14.16, W, CHAR, { size: 1.65 }); m.disc(0, 0, .8, 12, CHAR_TRIM);
  for (const r of [5, 10, 14]) { inlay(g, r, r + .16, GOLD, { k: .75 }); inlay(g, r - .3, r - .24, GOLD, { k: .5 }); }
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) / 8 * TAU; g.at(0, 0, 0, a, () => { for (const [z0, z1] of [[5.2, 9.7], [10.2, 13.7]]) g.quad([-.055, .012, z1], [.055, .012, z1], [.055, .012, z0], [-.055, .012, z0], GOLD, [.6, .6, .6, .6]); });
    lozenge(g, a, 10.08, .3, .5, GOLD); lozenge(g, a - TAU / 16, 12.1, .22, 1.1, VIOLET, .8); lozenge(g, a, 2.9, .22, 1.7, GOLD, .7); lozenge(g, a - TAU / 16, 2.5, .13, 1.1, VIOLET, .8);
  }
  // The wall, seen from inside.
  const inner = (r, y0, y1, n, rgb, k0, k1, a = 0) => { for (let i = 0; i < n; i++) { const p = i / n * TAU + a, q = (i + 1) / n * TAU + a; m.quad(spot(q, r, y0), spot(p, r, y0), spot(p, r, y1), spot(q, r, y1), rgb, [k0, k0, k1, k1]); } };
  inner(W, -.05, H, 48, CHAR_DARK, .4, .5);
  const rows = 11, h = (H - .9) / rows, n = 52;
  for (let c = 0; c < rows; c++) for (let i = 0; i < n; i++) { const e = .035 / W, p = (i + c % 2 / 2) / n * TAU + e, q = p + TAU / n - e * 2, y = .02 + c * h, r = W - .06 - m.rnd() * .05, k = (.75 + m.rnd() * .4) * (1.12 - c / rows * .35); m.quad(spot(q, r, y), spot(p, r, y), spot(p, r, y + h - .05), spot(q, r, y + h - .05), CHAR, [k * .78, k * .78, k * 1.12, k * 1.12]); }
  inner(W - .3, H - .9, H - .35, 48, BONE_DARK, .5, .95); inner(W - .42, H - .35, H, 48, BONE_DARK, .8, 1.05); m.disc(H, W - .42, W + .7, 48, BONE_DARK); m.disc(H - .9, W - .3, W, 48, CHAR_DARK, false); inner(W - .25, 0, .6, 48, CHAR_TRIM, .5, .85); m.disc(.6, W - .25, W, 48, CHAR_TRIM);
  for (let i = 0; i < 48; i++) { const a = (i + .5) / 48 * TAU; m.at(...spot(a, W + .1, H), a, () => m.box(0, 0, 0, .3, i % 2 ? .9 : 1.5, .3, BONE, .1)); } // a crest of bone teeth
  // Eight gates of bone; his is gold.
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, big = i === 4, w = (big ? bigHalf : half) - .35, top = (big ? bigHeight : height) + w, rgb = big ? GOLD : BONE, other = big ? BONE : GOLD;
    put(...spot(a, R + 1.2), a + Math.PI, () => {
      m.archFrame(w * 2, top, big ? .8 : .6, .5, .3, rgb); m.archFrame(w * 2 + 1.2, top + .6, big ? .5 : .3, .3, .3, big ? BONE : BONE_DARK);
      for (const k of [-1, 1]) { m.box(k * (w + .45), 0, .2, 1.3, .55, 1.1, CHAR_TRIM, .92); for (let r = 0; r < 4; r++) m.box(k * (w + .42), 1.5 + r * (big ? 1.9 : 1.45), .16, 1.08, .2, .86, other); for (let r = 0; r < 3; r++) { const y = 2.3 + r * (big ? 2 : 1.6); tube(m, [[k * (w + .8), y, .3], [k * (w + 1.25), y + .25, .6], [k * (w + 1.4), y + .85, .75]], [.13, .09, .01], 5, BONE); } }
      m.box(0, top - .1, .3, .7, 1.05, .7, other, 1.25); lozengeUp(g, 0, top + .45, .68, .2, .38, big ? VIOLET : EMBER, 1.3);
      if (!big) g.archFill(w * 2, top, .05, VIOLET, (u, v) => .08 + .42 * Math.pow(Math.max(0, 1 - Math.hypot(u * 1.8, v - .45) * 1.5), 1.2)); // asleep: a dim violet deep in each
    });
  }
  // A ribcage for a vault: eight pairs of ribs climb the wall between the gates and close toward the ring.
  for (let i = 0; i < 8; i++) for (const k of [-1, 1]) {
    const a = (i + .5) / 8 * TAU + k * .045, p = (r, y, turn = 0) => spot(a + turn * k, r, y), path = curve([p(16.6, 0), p(16.9, 5.5), p(16.5, 11.5), p(14.9, 16.5, .02), p(12, 20, .05), p(9.2, 21.4, .1)], 13);
    tube(m, path, path.map((_, j) => .4 * Math.pow(1 - j / 14.5, .55)), 6, BONE, { ridge: .12, k: 1.02 });
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU; chain(m, spot(a, W, H + .4), spot(a, 13, 25.8), .85, BONE_DARK, 1.1);
    const b = (i + .5) / 8 * TAU; m.at(...spot(b, 15.85), b, () => { // a brazier at the foot of each pair
      m.band(0, .22, .5, .42, 8, CHAR_TRIM, .7, 1); m.band(.22, .95, .16, .12, 6, BONE_DARK); m.band(.95, 1.3, .2, .52, 8, CHAR_TRIM, .6, 1.1); m.disc(1.3, 0, .52, 8, CHAR_DARK); for (let j = 0; j < 6; j++) { const c = j / 6 * TAU; tube(m, [spot(c, .46, 1.2), spot(c, .6, 1.45), spot(c, .5, 1.75)], [.05, .05, .01], 4, BONE); }
    });
    fire.at(...spot(b, 15.85), b, () => flames(fire, .4, 1.25, i % 2 ? VIOLET : EMBER));
  }
  put(...spot(Math.PI, W - .2, H - .15), 0, () => skull(m, g, 2.8)); // above his own gate, which gapes under it like a mouth
  return { ...done(m, g), fire: fire.geometry() };
}
const lozengeUp = (g, x, y, z, w, l, rgb, k = 1) => { for (const [a, b, f] of [[-w, 0, 1.2], [0, w, .75]]) { g.tri([a, 0 + y, z], [b, (a ? -l : 0) + y, z + (a ? .08 : 0)], [0, y + l, z], rgb, [k * f, k * f, k * f]); g.tri([a || 0, y + (a ? 0 : -l), z], [b || 0, y + (b ? 0 : -l), z], [a ? 0 : 0, y + (a ? 0 : l), z + .02], rgb, [k * f, k * f * .8, k * f]); } };
/** Tongues of fire standing on y = 0 (the caller lifts them), brightest at the foot. */
function flames(g, r, h, rgb) {
  for (let j = 0; j < 5; j++) { const a = j * 2.4, d = j ? r * .5 : 0, l = h * (j ? .5 + hash(j, 3) * .35 : 1), w = j ? r * .45 : r * .75; g.at(Math.sin(a) * d, 0, Math.cos(a) * d, a, () => { g.band(0, l * .3, w * .7, w, 5, mix(rgb, [1, .95, .8], .6), 1.5, 1.2); g.band(l * .3, l, w, .01, 5, rgb, 1.25, .55); }, 0, j ? .12 : 0); }
}

// ---------------------------------------------------------------- the Prism forecourt
/** Mesa, paving, balustrade, prism plinth, spire feet and obelisk feet; the citadel beyond. Prism, needles and obelisks are gems. */
export function forecourt({ radius: R, spires, obelisks }) {
  const m = createMason({ seed: 431 }), g = createMason({ seed: 431 }), put = both(m, g);
  crag(m, R, 27, { seed: 3, around: 44, ledges: 11 }); m.band(-.5, 0, R + .1, R + .1, 64, DUSK_TRIM, .7, 1);
  pave(m, 2.8, 5.8, PAVE, { size: 1.2, bed: DUSK_DARK }); pave(m, 6.05, 12.2, PAVE_LIT, { size: 1.55, bed: DUSK_DARK }); pave(m, 12.5, 18.2, PAVE, { size: 1.9, bed: DUSK_DARK }); pave(m, 18.5, R + .1, PAVE_LIT, { size: 1.3, bed: DUSK_DARK });
  for (const [a, b] of [[5.8, 6.05], [12.2, 12.5], [18.2, 18.5]]) inlay(g, a, b, GOLD, { k: .7 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; lozenge(g, a, 9.1, i % 2 ? .22 : .42, i % 2 ? 1.5 : 2.7, i % 2 ? AMETHYST : GOLD, .34); lozenge(g, a + TAU / 32, 15.4, .28, .75, AMETHYST, .35); }
  // Balustrade on the rim: turned posts, a rail with a gold line, a jewel on every fourth pier.
  const r = R - .45, posts = 72;
  for (let i = 0; i < posts; i++) { const a = i / posts * TAU, pier = i % 6 === 0; m.at(...spot(a, r), a, () => { if (pier) { m.box(0, 0, 0, .72, .95, .72, DUSK_TRIM, .95); m.box(0, .95, 0, .86, .12, .86, GOLD); g.at(0, 0, 0, 0, () => {}); } else { m.band(0, .26, .13, .17, 5, DUSK_TRIM, .6, 1); m.band(.26, .52, .17, .08, 5, DUSK_TRIM); } }); if (pier) shard(g, ...spot(a, r, 1.07), .2, .8, a, 0, i % 12 ? AMETHYST : ICE); }
  for (const [y0, y1, r0, r1, k] of [[.52, .7, r + .2, r + .2, 1], [.7, .7, 0, 0, 0]]) if (k) { m.band(y0, y1, r0, r1, 64, DUSK_TRIM); m.disc(y1, r - .2, r + .2, 64, DUSK_TRIM); m.disc(y0, r - .2, r + .2, 64, DUSK, false); for (let i = 0; i < 64; i++) { const a = i / 64 * TAU, b = a + TAU / 64; m.quad(spot(b, r - .2, y0), spot(a, r - .2, y0), spot(a, r - .2, y1), spot(b, r - .2, y1), DUSK_TRIM, [.7, .7, 1, 1]); } }
  inlay(g, r - .04, r + .04, GOLD, { y: .712, k: .8 });
  // The Great Prism's plinth: three stepped hexagons, gold claws reaching up for it.
  for (const [y0, y1, a, b, c] of [[0, .4, 2.95, 2.85, DUSK_DARK], [.4, .85, 2.6, 2.45, DUSK], [.85, 1.2, 2.15, 2.0, DUSK_TRIM]]) { m.band(y0, y1, a, b, 6, c, .7, 1.05); m.disc(y1, 0, b, 6, c); m.band(y1 - .08, y1, b + .03, b + .03, 6, GOLD); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; tube(m, curve([spot(a, 1.75, 1.15), spot(a, 2.15, 1.9), spot(a, 1.75, 2.7), spot(a, 1.25, 3.0)], 6), [.2, .19, .17, .14, .11, .07, .01], 5, GOLD); }
  // Spire feet: a gold collar on a stepped base, small crystals bursting out round it.
  for (const p of spires) put(p.x, 0, p.z, 0, () => {
    m.band(0, .5, 1.95, 1.8, 6, DUSK_DARK, .7, 1); m.disc(.5, 0, 1.8, 6, DUSK_DARK); m.band(.5, 1.4, 1.6, 1.4, 6, DUSK_TRIM, .75, 1.1); m.band(1.4, 1.7, 1.55, 1.45, 6, GOLD); m.disc(1.7, 0, 1.45, 6, DUSK);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .4; shard(g, ...spot(a, 1.1, 1.3), .24 + hash(i, p.x) * .16, 1.5 + hash(p.z, i) * 2.4, a, .22 + hash(i, 5) * .2, i % 3 ? AMETHYST : ICE, .9); }
  });
  for (const p of obelisks) m.at(p.x, 0, p.z, .78, () => { m.box(0, 0, 0, 1.3, .22, 1.3, DUSK_DARK, .95); m.box(0, .22, 0, 1.05, .22, 1.05, GOLD, .9); });
  // The citadel: a keep and two flanking towers on their own rocks, walls and an arched bridge between.
  const stone = { stone: DUSK, trim: DUSK_TRIM, dark: DUSK_DARK, tile: srgb(0x4a37a0), glow: srgb(0xffcf8a), detail: .4 };
  for (const [x, z, radius, h, roof, isle] of [[-15, -33, 3, 20, 9, 7], [0, -38, 4.2, 27, 12, 9], [15, -33, 3, 20, 9, 7]]) put(x, -2, z, 0, () => {
    crag(m, isle, 15, { seed: x + 40, around: 16, ledges: 6 }); m.disc(0, 0, isle, 22, DUSK_DARK, true, .8);
    royalTower(m, g, radius, h, roof, { ...stone, windows: [h * .5] });
    for (const a of [-.9, .9]) { const i = Math.round(a) + 1; put(...spot(a, radius + 1.3), 0, () => royalTower(m, g, .75, h * (.32 + i % 3 * .13), 3.4, { ...stone, windows: [], detail: .55 })); }
    for (let i = 0; i < 7; i++) shard(g, ...spot(i * .9, isle * .82), .4 + hash(i, x) * .3, 2 + hash(x, i) * 3, i * .9, .3, i % 2 ? AMETHYST : ICE, .7);
  });
  for (const k of [-1, 1]) put(k * 7.4, -2, -35.6, k * .32, () => { m.box(0, 5.2, 0, 9.5, .7, 2, DUSK_TRIM); for (const z of [-.95, .95]) for (let i = 0; i < 6; i++) m.box(-4 + i * 1.6, 5.9, z, .8, .8, .3, DUSK); m.archFrame(7.6, 5.2, .5, 1, 1, DUSK); }); // bridges between the towers
  for (let i = 0; i < 16; i++) { const a = i * 2.4 + .3, d = 27 + hash(i, 1) * 16; if (Math.abs(a % TAU - Math.PI) < .7) continue; shard(g, ...spot(a, d, -9 + hash(i, 2) * 24), .7 + hash(i, 4), 3 + hash(i, 3) * 4, a, hash(i, 6) - .5, i % 3 ? AMETHYST : ICE, .55); }
  return done(m, g);
}

// ---------------------------------------------------------------- the Last Page
const COURT = { stone: FROST, trim: FROST_TRIM, dark: FROST_DARK, tile: srgb(0x3a4180), glow: srgb(0xc9a8ff), detail: .8 };
/** One of the courtyard's eight wedges, its seal lit in one kingdom's colour. Point at the origin. */
export function courtWedge(i, radius, a0, arc) {
  const m = createMason({ seed: 451 + i }), g = createMason({ seed: 451 + i }), a1 = a0 + arc, rgb = srgb(SUITS[i % 4]), mid = a0 + arc / 2, cut = { a0, a1, bed: NIGHT };
  crag(m, radius, 8.6, { seed: i * 5 + 2, around: 7, ledges: 7, a0, a1, rgb: FROST_DARK, low: NIGHT });
  pave(m, .5, 4.4, COURT_PAVE, { size: 1.1, ...cut }); pave(m, 4.7, 9.5, COURT_LIT, { size: 1.4, ...cut }); pave(m, 10.1, radius, COURT_PAVE, { size: 1.45, ...cut });
  inlay(g, 9.6, 10, rgb, { a0, a1, sides: 8, k: .95 }); inlay(g, 9.36, 9.42, rgb, { a0, a1, sides: 8, k: .6 }); inlay(g, 4.46, 4.62, VIOLET, { a0, a1, sides: 5, k: .9 });
  lozenge(g, mid, 7.1, .34, 1.7, rgb, .3); for (const k of [-1, 1]) lozenge(g, mid + k * .2, 7.1, .16, .8, FROST_TRIM, .3); lozenge(g, mid, 11.5, .22, .5, rgb, .35);
  for (let k = 0; k < 5; k++) { if (hash(i, k) < .3) continue; const a = a0 + (k + .5) / 5 * arc; m.at(...spot(a, radius - .25), a, () => m.box(0, 0, 0, radius * arc / 5 - .12, .2 + hash(k, i) * .22, .42, FROST_TRIM, .94)); } // what is left of the kerb
  return done(m, g);
}
/** A floating piece of the castle to grapple to, its flat top at y = 0. */
export function courtFragment(radius, i) {
  const m = createMason({ seed: 467 + i }), g = createMason({ seed: 467 }); crag(m, radius, 5.5, { seed: i * 9 + 4, around: 18, ledges: 6, rgb: FROST_DARK, low: NIGHT });
  pave(m, 0, radius - .35, FROST_TRIM, { size: 1.15, bed: NIGHT }); pave(m, radius - .35, radius, FROST, { size: .5, bed: NIGHT }); inlay(g, radius - .55, radius - .45, VIOLET, { sides: 28, k: .8 });
  for (let k = 0; k < 6; k++) { const a = k * 1.05 + i, l = .8 + hash(k, i) * 1.6; m.at(...spot(a, radius * .55, -4.6), a, () => { m.band(-l, 0, .02, .28, 5, NIGHT, .6, 1); }); }
  return done(m, g);
}
/** Veyr's perch: three broken thrones on a torn floor, a ruined window behind them. Floor at y = 0. */
export function perch() {
  const m = createMason({ seed: 479 }), g = createMason({ seed: 479 }), put = both(m, g); crag(m, 3.2, 6, { seed: 21, around: 18, ledges: 7, rgb: FROST_DARK, low: NIGHT }); pave(m, 0, 3.2, FROST_TRIM, { size: .95, bed: NIGHT }); inlay(g, 2.75, 2.85, VIOLET, { sides: 28 });
  [-1.6, 0, 1.6].forEach((x, i) => m.at(x, 0, -2.15 - (i === 1 ? .25 : 0), -x * .16, () => {
    const h = [1.5, 2.9, 1.1][i]; m.box(0, 0, 0, 1.05, .5, .9, FROST); m.box(0, .5, .04, .85, .1, .8, PAINT.cloth); m.box(0, .5, -.38, 1.05, h, .2, FROST_TRIM, .9); for (const k of [-1, 1]) { m.box(k * .48, .5, .05, .15, .4, .75, FROST_TRIM); m.box(k * .48, .9, .1, .2, .08, .8, GOLD); }
    if (i === 1) { m.box(0, 3.4, -.38, .8, .14, .26, GOLD); for (const k of [-1, 0, 1]) m.box(k * .32, 3.54, -.38, .14, k ? .4 : .7, .14, GOLD, .1); } else { m.at(0, .5 + h, -.38, 0, () => m.box(.12, -.05, 0, .55, .35, .18, FROST_TRIM, .2), .3); }
  }, [.09, 0, -.14][i]));
  for (const k of [-1, 1]) m.at(k * 2.75, 0, -1.2, 0, () => column(m, k > 0 ? 4.6 : 2.7));
  return done(m, g);
}
function column(m, h, r = .34) {
  m.box(0, 0, 0, r * 3, .3, r * 3, FROST_TRIM); m.band(.3, .5, r * 1.35, r * 1.1, 10, FROST_TRIM); const n = Math.round(h / .95);
  for (let i = 0; i < n; i++) { const y = .5 + i * (h - .5) / n, e = (h - .5) / n; m.band(y, y + e - .04, r, r * .97, 10, FROST, .7 + hash(i, h) * .15, 1.05); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.tri(spot(a, r * .97, h - .04), spot(a + TAU / 6, r * .97, h - .04), [r * .3, h + .5 * hash(i, 8), 0], FROST_DARK); } // snapped off
}
/** Pieces of Spade's castle that drift round the court: a spire, a wall with its window, an arch, a turret. */
export function castlePiece(kind) {
  const m = createMason({ seed: 487 + kind }), g = createMason({ seed: 487 }), put = both(m, g);
  if (kind === 0) put(0, -4, 0, 0, () => { royalTower(m, g, 1.25, 5.4, 4.4, { ...COURT, windows: [3.1] }); crag(m, 1.5, 2.6, { seed: 6, around: 10, ledges: 4, rgb: FROST_DARK, low: NIGHT }); });
  else if (kind === 1) put(0, -1.8, 0, 0, () => {
    m.sides(4.6, .8, w => { m.quad([-w / 2, 0, -.03], [w / 2, 0, -.03], [w / 2, 3.4, -.03], [-w / 2, 3.4, -.03], NIGHT); m.ashlar(w, 3.4, .95, .57, { rgb: FROST, skip: (x0, y0) => w > 2 && y0 > 2 && x0 > .9 }); });
    for (const yaw of [0, Math.PI]) put(0, 0, 0, yaw, () => put(yaw ? .5 : -.5, .7, .42, 0, () => { m.archFrame(1.1, 2.1, .25, .16, .05, FROST_TRIM); g.archFill(1.1, 2.1, .06, VIOLET, (u, v) => .5 + v * .5); })); m.box(-.9, 3.4, 0, 2.6, .25, 1.1, FROST_TRIM); for (const x of [-1.8, -.6]) m.box(x, 3.65, 0, .7, .7, .8, FROST);
    for (let i = 0; i < 6; i++) m.at(-1.9 + i * .75, 0, 0, i, () => m.box(0, -.5 - hash(i, 2) * .7, 0, .8, .9, .7, FROST_DARK, 1.1));
  }); else if (kind === 2) put(0, -2.6, 0, 0, () => { m.archFrame(3, 4.4, .8, .45, .45, FROST_TRIM); m.at(0, 0, 0, Math.PI, () => m.archFrame(3, 4.4, .8, .45, .45, FROST_TRIM)); for (const k of [-1, 1]) m.box(k * 1.9, -.6, 0, 1.3, .6, 1.3, FROST_DARK, 1); m.box(0, 4.3, 0, .8, 1.1, 1.1, GOLD, 1.2); });
  else put(0, -2, 0, 0, () => { column(m, 4, .5); m.box(0, -.7, 0, 2, .7, 2, FROST_DARK, .8); });
  return done(m, g);
}
/** Six columns on splinters of floor outside the rim, clear of the grapple lines, and the broken ring of the great armillary. */
export function courtRuins(clear) {
  const m = createMason({ seed: 499 }), g = createMason({ seed: 499 }), put = both(m, g);
  for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * TAU; if (clear.some(c => Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c))) < .33)) continue; put(...spot(a, 16.6 + hash(i, 1) * 1.6, -.9 + hash(i, 2) * 1.2), a, () => { crag(m, 1.5, 3.4, { seed: i + 60, around: 10, ledges: 5, rgb: FROST_DARK, low: NIGHT }); m.disc(0, 0, 1.5, 10, FROST); column(m, 3 + hash(i, 3) * 4.4, .42); lozenge(g, 0, .9, .2, .45, srgb(SUITS[i % 4]), .8); }); }
  return done(m, g);
}
/** A broken ring of the observatory's armillary: a gold band with marks, standing in the x-y plane. */
export function armillary(r, from, to) {
  const m = createMason({ seed: 503 }), n = Math.round((to - from) * r / 1.3), q = (a, rr, z) => [Math.cos(a) * rr, Math.sin(a) * rr, z], w = r * .015, d = r * .012;
  for (let i = 0; i < n; i++) {
    const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n, k = .75 + hash(i, r) * .35;
    m.quad(q(a, r - w, d), q(a, r + w, d), q(b, r + w, d), q(b, r - w, d), GOLD, [k * .8, k, k, k * .8]); m.quad(q(a, r + w, -d), q(a, r - w, -d), q(b, r - w, -d), q(b, r + w, -d), GOLD, [k, k * .8, k * .8, k]);
    m.quad(q(a, r + w, d), q(a, r + w, -d), q(b, r + w, -d), q(b, r + w, d), GOLD, [1.1, 1.1, 1.1, 1.1]); m.quad(q(a, r - w, -d), q(a, r - w, d), q(b, r - w, d), q(b, r - w, -d), GOLD, [.55, .55, .55, .55]);
    if (i % 3 === 0) m.at(...q(a, r, 0), 0, () => m.box(0, 0, 0, w * .7, w * (i % 9 ? 2.4 : 4.5), d * 3, GOLD, .5), a - Math.PI / 2);
  }
  return m.geometry();
}
/** Morcant's gate as he brings it to the court: gold arch on spines of bone. Opening along x. */
export function boneGate(half, height) {
  const m = createMason({ seed: 509 }), g = createMason({ seed: 509 }), w = half - .3;
  for (const yaw of [0, Math.PI]) m.at(0, 0, 0, yaw, () => { m.archFrame(w * 2, height + w, .75, .42, .1, GOLD); m.archFrame(w * 2 + 1.5, height + w + .75, .3, .28, .1, BONE); });
  for (const k of [-1, 1]) { m.box(k * half, 0, 0, 1.7, .5, 1.5, CHAR_TRIM, .9); for (let r = 0; r < 5; r++) { const y = .9 + r * 1.45; m.box(k * half, y, 0, 1.15, .22, 1.05, BONE); tube(m, [[k * (half + .35), y + .4, 0], [k * (half + 1), y + .7, 0], [k * (half + 1.15), y + 1.5, 0]], [.17, .12, .01], 5, BONE); } }
  for (const yaw of [0, Math.PI]) m.at(0, height + w + .5, 0, yaw, () => g.at(0, height + w + .5, 0, yaw, () => m.at(0, 0, .35, 0, () => g.at(0, 0, .35, 0, () => skull(m, g, .62)))));
  return done(m, g);
}
export function springBasin() {
  const m = createMason({ seed: 521 }); m.band(0, .5, 1.6, 1.45, 14, FROST, .6, 1); m.band(.5, .68, 1.6, 1.6, 14, FROST_TRIM); m.disc(.68, 1.2, 1.6, 14, FROST_TRIM); m.disc(.5, 1.4, 1.6, 14, FROST_DARK, false); for (let i = 0; i < 7; i++) m.onWall(i / 7 * TAU, 1.5, .1, () => m.box(0, 0, 0, .3, .42, .3, FROST_TRIM)); return m.geometry();
}
/** The Hollow's floor: black glass, cracked from the middle out with violet light, splinters standing round the edge. */
export function hollowFloor(R) {
  const m = createMason({ seed: 541 }), g = createMason({ seed: 541 }), rings = [0, 1.8, 4, 6.4, 9, R], n = 14, j = (r, i) => (r && r < 5 ? [rings[r] * (.88 + hash(i % n, r) * .24), (i + (hash(r, i % n) - .5) * .6) / n * TAU] : [rings[r], i / n * TAU]), p = (r, i, y) => { const [d, a] = j(r, i); return spot(a, d, y); };
  g.disc(-.03, 0, R, 48, VIOLET, true, .85); // the light under the glass, seen through the cracks
  for (let r = 0; r < 5; r++) for (let i = 0; i < n; i++) {
    const c = [p(r + 1, i, 0), p(r + 1, i + 1, 0), p(r, i + 1, 0), p(r, i, 0)], mid = [0, 1, 2].map(k => c.reduce((s, v) => s + v[k], 0) / 4), gap = .04 + hash(i, r + 9) * .05, q = c.map(v => { const l = Math.hypot(mid[0] - v[0], mid[2] - v[2]) || 1; return [v[0] + (mid[0] - v[0]) / l * gap, 0, v[2] + (mid[2] - v[2]) / l * gap]; }), k = .55 + hash(r * 3, i) * .75;
    m.quad(...q, NIGHT_LIT, [k * .8, k * 1.25, k, k * .6]);
  }
  crag(m, R, 13, { seed: 77, around: 30, ledges: 8, rgb: NIGHT_LIT, low: NIGHT }); inlay(g, R - .28, R, VIOLET, { sides: 48, k: 1.2, y: .02 });
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + hash(i, 1) * .1, l = 1 + hash(i, 2) * 3.2; shard(i % 5 ? m : g, ...spot(a, R + .5 + hash(i, 3) * .9, -1), .3 + hash(i, 4) * .35, l + 1, a, .12 + hash(i, 5) * .35, i % 5 ? NIGHT_LIT : VIOLET, i % 5 ? 2 : .9); }
  return done(m, g);
}
/** A kingdom adrift in the dark: 0 Spade, 1 Clover, 2 Heart, 3 Diamond. Baked light, for an unlit material. */
export function lostKingdom(i) {
  const m = createMason({ seed: 557 + i }), g = createMason({ seed: 557 + i }), look = [[FROST, FROST_TRIM, FROST_DARK, PAINT.slate], [PAINT.sage, PAINT.sageTrim, PAINT.cliff, PAINT.emerald], [PAINT.rose, PAINT.roseTrim, PAINT.roseDark, PAINT.redTile], [PAINT.marble, PAINT.marbleTrim, PAINT.marbleDark, PAINT.teal]][i];
  const style = { stone: look[0], trim: look[1], dark: look[2], tile: look[3], glow: srgb(SUITS[i]), detail: .9 };
  crag(m, 4.2, 5.5, { seed: i * 11 + 5, around: 18, ledges: 6, rgb: mix(look[2], CRAG, .4), low: NIGHT }); m.disc(0, 0, 4.2, 18, i === 1 ? PAINT.moss : i === 0 ? PAINT.snow : look[0], true, .8);
  royalTower(m, g, 1.15, 5.6, 4, { ...style, windows: [3.4] }); for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + .5; m.at(...spot(a, 2.7), 0, () => royalTower(m, g, .6, 2.6 + k % 2, 2.2, { ...style, windows: [] })); }
  return done(m, g);
}

/** A builder's result as one group: Lambert stone and self-lit parts. */
let glowing = null, ghost = null;
export function raise(parent, made, x, y, z, { unlit = false } = {}) {
  const group = new THREE.Group(), lit = glowing ||= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); group.position.set(x, y, z); parent.add(group);
  for (const [geometry, material] of [['light' in made ? made.solid : made, unlit ? ghost ||= new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x7f7f8c }) : masonryMaterial()], [made.light, lit]]) if (geometry) { const mesh = new THREE.Mesh(geometry, material); mesh.receiveShadow = material !== lit; group.add(mesh); }
  return group;
}

// ---------------------------------------------------------------- the sky
/** Nebula and stars round the camera, in shades of the scene's fog, so distance and chaos melt into it. */
export function arenaSky({ glow = [2.6, 1.7, 3.2], from = Math.PI, seed = 0 } = {}) {
  const dome = new THREE.SphereGeometry(100, 72, 44), p = dome.attributes.position, c = new Float32Array(p.count * 3), n3 = (x, y, z) => Math.sin(x * 2.1 + seed + Math.sin(y * 2.7 + z * 1.3) * 1.4) * .5 + Math.sin(y * 4.3 - z * 3.1 + Math.sin(x * 5.1 + seed) * 1.1) * .3 + Math.sin(x * 9.7 + y * 7.9 + z * 8.3) * .2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 100, y = p.getY(i) / 100, z = p.getZ(i) / 100, cloud = Math.max(0, n3(x, y, z) * .75 + .42), side = .45 + .55 * Math.max(0, x * Math.sin(from) + z * Math.cos(from)), up = Math.min(1, Math.abs(y - .02) * 2.4);
    for (let k = 0; k < 3; k++) c[i * 3 + k] = 1 + cloud * cloud * side * (glow[k] - (y > .75 ? .4 : 0)) * (.35 + up * .65);
  }
  dome.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const tint = { value: new THREE.Color() }, cloud = { value: 1 }, raw = extra => new THREE.ShaderMaterial({ uniforms: { uTint: tint, uCloud: cloud }, depthWrite: false, ...extra });
  const mesh = new THREE.Mesh(dome, raw({ side: THREE.BackSide, vertexShader: 'attribute vec3 color; varying vec3 vC; void main(){ vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 uTint; uniform float uCloud; varying vec3 vC; void main(){ gl_FragColor = vec4(uTint * (1. + (vC - 1.) * uCloud), 1.); }' })); // written as is, like the fog
  const N = 700, s = new Float32Array(N * 3), b = new Float32Array(N);
  for (let i = 0; i < N; i++) { const y = hash(i, 1) * 1.7 - .7, a = hash(i, 2) * TAU, r = Math.sqrt(Math.max(0, 1 - y * y)); s.set([Math.sin(a) * r * 96, y * 96, Math.cos(a) * r * 96], i * 3); b[i] = Math.pow(hash(i, 3), 5) * 3 + 1.2; }
  const stars = new THREE.BufferGeometry(); stars.setAttribute('position', new THREE.BufferAttribute(s, 3)); stars.setAttribute('size', new THREE.BufferAttribute(b, 1));
  mesh.add(new THREE.Points(stars, raw({ transparent: true, blending: THREE.AdditiveBlending, vertexShader: 'attribute float size; varying float vB; void main(){ vB = min(1., size * .32); gl_PointSize = size + .6; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 uTint; varying float vB; void main(){ if (length(gl_PointCoord - .5) > .5) discard; gl_FragColor = vec4((uTint * 1.5 + .45) * vB, 1.); }' })));
  mesh.renderOrder = 1; mesh.children[0].renderOrder = -1; // after the solid things, so only the sky that shows is painted
  mesh.frustumCulled = mesh.children[0].frustumCulled = false; mesh.name = 'Arena sky';
  /** Once a frame, after the fog has its colour. calm: the clouds thin out (the finale's dawn). */
  mesh.userData.follow = (camera, fog, now = 0, calm = 0) => { cloud.value += ((calm ? .25 : 1) - cloud.value) * .01; mesh.position.copy(camera.position); mesh.rotation.y = now * .000006; tint.value.copy(fog); };
  return mesh;
}
