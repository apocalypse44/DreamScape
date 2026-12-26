// Diamond's buildings, laid by masonry.js. The royal mesa: cream stone, teal tiles and gold. Artificers' Row: plaster
// and timber under copper tiles. Every function returns { solid, light } geometries standing on y = 0; the files that
// place them keep their own collision, which comes from models/diamond*.js.
import { createMason, PAINT } from './masonry.js';
import { bakeLight } from './spadeInterior.js';

const TAU = Math.PI * 2, GLOW = [1, .52, .16], SKYLIT = [.3, .78, .95], EMBER = [2.2, .62, .12];
const done = (m, g) => ({ solid: m.geometry(), light: g.triangles ? g.geometry() : null });
const both = (m, g) => (x, y, z, yaw, fn) => m.at(x, y, z, yaw, () => g.at(x, y, z, yaw, fn));

/** A cut stud on a wall facing +z: the kingdom's mark. */
function jewel(m, x, y, z, s, rgb = PAINT.gold) {
  const T = [x, y + s * 1.3, z], B = [x, y - s * 1.3, z], L = [x - s, y, z], R = [x + s, y, z], C = [x, y, z + s * .5];
  m.tri(L, C, T, rgb, [.9, 1.3, 1.1]); m.tri(C, R, T, rgb, [1.1, .8, .9]); m.tri(B, C, L, rgb, [.6, .9, .7]); m.tri(B, R, C, rgb, [.45, .5, .7]);
}
/** A round-headed window standing on a wall facing +z, lit from inside. */
export function windowOn(m, g, x, y, w, h, { rgb = GLOW, trim = PAINT.marbleTrim } = {}) {
  both(m, g)(x, y, 0, 0, () => {
    m.archFrame(w, h, .22, .24, .1, trim); m.box(0, -.16, .14, w + .7, .16, .4, trim); m.box(0, 0, .13, .07, h, .06, PAINT.iron); m.box(0, h * .5, .13, w, .07, .06, PAINT.iron);
    g.archFill(w, h, .11, rgb, (u, v) => .55 + v * .75);
  });
}

/** A round tower r wide and h tall; its tiled roof reaches h + roof. windows: heights, each lit on four sides. */
export function royalTower(m, g, r, h, roof, { windows = [h * .55], from = 0, tile = PAINT.teal, detail = 1, stone = PAINT.marble, trim = PAINT.marbleTrim, dark = PAINT.marbleDark, glow = GLOW } = {}) {
  const sides = 14, around = Math.max(8, Math.round(TAU * r / (1.5 / detail))), out = r + .42;
  m.band(from, from + 1.7, r * 1.18, r * 1.03, sides, dark, .6, 1); m.band(from + 1.7, from + 2, r + .16, r + .16, sides, trim); m.disc(from + 2, r - .1, r + .16, sides, trim);
  m.band(from, h, r * .93, r * .93, sides, dark, .55, .7);
  m.roundWall({ y0: from + 2, y1: h - .9, courses: Math.max(3, Math.round((h - from - 2.9) / (.85 / detail))), around, radius: () => r, rgb: stone, plain: true, relief: .05 });
  for (const y of [h * .8, h - .95]) { m.band(y, y + .26, r + .14, r + .14, sides, PAINT.gold, .8, 1.2); m.disc(y + .26, r - .1, r + .14, sides, PAINT.gold); m.disc(y, r - .1, r + .14, sides, PAINT.gold, false); }
  for (let i = 0, n = Math.max(6, Math.round(TAU * r / 1.1)); i < n; i++) m.onWall(i / n * TAU, r, h - .65, () => m.flush(() => m.box(0, 0, .2, .32, .65, .42, trim, 1, .85)));
  m.band(h, h + .95, out, out, sides, stone, .85, 1.1); m.disc(h, r - .1, out, sides, trim, false); m.disc(h + .95, r - .3, out, sides, trim);
  for (let i = 0, n = Math.max(6, Math.round(TAU * r / 1.5)); i < n; i++) m.onWall((i + .5) / n * TAU, out - .22, h + .95, () => m.box(0, 0, 0, TAU * out / n * .52, .6, .42, trim));
  for (const y of windows) for (let k = 0; k < 4; k++) both(m, g)(0, 0, 0, k * TAU / 4 + TAU / 8, () => both(m, g)(0, 0, r, 0, () => windowOn(m, g, 0, y, Math.min(1, r * .42), Math.min(2.3, r * .95), { rgb: glow, trim })));
  const R = r + .12, foot = h + 1; // the roof rises inside the parapet
  m.band(foot - .1, foot + .5, r - .15, r - .15, sides, dark);
  m.tiles({ y0: foot + .4, y1: h + roof, rows: Math.max(6, Math.round(roof / (.62 / detail))), around: Math.max(10, Math.round(TAU * R / .7)), radius: t => R * Math.pow(1 - t, 1.12) + .02, rgb: tile });
  m.band(h + roof - .25, h + roof + .15, .06, .24, 6, PAINT.gold); m.band(h + roof + .15, h + roof + .5, .24, .05, 6, PAINT.gold);
}

