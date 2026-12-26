// Spade's buildings, laid by masonry.js: timber-framed houses under snow, gate and castle towers, walls, the cobbled
// avenue, lamps and pines. Every function returns { solid, light } geometries around the building's own foot;
// spade.js places them. Sizes come from models/spade.js, so what you see is what you bump into.
import { createMason, PAINT } from './masonry.js';

const GLOW = [1, .5, .14], VIOLET = [.5, .3, 1];
const done = (m, g) => ({ solid: m.geometry(), light: g.triangles ? g.geometry() : null });

/** A mullioned window on a wall facing +z; lit ones go to `g`, which must be in the same place as `m`. */
function windowAt(m, g, x, y, w, h, lit, shutters = true) {
  m.box(x, y - .12, .1, w + .5, .14, .34, PAINT.wood); m.box(x, y + .02, .14, w + .44, .09, .3, PAINT.snow, .9, 1);
  m.box(x, y + h, .06, w + .34, .18, .24, PAINT.woodDark);
  for (const s of [-1, 1]) {
    m.box(x + s * (w / 2 + .05), y, .05, .12, h, .18, PAINT.woodDark);
    if (shutters) m.box(x + s * (w / 2 + .36), y + .02, .05, .46, h - .04, .08, PAINT.shutter);
  }
  const pane = lit ? g : m, rgb = lit ? GLOW : PAINT.dark, a = w / 2;
  pane.quad([x - a, y, .05], [x + a, y, .05], [x + a, y + h, .05], [x - a, y + h, .05], rgb, lit ? [.75, .75, 1.3, 1.3] : [2, 2, 3, 3]);
  m.box(x, y, .07, .07, h, .06, PAINT.woodDark); m.box(x, y + h * .52, .07, w, .07, .06, PAINT.woodDark);
}

