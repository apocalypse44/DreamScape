// Heart's buildings, laid by masonry.js: rose stone, cream plaster, dark timber and red tiles. The town's homes and
// landmarks, its mills, walls and bridges, the palace with its throne hall, and the shrines on the risen reef. Every
// building stands on y = 0 with its front toward +z; collision stays in models/heartTown.js and the files that place these.
import { createMason, PAINT } from './masonry.js';
import { royalTower, windowOn } from './diamondMasonry.js';
import { bakeLight } from './spadeInterior.js';

const TAU = Math.PI * 2, GLASS = [1, .3, .42], CANDLE = [1.3, .72, .28], FLAME = [2.4, 1, .25], ROSE = [2.1, .5, .8], EMBER = [2.2, .62, .12];
const done = (m, g) => ({ solid: m.geometry(), light: g.triangles ? g.geometry() : null });
const both = (m, g) => (x, y, z, yaw, fn) => m.at(x, y, z, yaw, () => g.at(x, y, z, yaw, fn));
const leaf = (m, x, y, z, s, rgb = PAINT.leaf) => { const k = .55 + m.rnd() * .7; m.at(x, y, z, (m.rnd() - .5) * 1.2, () => m.quad([0, -s, .06], [s * .62, 0, 0], [0, s * .5, .02], [-s * .62, 0, 0], rgb, [k * 1.2, k, k * .6, k]), (m.rnd() - .5) * 1.4); };
const inward = (m, y0, y1, r, sides, rgb, k0 = .7, k1 = .9) => m.band(y1, y0, r, r, sides, rgb, k1, k0);