/** A curtain wall w long, h tall and 1.6 deep along x, dressed on both faces. */
function curtain(m, w, h) {
  const n = Math.max(1, Math.round(w / 5.2)), bay = w / n;
  m.sides(w, 1.6, (fw, side) => {
    m.quad([-w / 2, 0, -.04], [w / 2, 0, -.04], [w / 2, h, -.04], [-w / 2, h, -.04], PAINT.marbleDark, [.5, .5, .65, .65]);
    m.ashlar(w, h, 1.6, .9, { rgb: PAINT.marble, plain: true, relief: .05 });
    m.flush(() => {
      m.box(0, 0, .12, w, .7, .3, PAINT.marbleDark); m.box(0, .7, .1, w, .14, .28, PAINT.marbleTrim); m.box(0, h - 1.15, .06, w, .2, .2, PAINT.gold);
      for (let i = 0; i <= n; i++) { const x = -w / 2 + i * bay; m.box(x, 0, .22, 1, h * .72, .55, PAINT.marble); m.box(x, h * .72, .2, 1.1, .16, .6, PAINT.marbleTrim); m.box(x, h * .72 + .16, .16, .8, .9, .4, PAINT.marble, .4); }
    });
    if (side === 2 && w > 9) return; // the pennants hang on the front
    for (let i = 0; i < n; i++) m.at(-w / 2 + (i + .5) * bay, 1.5, .06, 0, () => { m.archFrame(1.9, 3.3, .24, .16, .05, PAINT.marbleTrim); m.archFill(1.9, 3.3, .02, PAINT.teal, (u, v) => .55 + v * .5); jewel(m, 0, 1.75, .05, .5); });
  }, [0, 2]);
  m.box(0, h, 0, w, .3, 2.1, PAINT.marbleTrim);
  for (const z of [-.8, .8]) for (let i = 0, k = Math.round(w / 1.7); i < k; i++) { const x = -w / 2 + (i + .5) * w / k; m.box(x, h + .3, z, w / k * .56, .75, .42, PAINT.marble); m.box(x, h + 1.05, z, w / k * .62, .14, .5, PAINT.marbleTrim); }
}

/** The Prism Citadel, gatehouse toward -z: walls on a 32 m square, four corner towers, the gate and the keep. */
export function prismCitadel({ half: H, wall, gap, corner, gate, keep }) {
  const tint = (x, y, z, c) => { const k = .82 + Math.min(1, Math.max(0, y) / 6) * .18; for (let i = 0; i < 3; i++) c[i] *= k; };
  const m = createMason({ seed: 31, tint }), g = createMason({ seed: 31 }), put = both(m, g), north = H - gap;
  put(0, 0, H, 0, () => curtain(m, 2 * H, wall)); for (const s of [-1, 1]) { put(s * H, 0, 0, s * Math.PI / 2, () => curtain(m, 2 * H, wall)); put(s * (gap + north / 2), 0, -H, 0, () => curtain(m, north, wall)); }
  for (const x of [-H, H]) for (const z of [-H, H]) put(x, 0, z, 0, () => royalTower(m, g, corner.r, corner.h, corner.roof, { windows: [5, corner.h * .62] }));
  for (const s of [-1, 1]) put(s * (gap + 1.2), 0, -H, 0, () => royalTower(m, g, gate.r, gate.h, gate.roof, { windows: [gate.h * .5] }));
  // The gate arch between its towers, a raised portcullis under it.
  const W = 2 * (gap + 1.2 - gate.r) + .3, open = W - .5, rise = 6.6, top = 9.1;
  m.at(0, 0, -H, 0, () => {
    m.sides(W, 1.5, () => {
      m.ashlar(W, top, .8, .5, { rgb: PAINT.marble, plain: true, relief: .05, skip: (x0, y0, x1, y1) => { const x = Math.min(Math.abs(x0), Math.abs(x1)), r = open / 2 + .2; return y0 < rise - r || Math.hypot(x, y0 - (rise - r)) < r + .1; } });
      m.archFrame(open, rise, .75, .14, .8, PAINT.marbleTrim); m.box(0, top - .7, .06, W, .2, .2, PAINT.gold); jewel(m, 0, rise + 1.1, .16, .75);
    }, [0, 2]);
    m.box(0, top, 0, W, .3, 2, PAINT.marbleTrim); for (const z of [-.75, .75]) for (const x of [-2, -.67, .67, 2]) m.box(x, top + .3, z, .8, .7, .4, PAINT.marble);
    for (let x = -open / 2 + .4; x < open / 2; x += .62) { const y = rise - open / 2 + Math.sqrt(Math.max(0, (open / 2) ** 2 - x * x)); m.box(x, 4.7, 0, .12, y - 4.7, .12, PAINT.iron); m.box(x, 4.35, 0, .12, .36, .12, PAINT.gold, 1); }
    m.box(0, 5.3, 0, open - .5, .12, .14, PAINT.iron);
  });
  // The keep: six sides, one toward the gate, with a slim tower at every corner.
  const { r: R, h } = keep, flat = R * Math.cos(Math.PI / 6);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI + i * TAU / 6, door = i === 0;
    put(0, 0, 0, a, () => put(0, 0, flat, 0, () => {
      m.quad([-R / 2, 0, -.05], [R / 2, 0, -.05], [R / 2, h, -.05], [-R / 2, h, -.05], PAINT.marbleDark, [.5, .5, .65, .65]);
      m.ashlar(R, h, 1.45, .85, { rgb: PAINT.marble, plain: true, relief: .05 });
      m.flush(() => { for (const y of [6.4, 12.6]) { m.box(0, y, .1, R, .3, .4, PAINT.marbleTrim); m.box(0, y + .3, .06, R, .12, .3, PAINT.gold); } });
      windowOn(m, g, 0, 7.6, 1.5, 4.2, { rgb: SKYLIT }); for (const x of [-1.15, 1.15]) windowOn(m, g, x, 13.7, .8, 2.3); jewel(m, 0, 17, .06, .4);
      if (door) { m.archFrame(3, 5, .5, .5, .1, PAINT.marbleTrim); m.archFill(3, 5, .12, PAINT.teal, (u, v) => .5 + v * .5); m.box(0, 0, .14, .08, 4.7, .08, PAINT.gold); for (const y of [1, 2.9]) m.box(0, y, .15, 2.8, .12, .08, PAINT.gold); for (const x of [-.75, .75]) jewel(m, x, 2.05, .15, .34); m.box(0, 0, .9, 4.6, .18, 1.6, PAINT.marbleTrim); }
      else { m.archFrame(2, 4, .28, .2, .05, PAINT.marbleTrim); m.archFill(2, 4, .05, PAINT.teal, (u, v) => .5 + v * .5); jewel(m, 0, 2.1, .08, .55); }
    }));
    put(Math.sin(a + TAU / 12) * R, 0, Math.cos(a + TAU / 12) * R, 0, () => royalTower(m, g, .85, h + 1.4, 3.6, { windows: [], detail: 1.3 }));
  }
  m.band(h, h + 1, R, R, 6, PAINT.marbleTrim); m.disc(h + .5, 0, R, 6, PAINT.marbleDark);
  return done(m, g);
}