/** w along x, d along z, eaves at h, front +z. walls: false gives only the plinth, roof and chimney (Neris's refuge). */
export function spadeHouse(w, d, h, { walls = true, seed = 3 } = {}) {
  const m = createMason({ seed }), g = createMason({ seed }), rise = 3.9, over = 1, hw = w / 2, hd = d / 2;
  m.sides(w + .3, d + .3, fw => { m.quad([-fw / 2, 0, -.03], [fw / 2, 0, -.03], [fw / 2, .95, -.03], [-fw / 2, .95, -.03], PAINT.mortar, [.5, .5, .5, .5]); m.ashlar(fw, .95, 1.15, .48, { rgb: PAINT.frostDark, plain: true }); m.box(0, .95, -.08, fw, .1, .3, PAINT.frostTrim); if (walls) m.quad([-fw / 2, -.05, .75], [fw / 2, -.05, .75], [fw / 2 - .3, .34, .06], [-fw / 2 + .3, .34, .06], PAINT.snow, [.9, .9, 1, 1]); }, walls ? [0, 1, 2, 3] : [1, 2, 3]);
  if (walls) {
    const upper = h >= 6, both = fn => { m.sides(w, d, (fw, i) => m.flush(() => fn(m, fw, i))); };
    both((_, fw, i) => {
      m.quad([-fw / 2, .95, 0], [fw / 2, .95, 0], [fw / 2, h, 0], [-fw / 2, h, 0], PAINT.plaster, [.62, .62, .95, .95]);
      for (const x of [-fw / 2 + .2, fw / 2 - .2]) m.box(x, 1, .06, .4, h - 1, .2, PAINT.woodDark);
      for (const y of [1, upper ? 3.7 : h - .34, h - .34]) m.box(0, y, .07, fw, .3, .2, PAINT.woodDark);
      const bays = 4, bw = fw / bays;
      for (let k = 1; k < bays; k++) m.box(-fw / 2 + k * bw, upper ? 3.9 : 1.2, .05, .24, upper ? h - 4 : h - 1.4, .16, PAINT.wood);
      for (const s of [-1, 1]) m.at(s * (fw / 2 - bw * .5), upper ? 3.95 : 1.3, .05, 0, () => m.box(0, 0, 0, .2, upper ? h - 4 : 2.6, .12, PAINT.wood), s * (upper ? -.75 : -.62));
    });
    // The lit panes need the same frames, so each side is dressed in both builders at once.
    const dress = (i, fn) => m.sides(w, d, fw => g.sides(w, d, () => m.flush(() => fn(fw)), [i]), [i]);
    dress(0, fw => {
      for (const s of [-1, 1]) windowAt(m, g, s * fw * .3, 1.75, 1.35, 1.45, s < 0 || m.rnd() < .7);
      if (upper) for (const x of [-fw * .25, 0, fw * .25]) windowAt(m, g, x, 4.25, .8, 1.05, m.rnd() < .7, false);
      m.at(0, .1, .02, 0, () => { m.archFrame(1.4, 2.55, .3, .3, .1, PAINT.frostTrim); m.archFill(1.4, 2.55, .04, PAINT.wood, (u, v) => .7 + v * .4); for (const y of [.5, 1.6]) m.box(0, y, .06, 1.2, .1, .06, PAINT.iron); m.box(.42, 1.05, .1, .1, .14, .1, PAINT.gold); });
      m.box(0, -.1, .75, 2.4, .26, 1.1, PAINT.frostTrim, .94); m.box(0, .16, .75, 2.1, .06, .9, PAINT.snow, .9);
      m.box(0, 2.95, .55, 2.5, .12, 1.1, PAINT.woodDark); m.box(0, 3.07, .55, 2.6, .16, 1.2, PAINT.snow, .9, 1); // porch
      for (const s of [-1, 1]) m.at(s * 1.05, 2.3, .3, 0, () => m.box(0, 0, 0, .14, .8, .14, PAINT.wood), 0, .7);
      m.box(1.35, 1.95, .3, .06, .06, .5, PAINT.iron); g.box(1.35, 1.55, .5, .2, .32, .2, GLOW, 1, 1.2); m.box(1.35, 1.87, .5, .3, .12, .3, PAINT.iron, .3);
    });
    for (const i of [1, 3]) dress(i, fw => { windowAt(m, g, fw * (i === 1 ? .12 : -.12), 1.75, 1.2, 1.4, m.rnd() < .5); });
  }
  else m.sides(w + .38, d + .38, (fw, i) => { // the refuge: a timber skin outside its own walls, clear of the doorway
    const t = h - .3, half = fw / 2;
    for (const [a, b, y] of i ? [[-half, half, 0]] : [[-half, -1.65, 0], [1.65, half, 0], [-1.65, 1.65, 3.2]]) {
      m.quad([a, y, .01], [b, y, .01], [b, t, .01], [a, t, .01], PAINT.plaster, [.7, .7, .95, .95]);
      for (const x of [a + .15, b - .15]) if (!y) m.box(x, 0, .06, .3, t, .16, PAINT.woodDark);
      if (i % 2) m.at((a + b) / 2 - (b - a) * .3, .2, .04, 0, () => m.box(0, 0, 0, .2, Math.min(3.4, (b - a) * 1.1), .1, PAINT.wood), -.62);
    }
    m.box(0, 3.2, .06, i ? fw : 3.5, .28, .18, PAINT.woodDark); m.box(0, t - .3, .06, fw, .3, .2, PAINT.woodDark);
    if (i) g.sides(w + .38, d + .38, () => { for (const x of [-2.6, 2.6]) windowAt(m, g, x, 1.4, 1.1, 1.25, true); }, [i]);
  });
  // Gables with a loft window
  for (const [i, z] of [[0, hd], [1, -hd]]) {
    const turn = i ? Math.PI : 0, inside = fn => { m.at(0, h, z, turn, () => g.at(0, h, z, turn, fn)); };
    inside(() => {
      m.tri([-hw, 0, 0], [hw, 0, 0], [0, rise - .1, 0], PAINT.plaster, [.8, .8, .55]);
      m.box(0, -.1, .06, w, .28, .2, PAINT.woodDark); m.box(0, 0, .05, .26, rise - .3, .16, PAINT.wood); m.box(0, rise * .5, .06, w * .48, .2, .16, PAINT.wood);
      if (!i) { m.at(0, .55, .06, 0, () => m.archFrame(.7, 1.1, .14, .16, .05, PAINT.wood)); g.archFill(.7, 1.1, .1, GLOW, () => 0); g.at(0, .55, .1, 0, () => g.archFill(.7, 1.1, .02, GLOW, (u, v) => .8 + v * .5)); }
    });
  }
  // Roof: tiles show along the eaves, snow above
  const X = hw + over, Z = hd + over, y0 = h - .42, top = h + rise, bend = t => y0 + (top - y0) * (t * .86 + t * t * .14);
  for (const s of [-1, 1]) {
    const P = (a, t) => [s * X * (1 - t), bend(t), s * (Z - a * 2 * Z)];
    m.slope(P, 9, 9, { snow: .34, depth: .3 });
    m.quad([s * X, y0 - .06, -s * Z], [s * X, y0 - .06, s * Z], [0, top - .1, s * Z], [0, top - .1, -s * Z], PAINT.woodDark, [.6, .6, .5, .5]); // underside
    const angle = Math.atan2(top - y0, X), len = Math.hypot(top - y0, X) + .1;
    for (const z of [-Z, Z]) m.at(s * X / 2, (y0 + top) / 2 - .12, z, 0, () => m.box(0, 0, 0, len, .3, .14, PAINT.wood), -s * angle);
    for (let k = 0; k < 9; k++) { const z = -Z + .4 + (k + m.rnd() * .7) * (2 * Z / 9), L = .3 + m.rnd() * .55; m.tri([s * (X + .02), y0, z + s * .07], [s * (X + .02), y0, z - s * .07], [s * (X + .02), y0 - L, z], PAINT.snow, [1, 1, .8]); }
  }
  m.box(0, top + .02, 0, .5, .3, 2 * Z + .1, PAINT.snow, .5, 1);
  // Chimney
  m.at(-hw * .45, h + .9, -hd * .3, 0, () => { m.sides(1.1, 1.1, fw => m.ashlar(fw, 3.6, .55, .45, { rgb: PAINT.frostDark, plain: true })); m.box(0, 0, 0, 1.06, 3.6, 1.06, PAINT.mortar, 1, .5); m.box(0, 3.6, 0, 1.4, .24, 1.4, PAINT.frostTrim); m.box(0, 3.84, 0, 1.3, .2, 1.3, PAINT.snow, .8, 1); for (const x of [-.25, .25]) m.box(x, 3.9, 0, .3, .5, .3, PAINT.shutter, .8); });
  return done(m, g);
}