/** A heart about 2r tall on a wall facing +z. */
export function heart(m, x, y, z, r, rgb, k = 1) {
  const p = Array.from({ length: 18 }, (_, i) => { const t = i / 18 * TAU; return [x - 16 * Math.sin(t) ** 3 * r / 16, y + (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * r / 16, z]; });
  p.forEach((a, i) => m.tri([x, y + r * .1, z + r * .16], a, p[(i + 1) % 18], rgb, [1.25 * k, .8 * k, .8 * k]));
}
/** A tiled gable roof, ridge along z: half-width X, half-length Z, from y up by rise. */
function roof(m, X, Z, y, rise, { rgb = PAINT.redTile, rows = Math.round(Math.hypot(X, rise) / .82), cols = Math.round(Z * 2 / 1), at = [0, 0, 0] } = {}) {
  m.at(...at, 0, () => {
    const bend = t => y + rise * (t * .84 + t * t * .16);
    for (const s of [-1, 1]) {
      m.slope((p, t) => [s * X * (1 - t), bend(t), s * (Z - p * 2 * Z)], rows, cols, { rgb });
      m.quad([s * X, y - .05, -s * Z], [s * X, y - .05, s * Z], [0, y + rise - .1, s * Z], [0, y + rise - .1, -s * Z], PAINT.woodDark, [.6, .6, .45, .45]);
      const len = Math.hypot(rise, X) + .1; for (const z of [-Z, Z]) m.at(s * X / 2, y + rise / 2 - .16, z, 0, () => m.box(0, 0, 0, len, .24, .13, PAINT.roseWood), -s * Math.atan2(rise, X));
    }
    m.box(0, y + rise - .06, 0, .3, .2, Z * 2 + .1, PAINT.roseDark, .7);
  });
}
/** A gable end facing +z, plastered and braced, over a wall 2X wide. */
function gable(m, X, y, rise, z, fill = PAINT.stucco) {
  m.tri([-X, y, z], [X, y, z], [0, y + rise, z], fill, [.85, .85, .65]);
  m.box(0, y, z + .04, X * 2, .16, .1, PAINT.roseWood); m.box(0, y, z + .05, .15, rise - .12, .1, PAINT.roseWood);
  for (const s of [-1, 1]) m.at(s * X * .42, y + .06, z + .05, 0, () => m.box(0, 0, 0, .13, rise * .52, .08, PAINT.roseWood), s * .55);
}
const door = (m, w, h, rgb = PAINT.roseWood) => { m.archFrame(w, h, .2, .2, .05, PAINT.roseTrim); m.archFill(w, h, .06, rgb, (u, v) => .55 + v * .4); for (const x of [-w / 4, 0, w / 4]) m.box(x, .05, .08, .04, h * .8, .03, PAINT.woodDark); m.box(w * .28, h * .42, .11, .09, .09, .08, PAINT.gold); m.box(0, 0, .42, w + .7, .16, .8, PAINT.roseTrim); };
function flowerBox(m, x, y, w = 1.1) { m.box(x, y, .24, w, .22, .28, PAINT.roseWood); for (let i = 0; i < 9; i++) leaf(m, x + (m.rnd() - .5) * w, y + .28 + m.rnd() * .14, .32 + m.rnd() * .1, .13, i % 3 ? PAINT.leaf : PAINT.cover); }
/** A house window: like windowOn, with flat bars and no hidden sides (a town has hundreds). */
function pane(m, g, x, y, w, h) {
  both(m, g)(x, y, 0, 0, () => {
    const bar = (a, b, c, d) => m.quad([a, b, .17], [c, b, .17], [c, d, .17], [a, d, .17], PAINT.woodDark), a = w / 2, b = a + .2, top = h - a;
    m.quad([-b, 0, .2], [-a, 0, .2], [-a, top, .2], [-b, top, .2], PAINT.roseTrim, [.85, .8, .95, 1]); m.quad([a, 0, .2], [b, 0, .2], [b, top, .2], [a, top, .2], PAINT.roseTrim, [.85, .8, .95, 1]);
    for (let i = 0; i < 5; i++) { const p = i / 5 * Math.PI, q = (i + 1) / 5 * Math.PI, c = (t, r) => [Math.cos(t) * r, top + Math.sin(t) * r, .2]; m.quad(c(p, a), c(p, b), c(q, b), c(q, a), PAINT.roseTrim, i % 2 ? [.85, .85, .85, .85] : [1.05, 1.05, 1.05, 1.05]); }
    m.flush(() => m.box(0, -.16, .14, w + .6, .16, .36, PAINT.roseTrim)); bar(-.035, 0, .035, h); bar(-a, h * .5, a, h * .5 + .07); g.archFill(w, h, .11, CANDLE, (u, v) => .55 + v * .75);
  });
}
/**
 * Walls w x d in storeys: rose stone below, timbered plaster above, each upper floor stepping out a little.
 * openings(side, storey): [{ x, door? }] on that face.
 */
function walls(m, g, w, d, storeys, openings, { stone = PAINT.rose } = {}) {
  let y = 0;
  storeys.forEach((h, n) => {
    const out = n * .22, W = w + out * 2, D = d + out * 2;
    m.sides(W, D, (fw, side) => {
      const F = fw / 2;
      if (!n) {
        m.quad([-F, 0, -.02], [F, 0, -.02], [F, h, -.02], [-F, h, -.02], PAINT.mortar);
        m.ashlar(fw, h, .95, .5, { rgb: stone, plain: true, relief: .05 }); m.flush(() => m.box(0, 0, .08, fw + .16, .4, .2, PAINT.roseDark));
      } else {
        m.quad([-F, y, 0], [F, y, 0], [F, y + h, 0], [-F, y + h, 0], PAINT.stucco, [.78, .78, 1, 1]);
        m.flush(() => { m.box(0, y - .06, .06, fw + .14, .2, .14, PAINT.roseWood); m.box(0, y + h - .18, .05, fw + .1, .18, .12, PAINT.roseWood); for (const x of [-F + .08, F - .08]) m.box(x, y, .05, .17, h, .12, PAINT.roseWood); for (const s of [-1, 1]) m.at(s * (F - .62), y + .1, .05, 0, () => m.box(0, 0, 0, .12, h * .86, .08, PAINT.roseWood), s * .42); });
      }
    });
    both(m, g)(0, 0, 0, 0, () => g.sides(W, D, () => {}, []));
    for (let side = 0; side < 4; side++) for (const o of openings(side, n) || []) {
      const face = [[0, D / 2, 0], [W / 2, 0, Math.PI / 2], [0, -D / 2, Math.PI], [-W / 2, 0, -Math.PI / 2]][side];
      both(m, g)(face[0], 0, face[1], face[2], () => { if (o.door) m.at(o.x, 0, 0, 0, () => door(m, o.w || 1.25, o.h || 2.2, o.rgb)); else { pane(m, g, o.x, y + (o.y ?? .55), o.w || .85, o.h || 1.25); if (o.box) flowerBox(m, o.x, y + (o.y ?? .55) - .4); } });
    }
    y += h;
  });
  return y;
}
const chimney = (m, x, z, h, y = 0) => { m.box(x, y, z, .75, h, .75, PAINT.rose); m.box(x, y + h, z, .95, .18, .95, PAINT.roseTrim); for (const s of [-.18, .18]) m.box(x + s, y + h + .18, z, .22, .34, .22, PAINT.redTile, .85); };
function ivy(m, x, z, yaw, w, h, n) { m.at(x, 0, z, yaw, () => { for (let i = 0; i < n; i++) { const t = Math.pow(m.rnd(), 1.4); leaf(m, (m.rnd() - .5) * w * (1 - t * .5), .15 + t * h, .1 + m.rnd() * .12, .17, m.rnd() < .12 ? PAINT.cover : PAINT.leaf); } }); }

/** Three cottages for the town's rows, about 5 m wide. */
export function cottage(kind) {
  const m = createMason({ seed: 201 + kind }), g = createMason({ seed: 201 + kind });
  if (kind === 0) { // gable to the street
    const y = walls(m, g, 4.6, 4.6, [2.4, 2], (side, n) => side === 0 ? n ? [{ x: -1.05, box: 1 }, { x: 1.05, box: 1 }] : [{ x: -.95, door: 1 }, { x: 1.2 }] : side === 2 ? n ? [{ x: 0 }] : null : n ? [{ x: 0 }] : null);
    for (const yaw of [0, Math.PI]) m.at(0, 0, 0, yaw, () => gable(m, 2.52, y, 2.7, 2.52)); roof(m, 3, 3, y - .3, 3.2); chimney(m, -1.7, -1.2, 3, y - .2); ivy(m, 2.32, .6, Math.PI / 2, 2.4, 3.4, 40);
  } else if (kind === 1) { // ridge along the street, a dormer over the door
    const y = walls(m, g, 5.4, 4, [2.5, 1.5], (side, n) => side === 0 ? n ? [{ x: -1.7, y: .1, box: 1 }, { x: 1.7, y: .1, box: 1 }] : [{ x: 0, door: 1 }, { x: -1.75 }, { x: 1.75 }] : side === 2 ? null : n ? [{ x: 0, y: .1 }] : null);
    m.at(0, 0, 0, Math.PI / 2, () => { for (const yaw of [0, Math.PI]) m.at(0, 0, 0, yaw, () => gable(m, 2.22, y, 2.5, 2.92)); roof(m, 2.75, 3.35, y - .3, 3); }); chimney(m, 1.9, -.9, 2.9, y - .2);
    both(m, g)(0, y - .2, 1.45, 0, () => { m.box(0, 0, 0, 1.5, 1.2, 1.4, PAINT.stucco); m.at(0, 0, .7, 0, () => gable(m, .8, 1.2, .8, .02)); roof(m, 1.05, 1, 1.05, 1.05, { rows: 2, cols: 3 }); both(m, g)(0, 0, .7, 0, () => windowOn(m, g, 0, .15, .7, .95, { rgb: CANDLE, trim: PAINT.roseTrim })); });
  } else { // a low house with a lean-to and a vine-hung porch
    const y = walls(m, g, 4.8, 4.2, [2.7], side => side === 0 ? [{ x: -1.2, door: 1 }, { x: 1.1, w: 1.1, box: 1 }] : side === 3 ? null : [{ x: 0 }]);
    for (const yaw of [0, Math.PI]) m.at(0, 0, 0, yaw, () => gable(m, 2.4, y, 2.7, 2.1)); roof(m, 2.95, 2.65, y - .3, 3.15, { rgb: PAINT.roseDark }); chimney(m, 1.5, -1, 3, y - .3);
    for (const x of [-2.1, -.3]) m.box(x, 0, 3, .16, 2.4, .16, PAINT.roseWood); m.box(-1.2, 2.4, 3, 2.2, .16, .2, PAINT.roseWood); for (let i = 0; i < 5; i++) m.box(-2 + i * .4, 2.5, 2.6, .1, .1, 1.1, PAINT.roseWood); for (let i = 0; i < 34; i++) leaf(m, -1.2 + (m.rnd() - .5) * 2.2, 2.35 - m.rnd() * .5, 3.1 + m.rnd() * .1, .16, i % 4 ? PAINT.leaf : PAINT.cover);
  }
  return done(m, g);
}

/** The landmark buildings, by the names models/heartTown.js uses. */
export const LANDMARK = {
  tavern(m, g) {
    const y = walls(m, g, 6.4, 5.6, [2.7, 2.2], (side, n) => side === 0 ? n ? [{ x: -2, box: 1 }, { x: 0, box: 1 }, { x: 2, box: 1 }] : [{ x: 0, door: 1, w: 1.6, h: 2.4 }, { x: -2.1, w: 1.1 }, { x: 2.1, w: 1.1 }] : side === 2 ? [{ x: 1.4 }, { x: -1.4 }] : [{ x: 0 }]);
    m.at(0, 0, 0, Math.PI / 2, () => { for (const yaw of [0, Math.PI]) m.at(0, 0, 0, yaw, () => gable(m, 3.02, y, 3, 3.42)); roof(m, 3.6, 3.95, y - .3, 3.5); }); chimney(m, -2.3, -1.2, 3.4, y);
    m.box(3, 2.9, 3.4, .1, .1, 1.2, PAINT.iron); m.at(3, 1.95, 3.7, 0, () => { m.box(0, 0, 0, .12, .85, 1, PAINT.roseWood); m.at(.08, .45, 0, Math.PI / 2, () => heart(m, 0, 0, 0, .3, PAINT.gold)); });
    for (const x of [-2.7, 2.6]) { m.band(0, .85, .36, .36, 8, PAINT.timber); m.at(x, 0, 3.5, 0, () => { m.band(0, .45, .34, .42, 8, PAINT.timber); m.band(.45, .9, .42, .34, 8, PAINT.timber); m.disc(.9, 0, .34, 8, PAINT.wood); m.band(.2, .27, .41, .42, 8, PAINT.iron); }); }
  },
  church(m, g) {
    const y = walls(m, g, 6, 8, [4.6], side => side === 0 ? [{ x: 0, door: 1, w: 1.9, h: 3 }] : side === 2 ? null : [{ x: -2.3, y: 1, w: 1, h: 2.6 }, { x: 0, y: 1, w: 1, h: 2.6 }, { x: 2.3, y: 1, w: 1, h: 2.6 }], { stone: PAINT.roseTrim });
    for (const yaw of [0, Math.PI]) both(m, g)(0, 0, 0, yaw, () => { gable(m, 3, y, 4.4, 4, PAINT.roseTrim); g.at(0, y + 1.1, 4.14, 0, () => heart(g, 0, 0, 0, .75, ROSE, .8)); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = a + TAU / 12, c = (t, r) => [Math.sin(t) * r, y + 1.1 + Math.cos(t) * r, 4.2]; m.quad(c(b, 1), c(b, 1.25), c(a, 1.25), c(a, 1), i % 2 ? PAINT.gold : PAINT.roseTrim); } });
    roof(m, 3.6, 4.5, y - .3, 5); for (const x of [-3.1, 3.1]) for (const z of [-3.4, -1.15, 1.15, 3.4]) m.box(x, 0, z, .55, 3.8, .5, PAINT.rose, .8);
    both(m, g)(-2.6, 0, 3.4, 0, () => royalTower(m, g, 1.25, 10.4, 5.4, { windows: [8], tile: PAINT.redTile, detail: 1.1, ...ROSY }));
  },
  blacksmith(m, g) {
    const y = walls(m, g, 5, 4.4, [2.8], side => side === 0 ? [{ x: -1.3, door: 1 }] : side === 1 ? null : [{ x: 0 }], { stone: PAINT.roseDark });
    for (const yaw of [0, Math.PI]) m.at(0, 0, 0, yaw, () => gable(m, 2.5, y, 2.5, 2.2)); roof(m, 3, 2.7, y - .3, 2.9, { rgb: PAINT.roseDark }); chimney(m, 1.4, -.8, 4, y - .4);
    m.archFrame(1.6, 1.8, .3, .2, .1, PAINT.brick); both(m, g)(1.25, 0, 2.2, 0, () => { m.archFrame(1.7, 1.9, .3, .3, .05, PAINT.brick); g.archFill(1.7, 1.9, .08, EMBER, (u, v) => 1 - v * .7); }); m.box(2.2, 0, 3.4, .5, .6, .5, PAINT.timber); m.box(2.2, .6, 3.4, .9, .28, .34, PAINT.iron, .9);
  },
  lumbermill(m, g) {
    for (const x of [-3, 0, 3]) for (const z of [-1.8, 1.8]) m.box(x, 0, z, .3, 3, .3, PAINT.roseWood); for (const z of [-1.8, 1.8]) m.box(0, 3, z, 6.6, .26, .3, PAINT.roseWood);
    m.at(0, 0, 0, Math.PI / 2, () => { for (const yaw of [0, Math.PI]) m.at(0, 0, 0, yaw, () => gable(m, 2, 3.2, 1.9, 3.2)); roof(m, 2.7, 3.7, 3, 2.4); });
    m.box(0, 0, 0, 4.6, .8, 1.1, PAINT.timber); m.box(-.6, .8, 0, 3.2, .3, .4, PAINT.sandTrim); for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) m.at(-2 + r * .28 + i * .56, .28 + r * .48, 3, 0, () => m.at(0, 0, 0, 0, () => { m.band(0, 2.4, .26, .26, 7, PAINT.timber); m.disc(2.4, 0, .26, 7, PAINT.sandTrim); m.disc(0, 0, .26, 7, PAINT.sandTrim, false); }, 0, Math.PI / 2)); void g;
  },
  market(m, g) {
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; m.at(Math.sin(a) * 3.9, 0, Math.cos(a) * 3.9, a, () => { m.box(0, 0, 0, .75, .5, .75, PAINT.rose); m.band(.5, 3, .26, .22, 8, PAINT.roseTrim); m.box(0, 3, 0, .7, .2, .7, PAINT.gold); }); }
    m.at(0, 0, 0, TAU / 16, () => { m.band(3.2, 3.6, 4.2, 4.2, 8, PAINT.roseTrim); inward(m, 3.2, 3.6, 3.6, 8, PAINT.rose); m.disc(3.2, 3.6, 4.2, 8, PAINT.rose, false); });
    m.tiles({ y0: 3.5, y1: 6.4, rows: 7, around: 30, radius: t => 4.7 * (1 - t) + .5 * t, rgb: PAINT.redTile }); inward(m, 3.5, 3.6, 4.6, 12, PAINT.woodDark); m.disc(3.62, 0, 4.6, 12, PAINT.woodDark, false); m.band(6.3, 7.1, .5, .45, 8, PAINT.roseTrim); m.tiles({ y0: 7, y1: 8.4, rows: 3, around: 10, radius: t => .8 * (1 - t) + .02, rgb: PAINT.redTile });
    for (let i = 0; i < 10; i++) { const a = i * 1.9, r = 1 + m.rnd() * 1.7, s = .55 + m.rnd() * .4; m.at(Math.sin(a) * r, 0, Math.cos(a) * r, a, () => { m.box(0, 0, 0, s * 1.3, s, s, PAINT.timber); for (let k = 0; k < 4; k++) m.box((k % 2 - .5) * s * .5, s, (k > 1 ? .2 : -.2), .2, .17, .2, [PAINT.cover, PAINT.gold, PAINT.leaf][i % 3], .7); }); } void g;
  },
  barracks(m, g) {
    const y = walls(m, g, 7, 5.2, [3.2, 2], (side, n) => side === 0 ? n ? [{ x: -2.2 }, { x: 0 }, { x: 2.2 }] : [{ x: 0, door: 1, w: 1.7, h: 2.5, rgb: PAINT.cover }] : n && side !== 2 ? [{ x: 0 }] : null);
    m.at(0, 0, 0, Math.PI / 2, () => { for (const yaw of [0, Math.PI]) m.at(0, 0, 0, yaw, () => gable(m, 2.82, y, 2.4, 3.72, PAINT.rose)); roof(m, 3.3, 4.2, y - .3, 2.9); }); for (const x of [-2.2, 2.2]) { m.box(x, 1, 2.72, 1.1, 1.6, .06, PAINT.cover); heart(m, x, 1.85, 2.78, .32, PAINT.gold); }
  },
};
/** Colours that turn Diamond's royal tower into Heart's. */
const ROSY = { stone: PAINT.rose, trim: PAINT.roseTrim, dark: PAINT.roseDark, glow: CANDLE };
export function landmark(name) { const m = createMason({ seed: 211 }), g = createMason({ seed: 211 }); LANDMARK[name](m, g); return done(m, g); }
export function wallTower() { const m = createMason({ seed: 223 }), g = createMason({ seed: 223 }); royalTower(m, g, 2.7, 10.4, 6.2, { windows: [4.6, 7.6], tile: PAINT.redTile, detail: .72, ...ROSY }); for (const y of [2.5]) for (const a of [0, Math.PI]) m.onWall(a, 2.75, y, () => { m.box(0, 0, .05, 1.2, 2.3, .05, PAINT.cover); heart(m, 0, 1.3, .12, .4, PAINT.gold); }); return done(m, g); }