/** The mesa's court: ringed flagstones with inlays, a balustrade open toward -z, two fountains and the trees' trunks. */
export function royalCourt({ radius, rim, posts, fountains, trees }) {
  const m = createMason({ seed: 43 }), g = createMason({ seed: 43 }), q = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  m.disc(.03, 0, radius, 48, PAINT.marbleDark, true, .4); m.band(-1.6, .03, radius + .1, radius, 48, PAINT.marbleDark, .5, .9);
  for (let r = 6, k = 0; r + 1.5 <= radius; r += 1.5, k++) for (let i = 0, n = Math.round(TAU * r / 2.1), o = k % 2 / 2; i < n; i++) {
    const a = (i + o) / n * TAU, b = a + TAU / n, e = .035 / r, band = k === 3 || k === 13, t = (band ? .8 : .5) + m.rnd() * .2, rgb = band ? (i % 2 ? PAINT.teal : PAINT.gold) : m.rnd() < .2 ? PAINT.sandTrim : PAINT.marble;
    m.quad(q(a + e, r + 1.46, .055), q(b - e, r + 1.46, .055), q(b - e, r + .04, .055), q(a + e, r + .04, .055), rgb, [t, t * .95, t * 1.05, t]);
  }
  for (const p of posts) m.at(p.x, 0, p.z, p.a, () => { m.box(0, 0, 0, .34, .95, .34, PAINT.marbleTrim, .8); m.box(0, .95, 0, 1.64, .16, .36, PAINT.marbleTrim); m.box(0, 1.11, 0, .22, .22, .22, PAINT.gold, .1); m.box(.8, 0, 0, .16, .95, .16, PAINT.marble); });
  for (const [x, z] of fountains) m.at(x, 0, z, 0, () => {
    m.roundWall({ y0: 0, y1: .8, courses: 2, around: 16, radius: () => 3.1, rgb: PAINT.marble, relief: .06 }); m.band(.8, .98, 3.25, 3.25, 24, PAINT.gold); m.disc(.98, 2.75, 3.25, 24, PAINT.marbleTrim); m.band(.98, .2, 2.75, 2.75, 24, PAINT.marbleDark);
    m.band(.3, 2.2, .5, .3, 8, PAINT.marbleTrim); m.band(2.2, 2.6, .3, 1.15, 12, PAINT.marbleTrim); m.disc(2.6, 0, 1.15, 12, PAINT.gold); m.band(2.6, 3, .2, .2, 6, PAINT.gold);
  });
  for (const t of trees) m.at(t.x, 0, t.z, 0, () => { m.band(0, .35, .75, .75, 8, PAINT.marbleTrim); m.disc(.35, 0, .75, 8, PAINT.leaf); m.band(.3, t.h + .3, .2, .1, 6, PAINT.gold, .7, 1.1); for (let k = 0; k < 4; k++) m.at(0, t.h * .72, 0, k * TAU / 4 + t.h, () => m.box(0, 0, 0, .09, 1.1, .09, PAINT.gold, .6), 0, .75); });
  return done(m, g);
}

/** Lamp for the royal road: a gem-lit lantern on a stone foot. */
export function royalLamp() {
  const m = createMason({ seed: 5 }), g = createMason({ seed: 5 });
  m.box(0, -.4, 0, .85, .8, .85, PAINT.marbleDark, .85); m.box(0, .4, 0, .6, .22, .6, PAINT.marbleTrim); m.band(.6, 2.3, .16, .1, 6, PAINT.iron); m.band(1.3, 1.42, .2, .2, 6, PAINT.gold); m.box(0, 2.3, 0, .56, .1, .56, PAINT.gold);
  for (const x of [-.22, .22]) for (const z of [-.22, .22]) m.box(x, 2.4, z, .06, .7, .06, PAINT.gold); m.box(0, 3.1, 0, .74, .45, .74, PAINT.teal, .08); m.box(0, 3.5, 0, .1, .28, .1, PAINT.gold, .1); g.box(0, 2.42, 0, .32, .62, .32, GLOW, .8, 1.25);
  return done(m, g);
}