/** Battlements round a w x d top at height y: corbels, a projecting walk, merlons under snow. */
function battlements(m, w, d, y, { rgb = PAINT.frost, step = 1.7 } = {}) {
  m.sides(w, d, fw => m.flush(() => { for (let x = -fw / 2 + .5; x < fw / 2; x += step) m.box(x, y - .9, .22, .55, .95, .85, PAINT.frostTrim); }));
  m.box(0, y, 0, w + 1.5, .45, d + 1.5, PAINT.frostTrim);
  m.sides(w + 1.3, d + 1.3, fw => {
    m.box(0, y + .45, -.25, fw, .7, .5, rgb);
    const n = Math.max(2, Math.round(fw / step)); for (let i = 0; i < n; i++) { const x = -fw / 2 + (i + .5) * fw / n; m.box(x, y + 1.15, -.25, fw / n * .58, .8, .5, rgb); m.box(x, y + 1.95, -.25, fw / n * .64, .16, .58, PAINT.snow, .8, 1); }
  });
}
/** A pointed four-sided spire with a flared foot, snow on its upper part and a gold tip. */
function spire(m, w, y, h, plain = false, snow = .42) {
  const r = t => w / 2 * (Math.pow(1 - t, 1.18));
  m.at(0, y, 0, 0, () => { for (let i = 0; i < 4; i++) m.at(0, 0, 0, i * Math.PI / 2, () => m.slope((s, t) => [(s - .5) * 2 * r(t), t * h, r(t)], plain ? 9 : 12, plain ? 6 : 8, { rgb: PAINT.night, snow, depth: .26, edge: .1 })); });
  m.band(y + h - .3, y + h + .3, .1, .3, 6, PAINT.gold); m.band(y + h + .3, y + h + 1.6, .3, .01, 6, PAINT.gold);
}