/** The watermill, wheel toward +z (separate, axis along z, centred on MILL_WHEEL). */
export const MILL_WHEEL = { y: 1.1, z: 3.6, r: 2.35 };
export function watermill() {
  const m = createMason({ seed: 227 }), g = createMason({ seed: 227 });
  const y = walls(m, g, 4.6, 4, [2.8, 2.1], (side, n) => side === 2 ? n ? [{ x: -1, box: 1 }, { x: 1, box: 1 }] : [{ x: 0, door: 1 }] : side === 0 ? n ? [{ x: 0 }] : null : [{ x: 0 }]);
  for (const yaw of [0, Math.PI]) m.at(0, 0, 0, yaw, () => gable(m, 2.52, y, 2.7, 2.22)); roof(m, 3.05, 2.75, y - .3, 3.2); chimney(m, 1.6, -.8, 2.8, y);
  for (const s of [-1, 1]) m.box(s * .7, -1.6, 2.65, .3, 2.9, 1.1, PAINT.roseTrim); m.at(0, MILL_WHEEL.y, 1.9, 0, () => m.band(0, 2.3, .16, .16, 8, PAINT.iron), 0, Math.PI / 2);
  return done(m, g);
}
export function millWheel() {
  const m = createMason({ seed: 229 }), R = MILL_WHEEL.r, n = 14;
  for (const z of [-.42, .42]) for (let i = 0; i < n; i++) { const a = i / n * TAU, b = a + TAU / n, q = (t, r, d) => [Math.cos(t) * r, Math.sin(t) * r, z + d], k = .8 + m.rnd() * .3, c = [k, k, k, k]; m.quad(q(a, R - .3, .06), q(a, R, .06), q(b, R, .06), q(b, R - .3, .06), PAINT.wood, c); m.quad(q(b, R - .3, -.06), q(b, R, -.06), q(a, R, -.06), q(a, R - .3, -.06), PAINT.wood, c); m.quad(q(a, R, .06), q(a, R, -.06), q(b, R, -.06), q(b, R, .06), PAINT.wood, c); m.quad(q(b, R - .3, .06), q(b, R - .3, -.06), q(a, R - .3, -.06), q(a, R - .3, .06), PAINT.woodDark, c); }
  for (let i = 0; i < n; i++) m.at(0, 0, 0, 0, () => m.box(0, R - .5, 0, .09, .66, .9, PAINT.timber), i / n * TAU); for (let i = 0; i < 6; i++) for (const z of [-.42, .42]) m.at(0, 0, z, 0, () => m.box(0, .1, 0, .16, R - .3, .1, PAINT.wood), i / 6 * TAU);
  m.at(0, 0, -.6, 0, () => { m.band(0, 1.2, .3, .3, 8, PAINT.wood); m.disc(1.2, 0, .3, 8, PAINT.iron); }, 0, Math.PI / 2); return m.geometry();
}
export const SAILS = { y: 8.2, z: 2.5 };
export function windmill() {
  const m = createMason({ seed: 233 }), g = createMason({ seed: 233 }), r = y => 2.9 - y * .13;
  m.band(0, 3.6, r(0) - .06, r(3.6) - .06, 14, PAINT.mortar); m.roundWall({ y0: 0, y1: 3.6, courses: 7, around: 16, radius: r, rgb: PAINT.rose, plain: true, relief: .05 }); m.band(3.6, 3.85, r(3.6) + .3, r(3.6) + .3, 14, PAINT.roseWood); m.disc(3.85, 1.5, r(3.6) + .3, 14, PAINT.timber); m.disc(3.6, 1.5, r(3.6) + .3, 14, PAINT.woodDark, false);
  m.band(3.85, 9, r(3.85), r(9), 14, PAINT.stucco, .8, 1.05); for (let i = 0; i < 7; i++) m.onWall(i / 7 * TAU, r(6.4) + .02, 3.9, () => m.box(0, 0, 0, .14, 5, .14, PAINT.roseWood)); for (const y of [6.2, 8.8]) m.band(y, y + .18, r(y) + .07, r(y) + .07, 14, PAINT.roseWood);
  m.tiles({ y0: 8.9, y1: 11.8, rows: 6, around: 20, radius: t => 2.25 * Math.pow(1 - t, .85) + .02, rgb: PAINT.redTile }); m.band(11.7, 12.3, .1, .03, 6, PAINT.gold);
  both(m, g)(0, 0, r(1), 0, () => door(m, 1.3, 2.2)); for (const a of [2, 4.2]) both(m, g)(0, 0, 0, a, () => both(m, g)(0, 0, r(5), 0, () => windowOn(m, g, 0, 4.6, .75, 1.1, { rgb: CANDLE, trim: PAINT.roseTrim }))); m.at(0, SAILS.y, 1.2, 0, () => m.band(0, 1.5, .2, .2, 8, PAINT.iron), 0, Math.PI / 2);
  return done(m, g);
}
export function sails() {
  const m = createMason({ seed: 239 }); m.at(0, 0, -.2, 0, () => { m.band(0, .5, .34, .3, 8, PAINT.wood); m.disc(.5, 0, .3, 8, PAINT.gold); }, 0, Math.PI / 2);
  for (let i = 0; i < 4; i++) m.at(0, 0, 0, 0, () => { m.box(0, .2, 0, .16, 5, .12, PAINT.wood); for (let k = 0; k < 7; k++) m.box(.5, .9 + k * .66, .02, 1.05, .07, .05, PAINT.timber); for (const [z, f] of [[.05, 1], [-.01, -1]]) { const q = [[.1, 1, z], [1, 1, z], [1, 5, z], [.1, 5, z]]; m.quad(...(f > 0 ? q : q.reverse()), i % 2 ? PAINT.marbleTrim : PAINT.cover, [.8, .9, 1.05, 1]); } }, i * TAU / 4); return m.geometry();
}