/**
 * Flagstones over the ground along runs of points. height(x, z): the drawn ground. runs: { at(s, t) -> [x, z], length,
 * width, skip(x, z)? }: s metres along, t metres across. Outer stones are missing here and there; the sand shows between.
 */
export function flagstones(runs, height, lift = .05) {
  const m = createMason({ seed: 61 });
  for (const { at, length, width, step = 1.5, rgb = PAINT.marble, alt = PAINT.sand, skip = () => false, whole = false } of runs) {
    const rows = Math.max(1, Math.round(length / step)), cols = Math.max(2, Math.round(width / 1.25)), ds = length / rows, dt = width / cols;
    for (let r = 0; r < rows; r++) for (let c = r % 2 ? -.5 : 0; c < cols; c++) {
      const s0 = r * ds + .04, s1 = (r + 1) * ds - .04, t0 = Math.max(0, c) * dt - width / 2 + .04, t1 = Math.min(cols, c + 1) * dt - width / 2 - .04, mid = at((s0 + s1) / 2, (t0 + t1) / 2);
      const edge = c <= 0 || c >= cols - 1; if (skip(...mid) || (!whole && m.rnd() < (edge ? .28 : .03))) continue;
      const pts = [[s0, t0], [s0, t1], [s1, t1], [s1, t0]].map(([s, t]) => { const [x, z] = at(s, t); return [x, height(x, z) + lift, z]; }), k = .44 + m.rnd() * .24;
      const [A, B, C] = pts, up = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]) > 0; // whichever way round faces up
      m.quad(...(up ? pts : pts.reverse()), m.rnd() < .16 ? alt : rgb, [k, k * .95, k * 1.04, k]);
    }
  }
  return m.geometry();
}

/** Kerb stones: one box per { x, y, z, yaw, pitch, length }. */
export function kerbs(stones, rgb = PAINT.marble) {
  const m = createMason({ seed: 71 });
  for (const s of stones) m.at(s.x, s.y, s.z, s.yaw, () => { m.box(0, -.5, 0, .5, .8, s.length - .05, rgb); m.box(0, .3, 0, .6, .1, s.length - .03, PAINT.marbleTrim); }, 0, s.pitch);
  return m.geometry();
}

/** The Tithe Yard's pavilion over its balance: four columns 6 m apart under a hipped teal roof. */
export function tithePavilion() {
  const m = createMason({ seed: 19 }), g = createMason({ seed: 19 });
  for (const x of [-3, 3]) for (const z of [-3, 3]) m.at(x, 0, z, 0, () => { m.box(0, 0, 0, .95, .5, .95, PAINT.marbleDark); m.box(0, .5, 0, .75, .16, .75, PAINT.marbleTrim); m.band(.66, 4.3, .32, .27, 10, PAINT.marble, .75, 1.05); m.band(1.6, 1.72, .36, .36, 10, PAINT.gold); m.box(0, 4.3, 0, .62, .3, .62, PAINT.gold, 1.3); m.box(0, 4.6, 0, .85, .2, .85, PAINT.marbleTrim); });
  m.sides(6.7, 6.7, w => { m.box(0, 4.8, -.3, w, .5, .6, PAINT.marble); m.box(0, 5.3, -.25, w + .4, .16, .8, PAINT.gold); for (let i = 0; i < 9; i++) { const x = -3 + i * .75; m.tri([x - .36, 4.8, .02], [x, 4.25, .02], [x + .36, 4.8, .02], i % 2 ? PAINT.teal : PAINT.gold, [1, .8, 1]); m.tri([x + .36, 4.8, 0], [x, 4.25, 0], [x - .36, 4.8, 0], i % 2 ? PAINT.teal : PAINT.gold, [.7, .5, .7]); } jewel(m, 0, 5.05, .02, .2); });
  m.quad([-3.3, 4.85, -3.3], [3.3, 4.85, -3.3], [3.3, 4.85, 3.3], [-3.3, 4.85, 3.3], PAINT.timber, [.6, .6, .6, .6]);
  for (let i = 0; i < 4; i++) m.at(0, 5.4, 0, i * TAU / 4, () => m.slope((s, t) => [(s - .5) * 8.6 * (1 - t), t * 3 - t * (1 - t) * .8, 4.3 * (1 - t)], 9, 10, { rgb: PAINT.teal }));
  m.quad([-4.3, 5.38, -4.3], [4.3, 5.38, -4.3], [4.3, 5.38, 4.3], [-4.3, 5.38, 4.3], PAINT.timber, [.5, .5, .5, .5]);
  m.band(8.3, 8.7, .1, .36, 8, PAINT.gold); m.band(8.7, 9.5, .36, .02, 8, PAINT.gold);
  return done(m, g);
}