/** A square tower on w with walls h tall; the battlements stand above h and the spire reaches about h + 13. */
export function spadeTower(w, h, { block = 1.6, plain = false, windows = 3, spireHeight = 11, seed = 5, base = true, depth = w, spots = Array.from({ length: windows }, (_, i) => h * (.3 + i * .62 / windows)) } = {}) {
  const tint = (x, y, z, c) => { const k = .8 + Math.min(1, Math.max(0, y) / 5) * .2; for (let i = 0; i < 3; i++) c[i] *= k; };
  const m = createMason({ seed, tint }), g = createMason({ seed }), W = 1.1, H = 2.4;
  m.sides(w, depth, (fw, i) => {
    const slits = i === 2 ? [] : spots;
    m.quad([-fw / 2, 0, -.06], [fw / 2, 0, -.06], [fw / 2, h, -.06], [-fw / 2, h, -.06], PAINT.mortar, [.6, .6, .6, .6]);
    if (plain && i === 2) { m.quad([-fw / 2, 0, 0], [fw / 2, 0, 0], [fw / 2, h, 0], [-fw / 2, h, 0], PAINT.frost, [.6, .6, .95, .95]); return; } // the castle's back, seen by nobody
    m.ashlar(fw, h, block, block * .56, { rgb: PAINT.frost, plain: plain || i > 0, relief: .12, joint: .06, skip: (x0, y0, x1, y1) => slits.some(y => x1 > -.75 && x0 < .75 && y1 > y && y0 < y + H + .3) });
    for (const y of slits) m.at(0, y, 0, 0, () => { m.archFrame(W, H, .32, .24, .1, PAINT.frostTrim); m.box(0, -.22, .16, 2, .22, .5, PAINT.frostTrim); m.box(0, 0, .02, .09, H, .08, PAINT.iron); m.box(0, H * .5, .02, W, .09, .08, PAINT.iron); m.box(0, 0, .2, 1.9, .1, .4, PAINT.snow, .9, 1); });
    const Q = plain ? 3 : 1.4;
    m.flush(() => { for (const x of [-fw / 2, fw / 2]) for (let k = 0; k * Q < h - 1; k++) m.box(x - Math.sign(x) * (k % 2 ? .4 : .6), k * Q, .06, k % 2 ? .9 : 1.3, Q - .06, .28, PAINT.frostTrim, .98); });
    if (base) { m.quad([-fw / 2 - .7, 0, .7], [fw / 2 + .7, 0, .7], [fw / 2 + .1, 2.2, .1], [-fw / 2 - .1, 2.2, .1], PAINT.frostDark, [.7, .7, 1.1, 1.1]); m.box(0, 2.2, .05, fw + .5, .24, .5, PAINT.frostTrim); }
    m.box(0, h * .62 + 1.6, .1, fw + .2, .3, .4, PAINT.frostTrim);
  });
  g.sides(w, depth, () => { for (const y of spots) g.at(0, y, 0, 0, () => g.archFill(W, H, 0, GLOW, (u, v) => .65 + v * .6)); }, [0, 1, 3]);
  battlements(m, w, depth, h, { step: plain ? 2.3 : 1.7 });
  if (spireHeight) {
    m.sides(w - 1.2, depth - 1.2, fw => m.ashlar(fw, 1.7, block, .85, { rgb: PAINT.frostDark, plain: true }));
    m.at(0, 0, 0, 0, () => spire(m, Math.min(w, depth) + 1, h + 1.7, spireHeight, plain));
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.at(x * (w / 2 + .25), h + .45, z * (depth / 2 + .25), 0, () => { m.box(0, 0, 0, 1.1, 2.3, 1.1, PAINT.frost); m.box(0, 2.3, 0, 1.4, .2, 1.4, PAINT.frostTrim); m.box(0, 2.5, 0, 1.2, 2.1, 1.2, PAINT.slate, .04); m.box(0, 3.5, 0, .72, 1.3, .72, PAINT.snow, .04, 1); });
  }
  return done(m, g);
}

/** A stone wall w along x, d deep, h tall, with battlements; front +z and back dressed. */
export function spadeWall(w, h, d, { block = 1.8, crown = true, faces = [0, 2], plain = false, seed = 8 } = {}) {
  const m = createMason({ seed });
  m.sides(w, d, fw => { if (plain) m.quad([-fw / 2, 0, -.03], [fw / 2, 0, -.03], [fw / 2, h, -.03], [-fw / 2, h, -.03], PAINT.mortar, [.6, .6, .6, .6]); m.ashlar(fw, h, block, block * .56, { rgb: PAINT.frost, plain, relief: .12, joint: .06 }); m.box(0, 0, .1, fw, .5, .4, PAINT.frostDark); }, faces);
  if (crown) { m.box(0, h, 0, w, .3, d + .5, PAINT.frostTrim); for (const z of [-d / 2, d / 2]) for (let i = 0, n = Math.round(w / 2); i < n; i++) { const x = -w / 2 + (i + .5) * w / n; m.box(x, h + .3, z, w / n * .58, .95, .55, PAINT.frost); m.box(x, h + 1.25, z, w / n * .64, .16, .62, PAINT.snow, .8, 1); } }
  else { m.box(0, h, 0, w + .2, .35, d + .5, PAINT.frostTrim); m.box(0, h + .35, 0, w, .25, d + .2, PAINT.snow, .96, 1); }
  return done(m, createMason());
}