/** Small things of the streets. */
export function townLamp() {
  const m = createMason({ seed: 241 }), g = createMason({ seed: 241 }); m.box(0, 0, 0, .5, .34, .5, PAINT.rose, .85); m.band(.34, 2.45, .08, .055, 6, PAINT.iron); m.band(1.3, 1.4, .1, .1, 6, PAINT.gold); m.box(0, 2.45, 0, .42, .08, .42, PAINT.gold);
  for (const x of [-.16, .16]) for (const z of [-.16, .16]) m.box(x, 2.53, z, .045, .5, .045, PAINT.iron); m.box(0, 3.03, 0, .56, .34, .56, PAINT.redTile, .08); m.box(0, 3.34, 0, .08, .2, .08, PAINT.gold, .1); g.box(0, 2.55, 0, .25, .44, .25, [2.4, 1.35, .5], .8, 1); return done(m, g);
}
export function stall(kind) {
  const m = createMason({ seed: 251 + kind }), cloth = kind ? PAINT.cover : PAINT.gold;
  for (const x of [-1.1, 1.1]) for (const z of [-.6, .6]) m.box(x, 0, z, .1, z > 0 ? 2.1 : 2.5, .1, PAINT.roseWood); m.box(0, 0, .5, 2.3, .85, .6, PAINT.timber); m.box(0, .85, .5, 2.5, .08, .75, PAINT.wood);
  for (let i = 0; i < 6; i++) { const x0 = -1.35 + i * .45, x1 = x0 + .45, rgb = i % 2 ? PAINT.marbleTrim : cloth; m.quad([x0, 2.05, 1.1], [x1, 2.05, 1.1], [x1, 2.65, -.75], [x0, 2.65, -.75], rgb, [.95, .95, 1.1, 1.1]); m.quad([x0, 2.62, -.75], [x1, 2.62, -.75], [x1, 2.02, 1.1], [x0, 2.02, 1.1], rgb, [.5, .5, .5, .5]); m.tri([x0, 2.05, 1.1], [x0 + .225, 1.75, 1.12], [x1, 2.05, 1.1], rgb); }
  for (let i = 0; i < 16; i++) m.box(-1 + (i % 8) * .28, .93, .32 + Math.floor(i / 8) * .3, .2, .13 + m.rnd() * .08, .2, [PAINT.cover, PAINT.leaf, PAINT.gold, PAINT.copper][Math.floor(m.rnd() * 4)], .7);
  m.at(-1.7, 0, .9, .4, () => m.box(0, 0, 0, .7, .6, .6, PAINT.timber)); m.at(1.75, 0, .5, 0, () => { m.band(0, .4, .28, .36, 8, PAINT.timber); m.band(.4, .8, .36, .28, 8, PAINT.timber); m.disc(.78, 0, .28, 8, PAINT.wood); m.band(.18, .25, .35, .36, 8, PAINT.iron); }); return m.geometry();
}
export function well() {
  const m = createMason({ seed: 257 }); m.roundWall({ y0: 0, y1: .85, courses: 3, around: 12, radius: () => 1.1, rgb: PAINT.rose, relief: .07 }); m.band(.85, 1, 1.22, 1.22, 14, PAINT.roseTrim); m.disc(1, .8, 1.22, 14, PAINT.roseTrim); inward(m, .2, 1, .8, 14, PAINT.roseDark); m.disc(.3, 0, .8, 14, PAINT.dark);
  for (const x of [-1, 1]) m.box(x, .9, 0, .16, 1.7, .16, PAINT.roseWood); m.at(-1, 2.2, 0, 0, () => m.band(0, 2, .08, .08, 6, PAINT.wood), -Math.PI / 2); m.box(.1, 1.3, 0, .04, .8, .04, PAINT.sandTrim); m.band(1, 1.35, .15, .2, 8, PAINT.timber); m.at(0, 0, 0, Math.PI / 2, () => roof(m, 1.1, 1.5, 2.5, .9, { rows: 2, cols: 4 })); return m.geometry();
}
/** A patch of standing wheat, soil flush with the ground. */
export function wheat() {
  const m = createMason({ seed: 263 }); m.disc(.04, 0, 4.6, 12, PAINT.woodDark, true, .8);
  for (let r = -5; r <= 5; r++) for (let i = 0; i < 13; i++) { const x = r * .78, z = -4.3 + i * .72 + (r & 1) * .3; if (Math.hypot(x, z) > 4.3) continue; const h = .8 + m.rnd() * .5, k = .75 + m.rnd() * .4, a = m.rnd() * 3; m.at(x, 0, z, a, () => { for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) m.at(0, 0, 0, yaw, () => m.tri([-.28, .02, 0], [.28, .02, 0], [(m.rnd() - .5) * .3, h, 0], PAINT.gold, [.35 * k, .35 * k, 1.1 * k])); }); } return m.geometry();
}
/** A boat, bow toward +z. */
export function boat() {
  const m = createMason({ seed: 269 }), at = (t, s, up) => { const w = Math.sin(Math.min(1, t * 1.6 + .32) * Math.PI / 2) * Math.cos(Math.max(0, t - .45) / .55 * Math.PI / 2 * .98) * .82; return [s * w * (up ? 1 : .55), up ? .75 + Math.pow(Math.abs(t - .4), 2) * 1.2 : .05 + Math.pow(Math.max(0, t - .6), 2) * 2, -1.8 + t * 4.3]; }, n = 7;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; for (const s of [-1, 1]) { const out = [at(a, s, 0), at(b, s, 0), at(b, s, 1), at(a, s, 1)]; m.quad(...(s < 0 ? out : [...out].reverse()), i % 2 ? PAINT.timber : PAINT.wood, s < 0 ? [.6, .6, 1.1, 1.1] : [1.1, 1.1, .6, .6]); const back = [...out].reverse(); m.quad(...(s < 0 ? back : [...back].reverse()), PAINT.woodDark, [.9, .9, .6, .6]); } m.quad(at(a, -1, 0), at(b, -1, 0), at(b, 1, 0), at(a, 1, 0), PAINT.woodDark); }
  m.quad(at(0, -1, 0), at(0, 1, 0), at(0, 1, 1), at(0, -1, 1), PAINT.timber, [.6, .6, 1, 1]); m.quad(at(0, -1, 1), at(0, 1, 1), at(0, 1, 0), at(0, -1, 0), PAINT.timber); for (const z of [-.9, .5]) m.box(0, .5, z, 1.45, .09, .4, PAINT.timber); return m.geometry();
}
/** Fountain with a heart-crowned stem; r: basin radius, h: height. */
export function heartFountain(r, h) {
  const m = createMason({ seed: 271 }), n = Math.round(TAU * r / 1.1);
  for (let i = 0; i < n; i++) m.onWall((i + .5) / n * TAU, r, 0, () => { m.box(0, -.4, 0, TAU * r / n - .02, .85, .6, i % 4 ? PAINT.rose : PAINT.roseTrim); m.box(0, .45, 0, TAU * r / n + .04, .14, .74, i % 4 ? PAINT.roseTrim : PAINT.gold); }); m.disc(-.35, 0, r - .2, 24, PAINT.roseDark, true, .8);
  m.band(-.3, .5, r * .3, r * .22, 10, PAINT.rose); m.band(.5, h - .4, r * .12, r * .09, 10, PAINT.roseTrim); m.band(h * .5, h * .5 + .14, r * .14, r * .14, 10, PAINT.gold); m.band(h - .5, h, r * .1, r * .42, 16, PAINT.roseTrim, .6, 1); inward(m, h - .16, h, r * .39, 16, PAINT.roseDark); m.band(h, h + .16, r * .44, r * .44, 16, PAINT.gold); m.disc(h + .16, r * .37, r * .44, 16, PAINT.gold); m.band(h - .1, h + .6, r * .07, r * .04, 8, PAINT.gold);
  for (const yaw of [0, Math.PI]) m.at(0, h + 1, 0, yaw, () => heart(m, 0, 0, .02, r * .13 + .12, PAINT.cover, 1.2)); return m.geometry();
}
/** A canal bridge along z: L long, 3 wide, deck top at y = .5, water passing below. */
export function canalBridge(L, span) {
  const m = createMason({ seed: 277 }), rows = Math.round(L / .8);
  for (let i = 0; i < rows; i++) for (let k = 0; k < 3; k++) m.box(-.92 + k * .92, .2, -L / 2 + (i + .5) * L / rows, .88, .3, L / rows - .04, m.rnd() < .2 ? PAINT.roseTrim : PAINT.cobble, 1, .85 + m.rnd() * .2);
  for (const s of [-1, 1]) m.at(s * 1.5, 0, 0, s * Math.PI / 2, () => {
    const N = 12; for (let i = 0; i < N; i++) { const a = -L / 2 + i * L / N, b = a + L / N, under = x => Math.abs(x) < span ? -1.5 + Math.sqrt(1 - (x / span) ** 2) * 1.45 : -1.5; m.quad([a, under(a), .06], [b, under(b), .06], [b, .5, .06], [a, .5, .06], i % 2 ? PAINT.rose : PAINT.roseTrim, [.6, .6, 1, 1]); }
    m.box(0, .5, -.05, L, .55, .24, PAINT.rose); m.box(0, 1.05, -.05, L + .1, .14, .36, PAINT.roseTrim); for (const x of [-L / 2, 0, L / 2]) { m.box(x, 0, -.05, .5, 1.4, .5, PAINT.roseTrim); m.box(x, 1.4, -.05, .34, .34, .34, PAINT.gold, .1); } heart(m, 0, .78, .1, .24, PAINT.gold);
  }); return m.geometry();
}
/** Both canal banks (z along the canal, street level at y = 0): coping stones, and stone facing that follows the carved slope. */
export function quays(length, half, bank, depth) {
  const m = createMason({ seed: 281 }), n = Math.round(length / 1.7), rows = 4, y = t => .1 - depth * t * t * (3 - 2 * t);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const a = -length / 2 + i * length / n + .02, b = a + length / n - .04; m.box(s * (half + bank + .2), -.3, (a + b) / 2, .62, .52, b - a, i % 5 ? PAINT.roseTrim : PAINT.rose);
    for (let r = 0; r < rows; r++) { const p = (t, z) => [s * (half + bank - t * bank), y(t), z], t0 = r / rows, t1 = (r + .93) / rows, k = (.95 - r * .12) * (.85 + m.rnd() * .3), q = [p(t1, a), p(t1, b), p(t0, b), p(t0, a)]; m.quad(...(s > 0 ? q : q.reverse()), r === 3 ? PAINT.moss : PAINT.rose, [k, k, k, k]); }
  }
  return m.geometry();
}
/** A bed of flowers that opens when the water is back. */
export function flowerBed() {
  const m = createMason({ seed: 287 }); for (let i = 0; i < 46; i++) { const a = m.rnd() * TAU, r = Math.sqrt(m.rnd()) * .85, h = .16 + m.rnd() * .34; leaf(m, Math.sin(a) * r, h * .5, Math.cos(a) * r, .17); if (i % 2) leaf(m, Math.sin(a) * r, h + .1, Math.cos(a) * r + .08, .12, [PAINT.cover, PAINT.gold, [.8, .35, .45], PAINT.page][i % 4]); } return m.geometry();
}
/** One run of the city wall, L long along z, h tall and t thick, standing on y = 0. */
export function cityWall(L, h, t) {
  const m = createMason({ seed: 283 }), bays = Math.max(1, Math.round(L / 7));
  for (const s of [-1, 1]) m.at(s * t / 2, 0, 0, s * Math.PI / 2, () => {
    m.quad([-L / 2, 0, -.04], [L / 2, 0, -.04], [L / 2, h, -.04], [-L / 2, h, -.04], PAINT.mortar, [.6, .6, .9, .9]); m.ashlar(L, h, 2.2, 1.15, { rgb: PAINT.rose, plain: true, relief: .06 });
    m.flush(() => { m.box(0, 0, .14, L, .8, .3, PAINT.roseDark); m.box(0, h - 1, .1, L, .22, .24, PAINT.roseTrim); for (let i = 0; i <= bays; i++) { const x = Math.max(-L / 2 + .6, Math.min(L / 2 - .6, -L / 2 + i * L / bays)); m.box(x, 0, .22, 1, h * .7, .5, PAINT.rose); m.box(x, h * .7, .2, 1.1, .16, .55, PAINT.roseTrim); } });
    for (let i = 0; i < bays; i++) { const x = -L / 2 + (i + .5) * L / bays; if (i % 2) { m.box(x, 2.4, .08, 1.3, 2.7, .05, PAINT.cover); heart(m, x, 3.9, .14, .42, PAINT.gold); } else { m.box(x, 2.6, .06, .2, 1.6, .06, PAINT.dark); m.box(x, 3.3, .06, .8, .2, .06, PAINT.dark); } }
    for (let i = 0, k = Math.round(L / 1.9); i < k; i++) { const x = -L / 2 + (i + .5) * L / k; m.box(x, h + .22, -.22, L / k * .58, .8, .44, PAINT.rose); m.box(x, h + 1.02, -.22, L / k * .66, .14, .54, PAINT.roseTrim); }
  }); m.box(0, h, 0, t + .3, .22, L, PAINT.roseTrim); return m.geometry();
}