/** A workshop of the Row: open front toward +z, w x d with eaves at h, a timbered gable for its sign. */
export function workshop(w, d, h) {
  const m = createMason({ seed: 29 }), g = createMason({ seed: 29 }), a = w / 2, b = d / 2, rise = 3.2, front = b - .15;
  // Floorboards and a stone sill at the front.
  for (let i = 0, n = 16; i < n; i++) { const x = -a + (i + .5) * w / n, k = .7 + m.rnd() * .4; m.quad([x - w / n / 2 + .02, .13, b], [x + w / n / 2 - .02, .13, b], [x + w / n / 2 - .02, .13, -b], [x - w / n / 2 + .02, .13, -b], PAINT.timber, [k, k, k * .7, k * .7]); }
  m.quad([-a, .1, b], [a, .1, b], [a, .1, -b], [-a, .1, -b], PAINT.woodDark, [.5, .5, .5, .5]); m.box(0, -.1, b + .05, w + .3, .24, .4, PAINT.sandTrim);
  m.sides(w, d, (fw, side) => { // outside: stone foot, plaster, timber frame
    const half = fw / 2;
    m.quad([-half, 0, .12], [half, 0, .12], [half, h, .12], [-half, h, .12], PAINT.stucco, [.6, .6, .95, .95]);
    m.at(0, 0, .16, 0, () => { m.quad([-half, 0, -.01], [half, 0, -.01], [half, 1.1, -.01], [-half, 1.1, -.01], PAINT.mortar); m.ashlar(fw, 1.1, 1, .55, { rgb: PAINT.sand, plain: true }); });
    m.flush(() => {
      m.box(0, 1.1, .16, fw + .3, .16, .3, PAINT.sandTrim); m.box(0, h - .3, .18, fw + .2, .3, .2, PAINT.woodDark);
      for (let i = 0, n = Math.round(fw / 2); i <= n; i++) m.box(-half + i * fw / n, 1.26, .16, .24, h - 1.5, .16, PAINT.woodDark);
      for (const s of [-1, 1]) m.at(s * (half - .95), 1.35, .15, 0, () => m.box(0, 0, 0, .18, 2, .1, PAINT.wood), s * .62);
    });
    g.sides(w, d, () => both(m, g)(side === 2 ? 0 : -.3, 0, .12, 0, () => windowOn(m, g, 0, 1.6, .95, 1.35, { trim: PAINT.wood })), [side]);
  }, [1, 2, 3]);
  for (const [x, z, yaw, L] of [[0, -b + .12, 0, w], [-a + .12, 0, Math.PI / 2, d], [a - .12, 0, -Math.PI / 2, d]]) m.at(x, 0, z, yaw, () => { for (let i = 0, n = Math.round(L / .5); i < n; i++) { const p = -L / 2 + i * L / n, q = p + L / n, k = .6 + m.rnd() * .4; m.quad([p + .02, .1, 0], [q - .02, .1, 0], [q - .02, h, 0], [p + .02, h, 0], PAINT.timber, [k * .7, k * .7, k * 1.05, k * 1.05]); } m.box(0, 1.9, .03, L, .16, .08, PAINT.woodDark); });
  for (const s of [-1, 1]) { m.box(s * (a - .05), 0, b - .2, .42, .5, .5, PAINT.sandTrim); m.box(s * (a - .05), .5, b - .2, .3, h - .5, .32, PAINT.woodDark); m.at(s * (a - .25), h - 1.15, b - .2, 0, () => m.box(0, 0, 0, .16, 1.3, .16, PAINT.wood), s * .75); }
  m.box(0, h - .35, b - .2, w + .3, .35, .36, PAINT.woodDark);
  for (const [z, turn] of [[front, 0], [-b - .1, Math.PI]]) both(m, g)(0, h, z, turn, () => { // gables
    m.tri([-a - .1, 0, .06], [a + .1, 0, .06], [0, rise, .06], PAINT.stucco, [.85, .85, .6]);
    m.box(0, 1.35, .08, a * 1.05, .18, .14, PAINT.woodDark); m.box(0, 1.5, .08, .2, rise - 1.8, .12, PAINT.woodDark);
    for (const s of [-1, 1]) m.at(s * a * .72, .05, .08, 0, () => m.box(0, 0, 0, .16, 1.35, .12, PAINT.wood), s * .3);
  });
  m.tri([-a - .1, h, -b + .1], [a + .1, h, -b + .1], [0, h + rise, -b + .1], PAINT.timber, [.6, .6, .35]); // the back gable from inside
  const X = a + .75, Z = b + .75, y0 = h - .38, top = h + rise + .12;
  for (const s of [-1, 1]) {
    m.slope((p, t) => [s * X * (1 - t), y0 + (top - y0) * (t * .9 + t * t * .1), s * (Z - p * 2 * Z)], 8, 11, { rgb: PAINT.copper });
    m.quad([s * X, y0 - .05, -s * Z], [s * X, y0 - .05, s * Z], [0, top - .1, s * Z], [0, top - .1, -s * Z], PAINT.timber, [.55, .55, .4, .4]);
    const turn = Math.atan2(top - y0, X), len = Math.hypot(top - y0, X) + .15; for (const z of [-Z, Z]) m.at(s * X / 2, (y0 + top) / 2 - .16, z, 0, () => m.box(0, 0, 0, len, .28, .14, PAINT.wood), -s * turn);
  }
  for (let i = 0, n = 9; i < n; i++) m.box(0, top - .06, -Z + (i + .5) * 2 * Z / n, .42, .22, 2 * Z / n - .04, PAINT.copper, .6);
  m.at(-a * .55, h + .6, -b * .45, 0, () => { m.box(0, 0, 0, .8, 3.1, .8, PAINT.mortar, 1, .6); m.sides(.84, .84, q => m.ashlar(q, 3.1, .42, .3, { rgb: PAINT.brick, plain: true })); m.box(0, 3.1, 0, 1.1, .2, 1.1, PAINT.sandTrim); m.box(0, 3.3, 0, .4, .4, .4, PAINT.copper, .8); });
  m.box(a * .5, h - .75, b - .2, .05, .5, .05, PAINT.iron); m.box(a * .5, h - .85, b - .2, .34, .1, .34, PAINT.iron, .5); g.box(a * .5, h - 1.2, b - .2, .22, .34, .22, GLOW, 1, 1.25);
  return done(m, g);
}