/** A castle wing's outer walls: tall paired windows between buttresses, a snowy parapet. Front +z is w wide. */
export function spadeWing(w, h, d, faces = [0, 1, 3], seed = 13) {
  const m = createMason({ seed }), g = createMason({ seed }), W = 1.5, H = 5.4, sill = 6.5;
  m.sides(w, d, fw => {
    const bays = Math.max(1, Math.round(fw / 9)), bw = fw / bays, at = Array.from({ length: bays }, (_, i) => -fw / 2 + (i + .5) * bw);
    m.quad([-fw / 2, 0, -.05], [fw / 2, 0, -.05], [fw / 2, h, -.05], [-fw / 2, h, -.05], PAINT.mortar, [.6, .6, .6, .6]);
    m.ashlar(fw, h, 2.5, 1.45, { plain: true, rgb: PAINT.frost, relief: .14, joint: .07, skip: (x0, y0, x1, y1) => fw > 6 && at.some(x => x1 > x - 1 && x0 < x + 1 && y1 > sill && y0 < sill + H + .3) });
    if (fw > 6) for (const x of at) m.at(x, sill, 0, 0, () => { m.archFrame(W, H, .45, .3, .1, PAINT.frostTrim); m.box(0, -.3, .2, 2.8, .3, .7, PAINT.frostTrim); m.box(0, 0, .28, 2.6, .14, .55, PAINT.snow, .9, 1); m.box(0, 0, .03, .12, H, .1, PAINT.iron); for (const y of [1.5, 3.2]) m.box(0, y, .03, W, .1, .1, PAINT.iron); });
    for (let i = 0; i <= bays; i++) { const x = -fw / 2 + i * bw; m.box(x, 0, .35, 1.4, h * .55, 1.3, PAINT.frostDark, .92); m.box(x, h * .55, .3, 1.2, h * .28, .9, PAINT.frost, .8); m.box(x, h * .83, .3, .95, .3, .8, PAINT.snow, .6, 1); }
    m.box(0, 4.6, .1, fw, .35, .45, PAINT.frostTrim); m.box(0, h - .6, .15, fw + .3, .5, .7, PAINT.frostTrim);
    for (let i = 0, n = Math.round(fw / 3); i < n; i++) { const x = -fw / 2 + (i + .5) * fw / n; m.box(x, h - .1, .1, 1.3, 1.2, .6, PAINT.frost); m.box(x, h + 1.1, .1, 1.4, .18, .7, PAINT.snow, .8, 1); }
  }, faces);
  g.sides(w, d, fw => { const bays = Math.max(1, Math.round(fw / 9)); if (fw > 6) for (let i = 0; i < bays; i++) g.at(-fw / 2 + (i + .5) * fw / bays, sill, 0, 0, () => g.archFill(W, H, .01, GLOW, (u, v) => .5 + v * .6)); }, faces);
  return done(m, g);
}

/** The great hall's front around its doorway (12 m wide, 11 tall): facing +z, foot at the floor. */
export function spadeHallFront(w = 32, h = 20, door = 12, doorHeight = 11) {
  const m = createMason({ seed: 17 }), g = createMason({ seed: 17 });
  m.ashlar(w, h, 2, 1.15, { rgb: PAINT.frost, relief: .14, joint: .07, skip: (x0, y0, x1, y1) => (x1 > -door / 2 - .2 && x0 < door / 2 + .2 && y0 < doorHeight + .3) || (y1 > 12.2 && y0 < 18.6 && Math.abs((x0 + x1) / 2) < 3.1) });
  m.quad([-4, doorHeight, .01], [4, doorHeight, .01], [4, h, .01], [-4, h, .01], PAINT.frostDark, [.7, .7, .7, .7]);
  for (const s of [-1, 1]) {
    m.box(s * (door / 2 + .55), 0, .35, 1.3, doorHeight, .9, PAINT.frostTrim); m.box(s * (door / 2 + 1.7), 0, .6, 1.1, doorHeight + 1.5, 1.4, PAINT.frostDark, .9); m.box(s * (door / 2 + 1.7), doorHeight + 1.5, .6, 1, 2.4, 1, PAINT.slate, .05); m.box(s * (door / 2 + 1.7), doorHeight + 2.6, .6, .62, 1.4, .62, PAINT.snow, .05, 1);
    m.at(s * 11.6, 6, .3, 0, () => { m.box(0, 9.3, .1, 3.2, .2, .2, PAINT.gold); });
  }
  m.box(0, doorHeight, .4, door + 2.4, .8, 1, PAINT.frostTrim); m.box(0, doorHeight + .8, .4, door + 2.2, .2, .9, PAINT.snow, .97, 1);
  // Rose window: a violet spade-kingdom wheel over the door
  m.at(0, 15.4, .05, 0, () => g.at(0, 15.4, .05, 0, () => {
    const n = 16, R = 2.6, q = (a, r, z) => [Math.sin(a) * r, Math.cos(a) * r, z];
    for (let i = 0; i < n; i++) { const a = -i / n * Math.PI * 2, b = -(i + 1) / n * Math.PI * 2; g.tri([0, 0, .1], q(a, R, .1), q(b, R, .1), VIOLET, [1.5, .7, .7]); m.quad(q(a, R, .5), q(a, R + .6, .5), q(b, R + .6, .5), q(b, R, .5), PAINT.frostTrim, [1.1, .9, .9, 1.1]); m.quad(q(a, R, .1), q(a, R, .5), q(b, R, .5), q(b, R, .1), PAINT.frostTrim, [.4, .8, .8, .4]); m.quad(q(a, R + .6, .5), q(a, R + .6, 0), q(b, R + .6, 0), q(b, R + .6, .5), PAINT.frostTrim, [.8, .5, .5, .8]); }
    for (let i = 0; i < 8; i++) m.at(0, 0, .16, 0, () => m.box(0, .3, 0, .13, R - .3, .12, PAINT.frostTrim), i * Math.PI / 4);
    m.at(0, -.4, .2, 0, () => m.box(0, 0, 0, .8, .8, .16, PAINT.gold), 0);
  }));
  return done(m, g);
}