/** Blossom tree: trunk (solid) and crown, which the town tints from withered to pink as the water returns. */
export function blossomTree(kind) {
  const m = createMason({ seed: 307 + kind }), c = createMason({ seed: 307 + kind }), tips = [];
  const limb = (x, y, z, r, len, yaw, pitch, deep) => m.at(x, y, z, yaw, () => { m.band(0, len, r, r * .62, 6, PAINT.roseWood, .6, .95); }, 0, pitch) || (() => {
    const s = Math.sin(pitch) * len, e = [x + Math.sin(yaw) * s, y + Math.cos(pitch) * len, z + Math.cos(yaw) * s];
    if (!deep) return tips.push(e); for (let i = 0; i < 3; i++) limb(...e, r * .6, len * (.6 + m.rnd() * .2), yaw + i * TAU / 3 + m.rnd(), .5 + m.rnd() * .5, deep - 1);
  })();
  limb(0, -.1, 0, .3, 2.1, kind, .12, 1); for (let i = 0; i < 5; i++) m.at(0, 0, 0, i * TAU / 5, () => m.box(0, -.1, .3, .16, .3, .5, PAINT.roseWood, .4));
  tips.push([0, 4, 0], [.5, 4.7, .3]);
  for (const [x, y, z] of tips) for (let i = 0; i < 95; i++) { // petals on the skin of each cloud, dark below and pale on top; drawn from both sides
    const u = c.rnd() * 2 - 1, a = c.rnd() * TAU, q = Math.sqrt(1 - u * u), r = 1.2 + c.rnd() * .35, s = .2 + c.rnd() * .13, k = .6 + (u + 1) * .28 + c.rnd() * .2;
    c.at(x + Math.sin(a) * q * r * 1.15, y + .35 + u * r * .72, z + Math.cos(a) * q * r * 1.15, a, () => c.quad([-s, -s * .3, .05], [0, -s, 0], [s, -s * .2, .05], [0, s, -.04], i % 5 ? [1, .36, .48] : [1, .62, .68], [k, k * .8, k, k * 1.15]), (c.rnd() - .5) * 2, -Math.asin(u) * .7);
  }
  return { solid: m.geometry(), crown: c.geometry() };
}

/**
 * The palace, centred on its plinth with the front toward +z. hall: x0..x1, z0..z1 of the throne hall, its height, wall
 * and door; rise: the plinth's height. inside has its light painted in. The outline follows HALL and PALACE in the model.
 */