/**
 * Orin's hall. x across (w), z into the hall (d), door in the -z wall. outside: { solid, light }; inside: one unlit
 * mesh whose lamplight is baked in, plus its lit panes.
 */
export function artificersHall({ w, d, h, door, doorHeight = 4.2, thick = .6, windows, hearth }) {
  const m = createMason({ seed: 37 }), g = createMason({ seed: 37 }), X = w / 2 + thick / 2, Z = d / 2 + thick / 2, rise = 5.4, gap = door / 2 + .05;
  m.sides(2 * X, 2 * Z, (fw, side) => {
    const holes = side % 2 ? windows.map(z => side === 1 ? -z : z) : [], back = side === 2; // side 2 looks toward -z: the front
    const doorway = (x0, y0, x1) => back && x1 > -gap && x0 < gap && y0 < doorHeight;
    for (const [p, q, y] of back ? [[-fw / 2, -gap, 0], [gap, fw / 2, 0], [-gap, gap, doorHeight]] : [[-fw / 2, fw / 2, 0]]) m.quad([p, y, .01], [q, y, .01], [q, h + .3, .01], [p, h + .3, .01], PAINT.mortar, [.7, .7, .7, .7]);
    m.ashlar(fw, h + .3, 1.35, .72, { rgb: PAINT.sand, plain: true, relief: .1, skip: doorway });
    m.flush(() => {
      for (const s of back ? [-1, 1] : [0]) { const L = back ? fw / 2 - gap - .4 : fw; m.box(s * (gap + .4 + L / 2), 0, .18, L, .8, .4, PAINT.marbleDark); m.box(s * (gap + .4 + L / 2), .8, .16, L, .14, .36, PAINT.sandTrim); }
      m.box(0, h - .1, .14, fw + .3, .4, .4, PAINT.sandTrim); m.box(0, h - .32, .1, fw + .1, .14, .24, PAINT.gold);
      for (const x of side % 2 ? [-fw / 2, (windows[0] + windows[1]) / 2, (windows[1] + windows[2]) / 2, fw / 2] : back ? [-fw / 2, -4.4, 4.4, fw / 2] : [-fw / 2, -4.65, 0, 4.65, fw / 2]) { m.box(x, 0, .3, .9, h * .66, .7, PAINT.sand); m.box(x, h * .66, .28, 1, .16, .74, PAINT.sandTrim); m.box(x, h * .66 + .16, .2, .74, 1.1, .5, PAINT.sand, .35); }
    });
    g.sides(2 * X, 2 * Z, () => { for (const x of holes) windowOn(m, g, x, 2.3, 1.5, 3, { trim: PAINT.sandTrim }); if (back) for (const x of [-5.8, 5.8]) windowOn(m, g, x, 2.2, 1.3, 2.7, { trim: PAINT.sandTrim }); }, [side]);
    if (back) m.flush(() => { // the doorway: jambs, lintel and the kingdom's stone
      for (const s of [-1, 1]) { m.box(s * (gap + .35), 0, -.02, .7, doorHeight, 1.34, PAINT.sandTrim); m.box(s * (gap + .35), doorHeight - .5, .36, .84, .22, .8, PAINT.gold); }
      m.box(0, doorHeight, .02, door + 1.9, .5, 1.4, PAINT.sandTrim); m.box(0, doorHeight + .5, .32, door + 2.1, .14, .9, PAINT.gold); jewel(m, 0, doorHeight + .26, .74, .32, PAINT.teal);
    });
  });
  for (const [z, turn] of [[-Z, Math.PI], [Z, 0]]) both(m, g)(0, h + .3, z, turn, () => { // gables with a rose window
    m.tri([-X, 0, .02], [X, 0, .02], [0, rise, .02], PAINT.sand, [.9, .9, .7]);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) m.box(s * (X - 1.6 - k * 1.75), 0, .06, .22, (1.6 + k * 1.75) / X * rise - .2, .16, PAINT.sandTrim);
    for (let i = 0; i < 16; i++) { const p = i / 16 * TAU, q = p + TAU / 16, c = (a, r, zz) => [Math.sin(a) * r, 2 + Math.cos(a) * r, zz]; m.quad(c(q, 1, .26), c(q, 1.35, .26), c(p, 1.35, .26), c(p, 1, .26), i % 2 ? PAINT.gold : PAINT.sandTrim); g.tri([0, 2, .2], c(q, 1, .2), c(p, 1, .2), SKYLIT, [1.3, .7, .7]); }
  });
  const EX = X + .9, EZ = Z + .7, y0 = h - .05, top = h + rise + .45;
  for (const s of [-1, 1]) {
    m.slope((p, t) => [s * EX * (1 - t), y0 + (top - y0) * t, s * (EZ - p * 2 * EZ)], 13, 20, { rgb: PAINT.teal });
    m.quad([s * EX, y0 - .06, -s * EZ], [s * EX, y0 - .06, s * EZ], [0, top - .12, s * EZ], [0, top - .12, -s * EZ], PAINT.timber, [.5, .5, .4, .4]);
    const turn = Math.atan2(top - y0, EX), len = Math.hypot(top - y0, EX) + .15; for (const z of [-EZ, EZ]) m.at(s * EX / 2, (y0 + top) / 2 - .16, z, 0, () => m.box(0, 0, 0, len, .32, .16, PAINT.sandTrim), -s * turn);
  }
  for (let i = 0; i < 14; i++) m.box(0, top - .05, -EZ + (i + .5) * EZ / 7, .5, .26, EZ / 7 - .04, PAINT.gold, .6);
  m.at(hearth.x, h - .5, hearth.z + .7, 0, () => { m.box(0, 0, 0, 1.3, 7, 1.3, PAINT.mortar, 1, .6); m.sides(1.34, 1.34, q => m.ashlar(q, 7, .6, .4, { rgb: PAINT.brick, plain: true })); m.box(0, 7, 0, 1.7, .26, 1.7, PAINT.sandTrim); m.box(0, 7.26, 0, .6, .6, .6, PAINT.copper, .8); });

  // Inside
  const n = createMason({ seed: 53 }), f = createMason({ seed: 53 }), IX = w / 2 - thick / 2, IZ = d / 2 - thick / 2, WARM = [1.5, .86, .4];
  const lamps = [...windows.map(z => ({ x: 0, y: h - 1.9, z, rgb: [3.4, 2.1, 1.05], reach: 13 })), { x: hearth.x, y: 1.9, z: hearth.z - 1, rgb: [5, 1.5, .35], reach: 8 }];
  for (const [yaw, W, D, side] of [[Math.PI, 2 * IX, IZ, 0], [0, 2 * IX, IZ, 2], [Math.PI / 2, 2 * IZ, IX, 1], [-Math.PI / 2, 2 * IZ, IX, 3]]) both(n, f)(0, 0, 0, yaw, () => both(n, f)(0, 0, -D, 0, () => { // side 2: the wall behind the door, seen from inside
    const mine = side === 2, hole = (x0, y0, x1) => mine && x1 > -gap && x0 < gap && y0 < doorHeight;
    for (const [p, q, y] of mine ? [[-W / 2, -gap, 0], [gap, W / 2, 0], [-gap, gap, doorHeight]] : [[-W / 2, W / 2, 0]]) for (let y1 = y; y1 < h; y1 += 1.4) n.quad([p, y1, -.02], [q, y1, -.02], [q, Math.min(h, y1 + 1.4), -.02], [p, Math.min(h, y1 + 1.4), -.02], PAINT.mortar);
    n.ashlar(W, h, 1.25, .7, { rgb: PAINT.sandTrim, plain: true, relief: .05, skip: hole });
    for (const s of mine ? [-1, 1] : [0]) { const L = mine ? W / 2 - gap : W, x = s * (gap + L / 2), k = Math.round(L / .5); for (let i = 0; i < k; i++) { const p = x - L / 2 + i * L / k, t = .75 + n.rnd() * .4; n.quad([p + .02, 0, .1], [p + L / k - .02, 0, .1], [p + L / k - .02, 1.25, .1], [p + .02, 1.25, .1], PAINT.timber, [t, t, t, t]); } n.box(x, 1.25, .1, L, .12, .26, PAINT.wood); }
    n.box(0, h - .4, .12, W, .4, .3, PAINT.wood); n.box(0, h - .52, .08, W, .12, .2, PAINT.gold);
    if (side % 2) for (const z of windows) { const x = side === 1 ? -z : z; both(n, f)(x, 2.3, 0, 0, () => { n.archFrame(1.5, 3, .24, .2, .05, PAINT.marbleTrim); n.box(0, 0, .12, .07, 3, .06, PAINT.iron); n.box(0, 1.5, .12, 1.5, .07, .06, PAINT.iron); f.archFill(1.5, 3, .09, SKYLIT, (u, v) => .5 + v * .6); }); }
  }));
  for (let i = 0, a = 14; i < a; i++) for (let j = 0, b = 12; j < b; j++) { const x0 = -IX + i * 2 * IX / a, z0 = -IZ + j * 2 * IZ / b, k = .85 + n.rnd() * .2, rgb = (i + j) % 2 ? PAINT.marble : PAINT.ash; n.quad([x0 + .015, .06, z0 + 2 * IZ / b - .015], [x0 + 2 * IX / a - .015, .06, z0 + 2 * IZ / b - .015], [x0 + 2 * IX / a - .015, .06, z0 + .015], [x0 + .015, .06, z0 + .015], rgb, [k, k, k, k]); }
  n.quad([-IX, .045, IZ], [IX, .045, IZ], [IX, .045, -IZ], [-IX, .045, -IZ], PAINT.gold, [.5, .5, .5, .5]);
  for (let i = 0; i < 18; i++) { const x = -IX + i * IX / 9, k = .55 + n.rnd() * .3; for (let j = 0; j < 4; j++) n.quad([x + .02, h, -IZ + j * IZ / 2], [x + IX / 9 - .02, h, -IZ + j * IZ / 2], [x + IX / 9 - .02, h, -IZ + (j + 1) * IZ / 2], [x + .02, h, -IZ + (j + 1) * IZ / 2], PAINT.timber, [k, k, k, k]); }
  for (const z of [-IZ + .5, ...windows.slice(0, -1).map((z, i) => (z + windows[i + 1]) / 2), IZ - .5]) { // tie beams and braces
    n.box(0, h - .75, z, 2 * IX, .42, .4, PAINT.wood); for (const s of [-1, 1]) { n.box(s * (IX - .22), 1.35, z, .4, h - 1.7, .4, PAINT.wood); n.at(s * (IX - .35), h - 2.2, z, 0, () => n.box(0, 0, 0, .24, 2.1, .24, PAINT.woodDark), s * .8); }
  }
  n.at(hearth.x, 0, hearth.z, 0, () => { // the forge: brick bed, coals, a hood into the chimney
    n.box(0, 0, 0, 2.5, 1.36, 2.3, PAINT.mortar); n.sides(2.56, 2.36, q => n.ashlar(q, 1.36, .62, .34, { rgb: PAINT.brick, plain: true })); n.box(0, 1.36, 0, 2.8, .14, 2.6, PAINT.ash);
    f.at(hearth.x, 1.52, hearth.z, 0, () => { for (let i = 0; i < 26; i++) f.box((f.rnd() - .5) * 1.7, 0, (f.rnd() - .5) * 1.5, .3, .08 + f.rnd() * .14, .3, EMBER, .5, .4 + f.rnd()); });
    n.box(0, 3, .35, 2.7, .2, 1.7, PAINT.gold); n.box(0, 3.2, .35, 2.6, 1.5, 1.6, PAINT.iron, .5); n.box(0, 4.7, .5, 1.3, h - 4.7, 1, PAINT.brick);
  });
  for (const z of windows) { n.box(0, h - 1.5, z, .06, 1.5, .06, PAINT.iron); n.at(0, h - 1.75, z, 0, () => { n.band(0, .1, .62, .62, 12, PAINT.gold); n.disc(.1, .5, .62, 12, PAINT.gold); n.disc(0, .5, .62, 12, PAINT.gold, false); }); for (let i = 0; i < 6; i++) f.at(Math.sin(i * TAU / 6) * .56, h - 1.65, z + Math.cos(i * TAU / 6) * .56, 0, () => { f.box(0, 0, 0, .1, .2, .1, WARM, 1, .8); f.box(0, .2, 0, .09, .2, .09, EMBER, .1, 1.2); }); }
  return { outside: done(m, g), inside: { solid: bakeLight(n.geometry(), lamps, [.3, .27, .3]), light: f.geometry() } };
}