/** The avenue: worn slabs following the slope, darker at the joints, kerbs along both sides. height(u) is the ground. */
export function spadeAvenue(length, half, height) {
  const m = createMason({ seed: 23 }), du = 1.55;
  for (let r = 0, u = 0; u < length; r++, u += du) {
    const a = Math.min(length, u + du), y0 = height(u), y1 = height(a), n = 8, dv = 2 * half / n;
    m.quad([-u, y0, half], [-u, y0, -half], [-a, y1, -half], [-a, y1, half], PAINT.frostDark, [.42, .42, .42, .42]);
    for (let i = r % 2 ? -.5 : 0; i < n; i++) {
      const v0 = -half + Math.max(0, i) * dv + .06, v1 = -half + Math.min(n, i + 1) * dv - .06, edge = Math.abs((v0 + v1) / 2) / half, snowy = m.rnd() < edge * edge * .75, k = snowy ? .95 : .72 + m.rnd() * .34;
      m.quad([-u - .06, y0 + .035, v1], [-u - .06, y0 + .035, v0], [-a + .06, y1 + .035, v0], [-a + .06, y1 + .035, v1], snowy ? PAINT.snow : PAINT.frost, [k, k * .92, k, k * 1.05]);
    }
    for (const s of [-1, 1]) m.box(-(u + a) / 2, Math.min(y0, y1) - .1, s * (half + .2), du * .94, .34 + Math.abs(y1 - y0), .4, r % 3 ? PAINT.frost : PAINT.frostTrim);
  }
  return done(m, createMason());
}

/** A seven-sided peak (radius 1, height 1, foot at 0) inside the collision cone of models/spade.js, snow above a ragged line. */
export function spadePeak() {
  const m = createMason({ seed: 31 }), rings = 9, n = 28, P = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings, row = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, k = (a % (Math.PI * 2 / 7)) - Math.PI / 7, flat = Math.cos(Math.PI / 7) / Math.cos(k);
      const R = (1 - t) * flat * (r && r < rings ? .84 + m.rnd() * .2 * (i % 2 ? .6 : 1) : 1);
      row.push([Math.sin(a) * R, t, Math.cos(a) * R]);
    }
    P.push(row);
  }
  const line = Array.from({ length: n }, () => .3 + m.rnd() * .24);
  for (let r = 0; r < rings; r++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, snowy = (r + .5) / rings > line[i], k = .8 + m.rnd() * .3;
    m.quad(P[r][i], P[r][j], P[r + 1][j], P[r + 1][i], snowy ? PAINT.snow : PAINT.rock, snowy ? [k * .8, k * .8, .95, .95] : [k * .7, k * .7, k, k]);
  }
  return done(m, createMason());
}

export function spadeLamp() {
  const m = createMason({ seed: 27 }), g = createMason();
  m.box(0, 0, 0, .8, .35, .8, PAINT.frostDark, .85); m.box(0, .35, 0, .5, .5, .5, PAINT.frostTrim, .6); m.band(.7, 3.5, .1, .08, 6, PAINT.iron); m.box(0, 3.45, 0, .7, .08, .7, PAINT.iron);
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(x * .28, 3.53, z * .28, .06, .75, .06, PAINT.iron);
  g.box(0, 3.56, 0, .42, .66, .42, GLOW, .85, 1.3); m.box(0, 4.26, 0, .95, .4, .95, PAINT.iron, .2); m.box(0, 4.42, 0, .66, .3, .66, PAINT.snow, .2, 1);
  return done(m, g);
}

export function spadePine() {
  const m = createMason({ seed: 29 }); m.band(0, 1.6, .28, .2, 6, PAINT.woodDark);
  for (let k = 0; k < 4; k++) { const y = 1.1 + k * 1.45, r = 2 - k * .42; m.band(y, y + 2.1, r, r * .22, 8, PAINT.pine, .55, 1); m.disc(y, .1, r, 8, PAINT.pine, false, .4); m.band(y + .75, y + 2.15, r * .74, r * .2, 8, PAINT.snow, .85, 1.05); }
  return done(m, createMason());
}