export function palace({ plinth: P, rise, hall }) {
  const m = createMason({ seed: 311 }), g = createMason({ seed: 311 }), n = createMason({ seed: 313 }), f = createMason({ seed: 313 }), put = both(m, g);
  const { x0, x1, z0, z1, height: H, wall: T, door: D, doorHeight: DH } = hall, w = x1 - x0 + T, d = z1 - z0 + T, zc = (z0 + z1) / 2, F = z1 + T / 2;
  // plinth, with a balustrade that leaves the stair open
  m.sides(P * 2, P * 2, (fw, side) => {
    m.quad([-P, 0, -.05], [P, 0, -.05], [P, rise, -.05], [-P, rise, -.05], PAINT.mortar); m.ashlar(fw, rise, 1.5, .8, { rgb: PAINT.rose, relief: .08 });
    m.flush(() => { m.box(0, -.1, .15, fw + .3, .5, .4, PAINT.roseDark); });
    for (let i = 0; i <= 10; i++) { const x = -P + .3 + i * (P * 2 - .6) / 10; if (side || Math.abs(x) > 3.2) { m.box(x, rise, -.35, .5, 1.05, .5, PAINT.roseTrim); m.box(x, rise + 1.05, -.35, .34, .3, .34, PAINT.gold, .1); } }
    for (const s of side ? [0] : [-1, 1]) { const L = side ? fw - .8 : P - 3.6, x = s * (3.3 + L / 2); m.box(x, rise, -.35, L, .14, .34, PAINT.rose); m.box(x, rise + .78, -.35, L, .16, .4, PAINT.roseTrim); for (let i = 0, k = Math.round(L / .62); i < k; i++) m.box(x - L / 2 + (i + .5) * L / k, rise + .14, -.35, .17, .64, .17, PAINT.roseTrim, .7); }
  });
  for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) { const a = -P + i * 2, b = -P + j * 2, k = .8 + m.rnd() * .34, y = rise + .012, c = (i + j) % 5 ? PAINT.cobble : PAINT.roseTrim; m.quad([a, rise, b + 2], [a + 2, rise, b + 2], [a + 2, rise, b], [a, rise, b], PAINT.mortar); m.quad([a + .04, y, b + 1.96], [a + 1.96, y, b + 1.96], [a + 1.96, y, b + .04], [a + .04, y, b + .04], c, [k, k, k * .95, k * .95]); }
  // the stair: ten steps over the ramp the model walks, between stepped cheeks
  for (let i = 0; i < 12; i++) { const y = rise * (i + 1) / 12; m.box(0, y - rise / 12 - .3, P + 8 - (i + .5) * 8 / 12, 6, rise / 12 + .3, 8 / 12 + .02, i % 2 ? PAINT.roseTrim : PAINT.rose); m.box(0, y, P + 8 - (i + .5) * 8 / 12, 2.4, .03, 8 / 12 + .02, PAINT.cover); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = rise * (i + 1) / 4; m.box(s * 3.35, 0, P + 7 - i * 2, .7, y + .35, 2, PAINT.rose); m.box(s * 3.35, y + .35, P + 7 - i * 2, .85, .16, 2.05, PAINT.roseTrim); if (i % 3 === 0) { m.band(0, .1, .1, .1, 4, PAINT.gold); m.at(s * 3.35, y + .5, P + 7 - i * 2, 0, () => { m.band(0, .5, .16, .36, 8, PAINT.gold); }); g.at(s * 3.35, y + .95, P + 7 - i * 2, 0, () => { g.band(0, .55, .28, .02, 6, FLAME, 1, .5); }); } }
  // the hall's outside
  put(0, rise, zc, 0, () => {
    m.sides(w, d, (fw, side) => {
      const front = !side, hole = front ? D / 2 + .1 : 0;
      for (const [a, b, lo] of front ? [[-fw / 2, -hole, 0], [hole, fw / 2, 0], [-hole, hole, DH]] : [[-fw / 2, fw / 2, 0]]) { m.quad([a, lo, 0], [b, lo, 0], [b, H, 0], [a, H, 0], PAINT.mortar, [.6, .6, .9, .9]); m.at((a + b) / 2, lo, 0, 0, () => m.ashlar(b - a, H - lo, 1.3, .7, { rgb: PAINT.roseTrim, plain: true, relief: .05 })); }
      m.flush(() => { m.box(0, H - .7, .12, fw, .22, .26, PAINT.gold); m.box(0, H - .1, .2, fw + .3, .35, .5, PAINT.roseTrim); if (!front) m.box(0, 0, .16, fw, .7, .34, PAINT.rose); });
      for (let i = 0, k = Math.round(fw / 1.8); i < k; i++) m.box(-fw / 2 + (i + .5) * fw / k, H + .25, -.15, fw / k * .56, .85, .5, PAINT.roseTrim, .92);
      if (side % 2) for (const z of [z0 + 5, zc, z1 - 5]) { const u = (side === 1 ? -1 : 1) * (z - zc); m.at(u, 3.4, .05, 0, () => { m.archFrame(1.7, 3.6, .28, .3, .05, PAINT.gold); }); m.box(u + 3.6, 0, .35, .9, H * .74, .8, PAINT.rose); m.box(u + 3.6, H * .74, .3, 1, .8, .7, PAINT.roseTrim, .4); }
    });
    for (const s of [-1, 1]) for (const z of [z0 + 5, zc, z1 - 5]) g.at(s * w / 2, 0, z - zc, s * Math.PI / 2, () => g.at(0, 3.4, .12, 0, () => g.archFill(1.7, 3.6, 0, ROSE, (u, v) => .45 + v * .55 + ((Math.round(v * 9)) % 2) * .12)));
  });
  // front: the gold-ribbed doorway, a rose window with a heart in it, and a steep gable between two towers
  put(0, rise, F, 0, () => {
    m.archFrame(D + .9, DH + 1.1, .5, .5, .1, PAINT.rose); m.archFrame(D + .2, DH + .5, .35, .34, T, PAINT.gold);
    for (const s of [-1, 1]) { m.at(s * (D / 2 + 1.5), 0, .55, 0, () => { m.band(0, .5, .5, .42, 8, PAINT.rose); m.band(.5, 5.4, .28, .24, 8, PAINT.roseTrim); m.band(5.4, 5.9, .26, .5, 8, PAINT.gold); m.box(0, 5.9, 0, 1.1, .25, 1.1, PAINT.roseTrim); m.at(0, 6.15, 0, 0, () => heart(m, 0, .45, .05, .42, PAINT.gold)); }); m.box(s * 6.1, 2.4, .1, 1.5, 4.6, .06, PAINT.cover); m.box(s * 6.1, 7, .14, 1.9, .14, .16, PAINT.gold); m.tri([s * 6.1 - .75, 2.4, .13], [s * 6.1, 1.5, .13], [s * 6.1 + .75, 2.4, .13], PAINT.cover); heart(m, s * 6.1, 5.2, .16, .5, PAINT.gold); }
    m.tri([-6.4, H + .2, .1], [6.4, H + .2, .1], [0, H + 7.6, .1], PAINT.roseTrim, [.8, .8, 1.05]); m.at(0, H + .2, .16, 0, () => m.ashlar(12.6, 7.2, 1.2, .62, { rgb: PAINT.roseTrim, plain: true, relief: .05, skip: (a, b, c, e) => Math.max(Math.abs(a), Math.abs(c)) > 6.2 * (1 - e / 7.5) || (Math.hypot((a + c) / 2, (b + e) / 2 - 2.6) < 2.2) }));
    for (const s of [-1, 1]) m.at(s * 3.2, H + 3.95, .2, 0, () => m.box(0, 0, 0, 9.9, .4, .6, PAINT.gold), -s * .858);
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, b = a + TAU / 16, q = (t, r, z) => [Math.sin(t) * r, H + 2.8 + Math.cos(t) * r, z]; m.quad(q(b, 1.75, .4), q(b, 2.2, .34), q(a, 2.2, .34), q(a, 1.75, .4), i % 2 ? PAINT.gold : PAINT.roseTrim); g.tri([0, H + 2.8, .24], q(b, 1.8, .24), q(a, 1.8, .24), i % 2 ? [.75, .16, .3] : [1.1, .5, .3], [.6, 1, 1]); }
    g.at(0, 0, .3, 0, () => heart(g, 0, H + 2.7, 0, .95, ROSE, 1.1));
  });
  m.at(0, rise + H + .2, 0, 0, () => { roof(m, 6.5, d / 2 + .15, 0, 7.4, { at: [0, 0, zc] }); m.quad([-w / 2, .02, zc + d / 2], [w / 2, .02, zc + d / 2], [w / 2, .02, zc - d / 2], [-w / 2, .02, zc - d / 2], PAINT.roseDark, [.8, .8, .8, .8]); m.at(0, 0, zc - d / 2, Math.PI, () => m.tri([-6.4, 0, .1], [6.4, 0, .1], [0, 7.4, .1], PAINT.rose, [.8, .8, 1])); });
  for (const x of [x0, x1]) for (const z of [z0, z1]) put(x, rise, z, 0, () => royalTower(m, g, 2.05, z > 0 ? 14.5 : 12, z > 0 ? 8 : 6.5, { windows: [z > 0 ? 9.4 : 7.6], tile: PAINT.redTile, detail: .76, ...ROSY }));
  put(0, rise + H, z0 + 5.5, 0, () => royalTower(m, g, 3.1, 13.5, 9.5, { windows: [8.6], tile: PAINT.redTile, detail: .76, ...ROSY })); // the queen's tower, over the throne
  for (const x of [-1, 1]) put(x * 4.5, rise + H, z0 + 3.4, 0, () => royalTower(m, g, 1.05, 9, 5, { windows: [6], tile: PAINT.redTile, detail: .95, ...ROSY }));

  // inside: arcaded walls, a painted vault, the runner and the throne
  const lamps = [], X = x1 - T / 2, Zb = z0 + T / 2, Zf = z1 - T / 2, daisZ = Zb + 2.4, inside = both(n, f);
  inside(0, rise, 0, 0, () => {
    n.at(0, 0, 0, 0, () => { const N = 9, M = 9, sx = X * 2 / N, sz = (Zf - Zb) / M; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = -X + i * sx, b = Zb + j * sz, k = .85 + n.rnd() * .25; n.quad([a, .015, b + sz], [a + sx, .015, b + sz], [a + sx, .015, b], [a, .015, b], (i + j) % 2 ? PAINT.roseTrim : PAINT.rose, [k, k, k, k]); } n.box(0, -.1, z1, D, .118, T + .04, PAINT.roseTrim); });
    const face = (fw, place, holes) => place(() => {
      for (const [a, b, lo] of holes) { n.quad([a, lo, 0], [b, lo, 0], [b, H, 0], [a, H, 0], PAINT.roseDark, [.6, .6, .6, .6]); n.at((a + b) / 2, lo, 0, 0, () => n.ashlar(b - a, H - lo, 1.3, .7, { rgb: PAINT.roseTrim, plain: true, relief: .05 })); }
      if (holes.length < 2) n.flush(() => { n.box(0, 0, .05, fw, 1.5, .12, PAINT.roseWood); n.box(0, 1.5, .08, fw, .14, .2, PAINT.gold); }); n.flush(() => n.box(0, H - .6, .1, fw, .3, .3, PAINT.gold));
    });
    const L = Zf - Zb, mid = (Zf + Zb) / 2;
    for (const s of [-1, 1]) {
      face(L, fn => n.at(s * X, 0, mid, -s * Math.PI / 2, fn), [[-L / 2, L / 2, 0]]);
      for (const z of [z0 + 5, zc, z1 - 5]) { inside(s * X, 3.4, z, -s * Math.PI / 2, () => { n.archFrame(1.7, 3.6, .26, .26, .1, PAINT.gold); f.archFill(1.7, 3.6, .08, [1.7, .62, .72], (u, v) => .55 + v * .5 + (Math.round(v * 9) % 2) * .12); }); lamps.push({ x: s * (X - .9), y: rise + 5, z, rgb: [1.3, .5, .55], reach: 8 }); }
      for (const z of [z0 + 7.5, z1 - 7.5]) n.at(s * X, 0, z, -s * Math.PI / 2, () => { n.box(0, 3.6, .1, 1.7, 3.9, .05, PAINT.cover); n.tri([-.85, 3.6, .13], [0, 2.8, .13], [.85, 3.6, .13], PAINT.cover); n.box(0, 7.5, .12, 2, .13, .16, PAINT.gold); heart(n, 0, 5.8, .15, .55, PAINT.gold); });
    }
    face(X * 2, fn => n.at(0, 0, Zb, 0, fn), [[-X, X, 0]]);
    face(X * 2, fn => n.at(0, 0, Zf, Math.PI, fn), [[-X, -D / 2, 0], [D / 2, X, 0], [-D / 2, D / 2, DH]]);
    for (const s of [-1, 1]) n.at(s * D / 2, 0, z1, -s * Math.PI / 2, () => n.quad([-T / 2, 0, 0], [T / 2, 0, 0], [T / 2, DH, 0], [-T / 2, DH, 0], PAINT.roseTrim, [.6, .6, .8, .8])); n.quad([-D / 2, DH, z1 - T / 2], [D / 2, DH, z1 - T / 2], [D / 2, DH, z1 + T / 2], [-D / 2, DH, z1 + T / 2], PAINT.rose, [.5, .5, .5, .5]);
    // columns, the arches between them and a ribbed ceiling set with gold stars
    const rows = [z1 - 5, zc, z0 + 7];
    for (const s of [-1, 1]) for (const z of rows) n.at(s * 5.5, 0, z, 0, () => { n.box(0, 0, 0, 1.3, .35, 1.3, PAINT.rose); n.band(.35, .6, .62, .5, 10, PAINT.gold); n.band(.6, H - 2.2, .44, .38, 10, PAINT.roseTrim, .85, 1.05); n.band(H - 2.2, H - 1.6, .4, .78, 10, PAINT.gold); n.box(0, H - 1.6, 0, 1.35, .24, 1.35, PAINT.roseTrim); n.box(0, H - 1.36, 0, .8, 1.36, .8, PAINT.rose); });
    for (const s of [-1, 1]) n.box(s * 5.5, H - .55, mid, .6, .55, L, PAINT.roseWood); for (const z of rows) n.box(0, H - .5, z, X * 2, .5, .55, PAINT.roseWood);
    n.quad([-X, H - .02, Zb], [X, H - .02, Zb], [X, H - .02, Zf], [-X, H - .02, Zf], PAINT.cover, [.7, .7, .7, .7]); for (let i = 0; i < 42; i++) { const x = (n.rnd() - .5) * X * 1.9, z = mid + (n.rnd() - .5) * L * .95, r = .1 + n.rnd() * .1; f.quad([x - r, H - .05, z], [x, H - .05, z - r], [x + r, H - .05, z], [x, H - .05, z + r], [1.1, .62, .2]); }
    // runner, dais (two low steps drawn on the model's one) and the throne in front of a great glass heart
    n.box(0, .012, (Zf + daisZ + 2.4) / 2, 2.6, .025, Zf - daisZ - 2.4, PAINT.cover); for (const s of [-1, 1]) n.box(s * 1.35, .012, (Zf + daisZ + 2.4) / 2, .12, .035, Zf - daisZ - 2.4, PAINT.gold);
    n.box(0, 0, daisZ, 9, .4, 4.8, PAINT.rose); n.box(0, .36, daisZ + 2.4, 9.06, .07, .1, PAINT.gold); n.box(0, .4, daisZ + .4, 2.6, .02, 4, PAINT.cover);
    const tz = Zb + 1.2; n.at(0, .4, tz, 0, () => {
      n.box(0, 0, 0, 1.9, .5, 1.4, PAINT.gold); n.box(0, .5, .05, 1.5, .2, 1.1, PAINT.cover); n.box(0, .5, -.6, 1.9, 2.5, .26, PAINT.gold, .9); n.box(0, .7, -.45, 1.4, 2, .08, PAINT.cover);
      for (const s of [-1, 1]) { n.box(s * .9, .5, 0, .24, .75, 1.2, PAINT.gold); n.box(s * .9, 1.25, .5, .34, .24, .34, PAINT.gold, .4); n.box(s * .98, 0, -.6, .26, 3.5, .3, PAINT.gold); n.box(s * .98, 3.5, -.6, .3, .5, .3, PAINT.gold, .05); } heart(n, 0, 3.4, -.44, .72, PAINT.gold); heart(f, 0, 3.4, -.3, .42, ROSE);
    });
    inside(0, 0, Zb, 0, () => { for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, b = a + TAU / 18, q = (t, r) => [Math.sin(t) * r, 6.1, .14, Math.cos(t) * r], c = (t, r) => [q(t, r)[0], 6.1 + q(t, r)[3], .16]; n.quad(c(b, 1.85), c(b, 2.2), c(a, 2.2), c(a, 1.85), PAINT.gold); f.tri([0, 6.1, .13], c(b, 1.85), c(a, 1.85), i % 2 ? [.5, .08, .16] : [.85, .35, .22], [.7, 1, 1]); } heart(f, 0, 6, .2, 1.15, ROSE); }); lamps.push({ x: 0, y: rise + 5.5, z: Zb + 1.6, rgb: [1.9, .7, .75], reach: 11 });
    for (const s of [-1, 1]) for (const z of [daisZ + 1.7, z1 - 2.2]) { n.at(s * 3.7, z > 0 ? 0 : .4, z, 0, () => { n.band(0, .12, .36, .3, 8, PAINT.gold); n.band(.12, 1.7, .06, .06, 6, PAINT.gold); n.band(1.7, 1.95, .1, .34, 8, PAINT.gold); }); f.at(s * 3.7, z > 0 ? 1.9 : 2.3, z, 0, () => f.band(0, .5, .22, .02, 6, FLAME, 1, .6)); lamps.push({ x: s * 3.7, y: rise + 2.8, z, rgb: [1.5, .75, .3], reach: 8 }); }
    for (const z of rows) { n.at(0, H - 3.1, z, 0, () => { n.band(.4, 3.1, .035, .035, 5, PAINT.gold); n.band(0, .14, 1.15, 1.15, 14, PAINT.gold); inward(n, 0, .14, 1.05, 14, PAINT.gold); n.disc(.14, 1.05, 1.15, 14, PAINT.gold); n.disc(0, 1.05, 1.15, 14, PAINT.gold, false); for (let i = 0; i < 4; i++) n.at(0, 0, 0, i * TAU / 4, () => n.box(.55, .1, 0, 1.15, .04, .04, PAINT.gold)); }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; n.box(Math.sin(a) * 1.1, H - 2.96, z + Math.cos(a) * 1.1, .09, .24, .09, PAINT.page); f.at(Math.sin(a) * 1.1, H - 2.72, z + Math.cos(a) * 1.1, 0, () => f.band(0, .24, .07, .01, 5, FLAME, 1, .7)); } lamps.push({ x: 0, y: rise + H - 2.4, z, rgb: [1.5, .8, .42], reach: 13 }); }
  });
  return { outside: done(m, g), inside: { solid: bakeLight(n.geometry(), lamps, [.33, .25, .28]), light: f.geometry() } };
}