/** One sharpened log of the Siege Yard's palisade. */
export function stake() {
  const m = createMason({ seed: 3 }), W = PAINT.timber;
  m.band(0, 1.9, .27, .25, 6, W, .55, .9); m.band(1.9, 2.05, .29, .29, 6, PAINT.sandTrim, .6, .7); m.band(2.05, 2.6, .25, .23, 6, W, .85, 1); m.band(2.6, 3.25, .23, .01, 6, PAINT.sandTrim, .8, 1.15);
  return m.geometry();
}
/** One metre of the Barracks' wall along z, its coping on top. */
export function barracksWall() {
  const m = createMason({ seed: 9 });
  m.box(0, 0, 0, .8, .4, 1.04, PAINT.marbleDark); m.sides(.66, 1.04, w => { m.quad([-w / 2, .4, 0], [w / 2, .4, 0], [w / 2, 1.7, 0], [-w / 2, 1.7, 0], PAINT.mortar); m.at(0, .4, 0, 0, () => m.ashlar(w, 1.3, w > 1 ? .7 : .7, .43, { rgb: PAINT.marble, plain: true, relief: .04 })); });
  m.box(0, 1.7, 0, .86, .16, 1.04, PAINT.marbleTrim); m.box(0, 1.86, 0, .5, .5, .56, PAINT.marble); m.box(0, 2.36, 0, .56, .1, .62, PAINT.gold);
  return m.geometry();
}
/** A gate pier with a lantern, for the two compounds. */
export function gatePier() {
  const m = createMason({ seed: 15 }), g = createMason({ seed: 15 });
  m.box(0, 0, 0, 1.3, .6, 1.3, PAINT.marbleDark); m.box(0, .6, 0, .96, 2.9, .96, PAINT.mortar, 1, .7); m.at(0, .6, 0, 0, () => m.sides(1, 1, w => { m.ashlar(w, 2.9, .5, .48, { rgb: PAINT.marble, plain: true }); jewel(m, 0, 1.9, .05, .26); }));
  m.box(0, 3.5, 0, 1.3, .2, 1.3, PAINT.gold); m.box(0, 3.7, 0, 1.15, .2, 1.15, PAINT.marbleTrim); g.box(0, 3.9, 0, .5, .7, .5, GLOW, .9, 1.2); for (const x of [-.3, .3]) for (const z of [-.3, .3]) m.box(x, 3.9, z, .09, .75, .09, PAINT.iron); m.box(0, 4.62, 0, 1.05, .8, 1.05, PAINT.teal, .06);
  return done(m, g);
}
/** The stockade's fence post: dark stone bound with iron. */
export function fencePost() {
  const m = createMason({ seed: 21 });
  m.box(0, -.2, 0, .95, .7, .95, PAINT.ash, .85); m.box(0, .5, 0, .6, 2.6, .6, PAINT.ash, .85); for (const y of [.9, 2]) m.box(0, y, 0, .66, .14, .66, PAINT.iron); m.box(0, 3.1, 0, .74, .16, .74, PAINT.ashTrim); m.box(0, 3.26, 0, .5, .6, .5, PAINT.iron, .05);
  return m.geometry();
}