/** The border anchor's plaza: a ringed pavement, four brazier posts and a tiered plinth with claws closing over the
 *  crystal heart (4 m up). light is white: borderAnchor.js tints it violet while the town is bound, gold once free. */
export function spadeAnchorPlaza() {
  const m = createMason({ seed: 37 }), g = createMason({ seed: 37 }), W = [1, 1, 1], BLACK = PAINT.frostDark.map(v => v * .55), q = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], TAU = Math.PI * 2;
  m.disc(.03, 0, 6.4, 32, PAINT.frostDark, true, .4); m.disc(.22, 6.3, 6.68, 32, PAINT.frostTrim);
  m.band(-2.6, .2, 6.8, 6.55, 32, PAINT.frostDark, .4, .5); m.roundWall({ y0: -2.6, y1: .2, courses: 5, around: 34, radius: y => 6.58 - y * .09, rgb: PAINT.frost, plain: true, relief: .06 }); // holds the slope back
  for (const [r0, r1, n] of [[1.5, 2.7, 12], [2.7, 3.85, 18], [4.25, 5.3, 24], [5.3, 6.3, 30]]) for (let i = 0; i < n; i++) {
    const a = (i + (n % 4 ? .5 : 0)) / n * TAU, b = a + TAU / n, e = .03 / r0, k = .72 + m.rnd() * .36, snowy = r0 > 4 && m.rnd() < .22, rgb = snowy ? PAINT.snow : i % 3 ? PAINT.frost : PAINT.frostDark;
    m.quad(q(a + e, r1 - .03, .07), q(b - e, r1 - .03, .07), q(b - e, r0 + .03, .07), q(a + e, r0 + .03, .07), rgb, snowy ? [.9, .9, .95, .95] : [k, k * .94, k, k * 1.05]);
  }
  // The rune ring, and four channels that carry the town's stolen light in along the chains.
  for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, b = a + TAU / 48; if (i % 6 !== 5) g.quad(q(a, 4.19, .08), q(b, 4.19, .08), q(b, 4.1, .08), q(a, 4.1, .08), W, [1.5, 1.5, 1.5, 1.5]); g.quad(q(a, 3.96, .08), q(b, 3.96, .08), q(b, 3.91, .08), q(a, 3.91, .08), W, [.6, .6, .6, .6]); }
  for (let i = 0; i < 16; i++) g.at(0, 0, 0, (i + .5) / 16 * TAU, () => { const s = .17, z = 4.03; if (i % 2) g.quad([-s, .09, z], [0, .09, z + s * .6], [s, .09, z], [0, .09, z - s * .6], W, [1.2, 1.2, 1.2, 1.2]); else g.tri([-s, .09, z + .06], [s, .09, z + .06], [0, .09, z - .07], W, [1.2, 1.2, 1.2]); });
  for (let i = 0; i < 4; i++) g.at(0, 0, 0, (i + .5) * Math.PI / 2, () => { for (const x of [-.15, .15]) g.quad([x - .045, .085, 6.3], [x + .045, .085, 6.3], [x + .045, .085, 1.9], [x - .045, .085, 1.9], W, [.6, .6, 1.5, 1.5]); });
  for (const x of [-5, 5]) for (const z of [-5, 5]) m.at(x, 0, z, 0, () => {
    m.box(0, -2, 0, 1, 2.45, 1, PAINT.frostDark); m.box(0, .45, 0, .92, .16, .92, PAINT.frostTrim, .86); m.box(0, .61, 0, .7, 1.4, .7, PAINT.frost, .94);
    m.sides(.7, .7, () => m.flush(() => { m.box(0, .75, .03, .34, .9, .08, PAINT.frostDark); m.tri([-.17, 1.65, .07], [.17, 1.65, .07], [0, 1.95, .07], PAINT.frostTrim); }));
    m.box(0, 2.01, 0, .72, .22, .72, PAINT.frostTrim, 1.36); m.box(0, 2.23, 0, 1, .17, 1, PAINT.frostTrim);
    m.sides(.92, .92, () => { m.box(0, .5, .02, .5, .1, .06, PAINT.snow, .8, 1); });
  });
  // Plinth: a coursed black block (3.2 m, as the collision box), a trim, and a stepped foot for the obelisk.
  m.sides(3.1, 3.1, fw => { m.quad([-fw / 2, 0, 0], [fw / 2, 0, 0], [fw / 2, .95, 0], [-fw / 2, .95, 0], PAINT.mortar, [.5, .5, .5, .5]); m.ashlar(fw, .9, .8, .3, { rgb: BLACK, relief: .06, joint: .03 }); });
  m.box(0, .9, 0, 3.4, .16, 3.4, PAINT.frostTrim); m.box(0, 1.06, 0, 2.5, .2, 2.5, BLACK); m.box(0, 1.26, 0, 1.9, .2, 1.9, BLACK);
  const P = [[1.75, .95, .34], [2.12, 1.9, .3], [2.32, 3, .26], [2.3, 4.2, .22], [1.98, 5.3, .17], [1.45, 6.1, .11], [.95, 6.5, .02]];
  for (let c = 0; c < 4; c++) {
    const at = fn => { m.at(0, 0, 0, (c + .5) * Math.PI / 2, () => g.at(0, 0, 0, (c + .5) * Math.PI / 2, fn)); };
    at(() => { for (let i = 0; i + 1 < P.length; i++) {
      const ring = ([r, y, s]) => [[0, y, r + s * 1.1], [s * .8, y, r], [0, y, r - s * .8], [-s * .8, y, r]], a = ring(P[i]), b = ring(P[i + 1]), k = .8 + i * .12;
      for (let j = 0; j < 4; j++) { const n = (j + 1) % 4; m.quad(a[j], a[n], b[n], b[j], BLACK, j < 1 || j > 2 ? [k * 1.5, k * 1.1, k * 1.2, k * 1.6] : [k * .8, k * .8, k, k]); }
      if (i < 5) { const [r, y, s] = P[i], [r2, y2, s2] = P[i + 1], z = r - s * .8 - .02, z2 = r2 - s2 * .8 - .02; g.quad([.05, y + .1, z], [-.05, y + .1, z], [-.05, y2 - .1, z2], [.05, y2 - .1, z2], W, [1.4, 1.4, 1.4, 1.4]); }
      if (i % 2) m.tri([-.06, P[i][1], P[i][0] + P[i][2]], [.06, P[i][1], P[i][0] + P[i][2]], [0, P[i][1] + .45, P[i][0] + P[i][2] + .42], BLACK, [1.2, 1.2, 2]), m.tri([.06, P[i][1], P[i][0] + P[i][2]], [-.06, P[i][1], P[i][0] + P[i][2]], [0, P[i][1] + .45, P[i][0] + P[i][2] + .42], BLACK, [.7, .7, 1.2]); // thorns
    } });
  }
  const pool = createMason(); // added light on the stones: under the crystal, and round each brazier
  const glow = (x, z, r, k) => { for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, b = a + TAU / 24; pool.tri([x, .11, z], [x + Math.sin(a) * r, .11, z + Math.cos(a) * r], [x + Math.sin(b) * r, .11, z + Math.cos(b) * r], W, [k, 0, 0]); } };
  glow(0, 0, 6.2, .5); for (const x of [-5, 5]) for (const z of [-5, 5]) pool.at(x, 0, z, 0, () => pool.sides(.74, .74, () => pool.quad([-.36, .6, .02], [.36, .6, .02], [.36, 2.05, .02], [-.36, 2.05, .02], W, [0, 0, .32, .32])));
  return { ...done(m, g), glow: pool.geometry() };
}