const ROCK = [.42, .15, .14], ROCK_LOW = [.17, .06, .11], TURF = [.2, .06, .07], TURF_LIGHT = [.27, .09, .09];
/**
 * One risen island, its top at y = 0. outline: rim points; rings: [[fraction of depth, scale]...] of the spike; hash(a, b): 0..1.
 * keep: directions (radians, atan2(x, z)) of bridges, left clear. kind: 'spring' | 'spire' | 'listening' | 'hop'.
 */
export function reefIsland({ outline, radius, depth, rings, hash, index, keep = [], kind }) {
  const m = createMason({ seed: 331 + index }), g = createMason({ seed: 331 + index }), n = outline.length * 3;
  const rim = outline.flatMap(([x, z], i) => { const [a, b] = outline[(i + 1) % outline.length]; return [0, 1, 2].map(k => [x + (a - x) * k / 3, z + (b - z) * k / 3]); });
  // the spike in thin ledges of rock: each stratum steps out over the next
  const steps = [], R = rings; for (let r = 0; r + 1 < R.length; r++) { const k = r > 0 && r < 4 ? 3 : 2; for (let i = 0; i < k; i++) { const t = i / k; steps.push([R[r][0] + (R[r + 1][0] - R[r][0]) * t, R[r][1] + (R[r + 1][1] - R[r][1]) * t]); } } steps.push(R[R.length - 1]);
  const at = (s, i, out = 1) => { const [d, k] = steps[s], [x, z] = rim[i % n], j = s ? (.86 + hash(i % n + index, s * 31) * .28) * out : 1; return [x * k * j, -d * depth + (s ? (hash(i % n * 7, s + index) - .5) * depth * .03 : 0), z * k * j]; };
  for (let s = 0; s + 1 < steps.length; s++) for (let i = 0; i < n; i++) {
    const t = s / steps.length, c = ROCK.map((v, j) => (v + (ROCK_LOW[j] - v) * t) * (s % 2 ? 1.25 : .85)), k = .8 + hash(i, s + 90) * .45;
    m.quad(at(s + 1, i, 1.05), at(s, i), at(s, i + 1), at(s + 1, i + 1, 1.05), c, [k * .6, k * 1.15, k * 1.15, k * .6]);
    if (s + 2 < steps.length) m.quad(at(s + 1, i), at(s + 1, i, 1.05), at(s + 1, i + 1, 1.05), at(s + 1, i + 1), ROCK_LOW, [.6, .6, .6, .6]); // the ledge's underside
  }
  // turf: a rose lawn, lighter in the middle, with a ragged fringe hanging over the rock
  for (let i = 0; i < n; i++) {
    const a = rim[i], b = rim[(i + 1) % n], p = (q, s, y = 0) => [q[0] * s, y, q[1] * s];
    m.tri([0, 0, 0], p(b, .55), p(a, .55), TURF_LIGHT, [1, .85, .85]); m.quad(p(a, 1), p(a, .55), p(b, .55), p(b, 1), TURF, [1.15, 1.3, 1.3, 1.15]);
    const drop = .5 + hash(i, 5 + index) * 1.1; m.quad(p(a, 1.03, -.02), p(b, 1.03, -.02), p(b, 1.0, .01), p(a, 1.0, .01), TURF_LIGHT); m.tri([(a[0] + b[0]) / 2 * 1.05, -drop, (a[1] + b[1]) / 2 * 1.05], p(b, 1.035, 0), p(a, 1.035, 0), TURF, [.55, 1.1, 1.1]);
  }
  const clear = a => keep.every(k => Math.abs(Math.atan2(Math.sin(a - k), Math.cos(a - k))) > (radius > 6 ? .42 : 1)), crystal = (mm, x, y, z, w, l, yaw, tilt, rgb = GLASS) => mm.at(x, y, z, yaw, () => { mm.band(-.2, l * .72, w * .75, w, 6, rgb, .28, .75); mm.band(l * .72, l, w, .01, 6, rgb, 1.05, .8); }, 0, tilt);
  const down = Math.round(radius * 1.7); for (let i = 0; i < down; i++) { const a = i * 2.4, t = hash(i, index), r = radius * (.62 - t * .34); g.at(Math.sin(a) * r, -depth * (.3 + t * .3), Math.cos(a) * r, a, () => { const l = 1 + hash(index, i) * radius * .3, w = .16 + hash(i, 3) * .25; g.band(-l * .7, .4, w, w * .7, 5, GLASS, .7, .2); g.band(-l, -l * .7, .01, w, 5, GLASS, 1.2, .7); }, 0, -.15); }
  for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + index, r = radius * .86; if (!clear(a)) continue; if (i % 3 === 0) for (let k = 0; k < 4; k++) crystal(g, Math.sin(a + k * .07) * (r - k % 2 * .5), 0, Math.cos(a + k * .07) * (r - k % 2 * .5), .16 + (k === 0) * .14, (k ? .8 : 1.9) * (radius > 6 ? 1.2 : .75), a, .25 + k * .12); else { m.at(Math.sin(a) * r, 0, Math.cos(a) * r, a * 3, () => { m.box(0, -.1, 0, .8, .5, .6, ROCK.map(v => v * .8), .6); }); for (let k = 0; k < 8; k++) leaf(m, Math.sin(a) * r + (m.rnd() - .5) * 1.3, .25, Math.cos(a) * r + (m.rnd() - .5) * 1.3, .2, k % 3 ? [.55, .16, .28] : PAINT.leaf); } }
  for (let i = 0; i < radius * 14; i++) { const a = m.rnd() * TAU, r = radius * (.3 + m.rnd() * .6), h = .22 + m.rnd() * .3, rgb = i % 3 ? [.42, .13, .16] : PAINT.moss; m.at(Math.sin(a) * r, 0, Math.cos(a) * r, m.rnd() * 6, () => { for (const yaw of [0, Math.PI]) m.at(0, 0, 0, yaw, () => m.tri([-.09, 0, 0], [.09, 0, 0], [.05, h, .05], rgb, [.5, .5, 1.5])); }); }
  if (kind === 'spring' || kind === 'listening') { // a worn ring of stones around the spring, and two broken arches
    for (let i = 0; i < 18; i++) { const a = (i + .5) / 18 * TAU; m.at(Math.sin(a) * 2.7, 0, Math.cos(a) * 2.7, a, () => m.box(0, -.05, 0, .86, .13 + m.rnd() * .05, .8, i % 3 ? PAINT.rose : PAINT.roseTrim)); }
    if (kind === 'spring') for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .5, tall = i % 2 ? 3.4 : 2.1; if (clear(a)) m.at(Math.sin(a) * radius * .72, 0, Math.cos(a) * radius * .72, a, () => { m.box(0, -.1, 0, 1, .4, 1, PAINT.rose); m.band(.3, tall, .33, .29, 8, PAINT.roseTrim); m.disc(tall, 0, .29, 8, PAINT.rose); if (i % 2) { m.box(0, tall, 0, .9, .26, .9, PAINT.gold); m.at(0, tall + .26, 0, Math.PI, () => heart(m, 0, .45, .05, .38, PAINT.gold)); } }); }
  }
  if (kind === 'spire') { // six crystal horns lean in over the core like a crown
    for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * TAU; m.at(Math.sin(a) * 3.6, 0, Math.cos(a) * 3.6, a, () => m.box(0, -.05, 0, 1.3, .14, 1, i % 2 ? PAINT.roseTrim : PAINT.gold)); }
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + .2; if (!clear(a)) continue; m.at(Math.sin(a) * radius * .74, 0, Math.cos(a) * radius * .74, a, () => m.box(0, -.1, 0, 2, .7, 1.6, ROCK.map(v => v * .8), .7)); crystal(g, Math.sin(a) * radius * .74, 0, Math.cos(a) * radius * .74, .62, 8.5, a, -.3); crystal(g, Math.sin(a + .1) * radius * .8, 0, Math.cos(a + .1) * radius * .8, .34, 4.2, a, -.12); }
  }
  return done(m, g);
}
/** A reef bridge along z, its deck top at y = 0. glass: grown from tide crystal, in the light mesh; otherwise worn stone. */
export function reefBridge(L, width, glass) {
  const m = createMason({ seed: glass ? 347 : 349 }), g = createMason({ seed: 347 }), n = Math.round(L / 1.1), h = L / n;
  for (let i = 0; i < n; i++) {
    const z = -L / 2 + (i + .5) * h, sag = Math.sin((i + .5) / n * Math.PI);
    if (glass) { const c = i % 2 ? [.05, .42, .5] : [.08, .55, .6]; g.box((g.rnd() - .5) * .2, -.42, z, width - .2 - g.rnd() * .5, .42, h - .1, c); g.box(0, -.8 - (1 - sag) * .8, z, width * .45, .6 + (1 - sag) * .8, h, [.03, .25, .34]); for (const s of [-1, 1]) if (i % 2) g.at(s * (width / 2 - .12), 0, z, 0, () => { g.band(-.3, .5, .1, .15, 5, [.2, .85, .9], .4, .9); g.band(.5, .95, .15, .01, 5, [.2, .85, .9], 1.2, .9); }); }
    else { for (let k = 0; k < 3; k++) m.box((k - 1) * width / 3, -.4 - m.rnd() * .06, z, width / 3 - .06, .4, h - .06, m.rnd() < .25 ? PAINT.roseTrim : PAINT.cobble); m.box(0, -1 - (1 - sag) * 1.6, z, width * .7, .62 + (1 - sag) * 1.6, h, ROCK.map(v => v * .8)); for (const s of [-1, 1]) if (i % 3 !== 1) m.box(s * (width / 2 - .16), 0, z, .3, .35 + m.rnd() * .5, h - .1, PAINT.rose, .9); }
  }
  return done(m, g);
}
/** Loose ground cover for the town's open earth: grass tufts, small flowers and fallen petals over a patch 5 m across. */
export function groundCover() {
  const m = createMason({ seed: 353 });
  for (let i = 0; i < 26; i++) { const a = m.rnd() * TAU, r = Math.sqrt(m.rnd()) * 2.6, h = .16 + m.rnd() * .2, rgb = i % 3 ? PAINT.moss : TURF_LIGHT; for (const yaw of [0, Math.PI]) m.at(Math.sin(a) * r, 0, Math.cos(a) * r, a * 5 + yaw, () => m.tri([-.12, 0, 0], [.12, 0, 0], [.06, h, .06], rgb, [.5, .5, 1.3])); }
  for (let i = 0; i < 24; i++) { const a = m.rnd() * TAU, r = Math.sqrt(m.rnd()) * 3, s = .05 + m.rnd() * .05, x = Math.sin(a) * r, z = Math.cos(a) * r; m.quad([x - s, .03, z + s], [x + s, .035, z + s * .6], [x + s, .03, z - s], [x - s * .5, .035, z - s], [.9, .42, .5]); } return m.geometry();
}