/** Flagstones draped over the ground: x0..x1 wide, along z from z0 to z1, with some left out along the ragged edges. */
export function spadePath(x0, x1, z0, z1, ground) {
  const m = createMason({ seed: 43 }), cols = 4, w = (x1 - x0) / cols, rows = Math.round(Math.abs(z1 - z0) / 1.05), d = (z1 - z0) / rows, y = (x, z, up) => [x, ground(x, z) + up, z];
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const shift = (r % 2 ? .22 : -.22) * w, a = x0 + i * w + shift, b = a + w, c = z0 + r * d, e = c + d, edge = i === 0 || i === cols - 1;
    if (edge && m.rnd() < .28) continue;
    const j = .05, lo = Math.min(c, e) + j, hi = Math.max(c, e) - j, k = .75 + m.rnd() * .34, snowy = m.rnd() < (edge ? .35 : .1);
    m.quad(y(a, hi + j, .045), y(b, hi + j, .045), y(b, lo - j, .045), y(a, lo - j, .045), PAINT.frostDark, [.5, .5, .5, .5]);
    m.quad(y(a + j, hi, .08), y(b - j, hi, .08), y(b - j, lo, .08), y(a + j, lo, .08), snowy ? PAINT.snow : PAINT.frost, snowy ? [.9, .9, .95, .95] : [k, k * .93, k, k * 1.05]);
  }
  return done(m, createMason());
}
