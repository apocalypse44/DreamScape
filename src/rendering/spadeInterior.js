// The inside of Spade's castle as one stone mesh and one glowing mesh: walls, arcades, galleries, stairs, thrones and
// books. Its light is worked out once, here, and stored in the vertex colours (bakeLight), so torches, chandeliers and
// windows cost nothing per frame. Sizes come from models/spadeCastle.js: what you see is what you bump into.
import { createMason, PAINT } from './masonry.js';
import { CASTLE_FLOORS, CASTLE_LEVELS, CASTLE_RAILS, CASTLE_STAIRS } from '../models/spadeCastle.js';

const linear = hex => { const c = new THREE.Color(hex).convertSRGBToLinear(); return [c.r, c.g, c.b]; };
const DARK = linear(0x4a4463), DEEP = linear(0x2d2842), STONE = linear(0x787394), TRIM = linear(0xa7a2c4), VELVET = linear(0x9c1c38), SKY = linear(0x232a63);
// Names used by spadeCastle.js and spadeStory.js for what they lay in the hall.
const SOLID = { stone: STONE, trim: TRIM, obsidian: DARK, velvet: VELVET, gold: PAINT.gold, wood: linear(0x7a5238), cloth: linear(0x9a7f63), roof: DEEP, house: linear(0x8d86a8), cloak: PAINT.cloth };
const LIT = { light: [1.6, .9, .35], wisp: [.62, .42, 1.3], root: [.2, .75, .32], tide: [.16, .55, .85], prism: [1, .55, .14] };
const FLAME = [2.4, .85, .16], WARM = [1, .5, .2], VIOLET = [.42, .22, 1];
const FLOOR = CASTLE_LEVELS[0].top, CEILING = 35.9, PIERS = [132, 144, 156, 168], BAYS = [138, 150, 162];

/** Multiplies a geometry's colours by the light that reaches each corner. lamps: { x, y, z, rgb, reach }. */
export function bakeLight(geometry, lamps, ambient) {
  const p = geometry.attributes.position.array, n = geometry.attributes.normal.array, c = geometry.attributes.color.array;
  for (let i = 0; i < p.length; i += 3) {
    const face = .8 + n[i + 1] * .2; // tops a little brighter than undersides
    let r = ambient[0] * face, g = ambient[1] * face, b = ambient[2] * face;
    for (const l of lamps) {
      const dx = l.x - p[i], dy = l.y - p[i + 1], dz = l.z - p[i + 2], d2 = dx * dx + dy * dy + dz * dz, R = l.reach * l.reach;
      if (d2 >= R) continue;
      const d = Math.sqrt(d2) || 1, facing = .3 + .7 * (dx * n[i] + dy * n[i + 1] + dz * n[i + 2]) / d; if (facing <= 0) continue;
      const fade = 1 - d2 / R, k = facing * fade * fade / (1 + d2 * .06);
      r += l.rgb[0] * k; g += l.rgb[1] * k; b += l.rgb[2] * k;
    }
    c[i] *= r; c[i + 1] *= g; c[i + 2] *= b;
  }
  return geometry;
}

/** A pointed arch in the x-y plane from (-half, 0) to (half, 0); fill: height of the masonry above it (0 for a bare rib). */
function pointedArch(m, half, rise, thick, deep, rgb, fill = 0, n = 6) {
  const y = k => rise * (Math.sqrt(Math.max(0, 1 - k * k)) * .7 + (1 - k) * .3), z = deep / 2, P = [];
  for (let i = -n; i <= n; i++) { const k = Math.sin(i / n * Math.PI / 2); P.push([k * half, y(Math.abs(k))]); }
  const out = P.map(([x, h]) => { const nx = x / half, ny = .55 + (1 - Math.abs(nx)) * .6, l = Math.hypot(nx, ny); return [x + nx / l * thick, h + ny / l * thick]; });
  for (let i = 0; i + 1 < P.length; i++) {
    const [a, b, c, d] = [P[i], P[i + 1], out[i + 1], out[i]], k = .84 + m.rnd() * .3, q = (v, s) => [v[0], v[1], s * z];
    m.quad(q(a, 1), q(b, 1), q(c, 1), q(d, 1), rgb, [k * .85, k * .85, k * 1.1, k * 1.1]); m.quad(q(b, -1), q(a, -1), q(d, -1), q(c, -1), rgb, [k * .85, k * .85, k * 1.1, k * 1.1]);
    m.quad(q(b, 1), q(a, 1), q(a, -1), q(b, -1), rgb, [k * .7, k * .7, k * .7, k * .7]);
    if (fill > c[1] && fill > d[1]) for (const s of [1, -1]) { const e = z * .7 * s, L = [d[0], d[1], e], R = [c[0], c[1], e], T = [c[0], fill, e], U = [d[0], fill, e]; if (s > 0) m.quad(L, R, T, U, STONE, [.8, .8, .9, .9]); else m.quad(R, L, U, T, STONE, [.8, .8, .9, .9]); }
  }
}

/** Collects everything inside the castle. lay() takes the same arguments as spade.js's block(); finish() returns the meshes' geometry. */
export function createInterior() {
  const m = createMason({ seed: 61 }), g = createMason({ seed: 61 }), f = createMason({ seed: 61 }), lamps = [];
  const lamp = (u, y, v, rgb, power, reach) => lamps.push({ x: -u, y, z: v, rgb: rgb.map(c => c * power), reach });
  // u runs into the castle (toward -x), v is z.
  const lay = (u, v, w, d, h, y, material = 'stone') => LIT[material] ? g.box(-u, y, v, w, h, d, LIT[material], 1, 1) : m.box(-u, y, v, w, h, d, SOLID[material], 1, 1);
  function flame(x, y, z, s = 1) { f.at(x, y, z, 0, () => { f.band(0, .16 * s, .06 * s, .13 * s, 6, FLAME, 1.2, 1.1); f.band(.16 * s, .62 * s, .13 * s, .01, 6, FLAME, 1.1, .55); }); }
  // Everything on a wall: x along it, y up from the hall floor, z out of it.
  const wall = (u, v, yaw, fn) => m.at(-u, FLOOR, v, yaw, () => g.at(-u, FLOOR, v, yaw, () => f.at(-u, FLOOR, v, yaw, fn)));

  function shell() {
    const H = CEILING - FLOOR, W = 1.5, sills = [8.6, 15.4], heights = [4.4, 3.6];
    for (const side of [-1, 1]) wall(150, side * 15, side < 0 ? 0 : Math.PI, () => {
      const holes = BAYS.map(u => u - 150);
      m.quad([-26, 0, .03], [26, 0, .03], [26, H, .03], [-26, H, .03], STONE, [.5, .5, .5, .5]);
      m.ashlar(52, H, 1.9, 1.1, { rgb: STONE, plain: true, relief: .12, joint: .04, skip: (x0, y0, x1, y1) => holes.some(x => x1 > x - .9 && x0 < x + .9 && sills.some((s, i) => y1 > s && y0 < s + heights[i] + .2)) });
      m.flush(() => { m.box(0, 0, .1, 52, .55, .2, DARK); for (const y of [6.35, 13.35, H - .5]) m.box(0, y, .1, 52, .32, .26, TRIM); });
      for (const x of holes) sills.forEach((s, i) => m.at(x, s, .06, 0, () => g.at(x, s, .06, 0, () => { // stained lancets
        const h = heights[i], blue = [.32, .3, 1.15], rose = [.95, .22, .6];
        m.quad([-2.3, -1.1, -.02], [2.3, -1.1, -.02], [2.3, h + 1.1, -.02], [-2.3, h + 1.1, -.02], STONE, [.8, .8, .8, .8]); // plain stone where the courses stop
        m.archFrame(W, h, .26, .16, .06, TRIM); m.box(0, -.2, .12, 2.2, .2, .36, TRIM);
        g.archFill(W, h, .02, blue, (a, b) => .5 + b * .8); g.at(0, h - W * .55, .03, 0, () => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, b = a + Math.PI / 4; g.tri([0, 0, 0], [Math.cos(a) * .5, Math.sin(a) * .5, 0], [Math.cos(b) * .5, Math.sin(b) * .5, 0], rose, [1.6, .8, .8]); } });
        m.box(0, 0, .07, .09, h - .1, .08, DEEP); for (let k = 1; k < 4; k++) m.box(0, h * k * .22, .07, W, .07, .07, DEEP);
        lamp(150 + (side < 0 ? -x : x), FLOOR + s + h * .5, side * 13.4, VIOLET, 1.5, 8);
      })));
      for (const u of PIERS) { // half-columns with a torch on each floor
        const x = side < 0 ? 150 - u : u - 150;
        m.flush(() => { m.box(x, 0, .17, 1, H, .34, TRIM); m.box(x, 0, .22, 1.3, .9, .44, DARK); for (const y of [6, 13]) m.box(x, y, .24, 1.3, .5, .48, TRIM); });
        for (const y of [3.3, 11.3, 18]) {
          m.box(x, y, .5, .08, .08, .4, PAINT.iron); m.at(x, y, .72, 0, () => { m.band(-.1, .2, .06, .2, 6, PAINT.iron); m.disc(.2, 0, .2, 6, PAINT.iron); });
          flame(x, y + .2, .72); lamp(u, FLOOR + y + .7, side * 13.7, WARM, 5.5, 12);
        }
      }
    });
    // The back wall frames the Hollow Gate (11 m wide, spadeStory.js); the front wall frames the doorway.
    wall(176, 0, Math.PI / 2, () => {
      m.quad([-15, 0, .03], [15, 0, .03], [15, H, .03], [-15, H, .03], STONE, [.4, .4, .4, .4]);
      m.quad([-5.8, 0, .06], [5.8, 0, .06], [5.8, 18.4, .06], [-5.8, 18.4, .06], DEEP, [.12, .12, .12, .12]); // the dark behind the gate
      m.ashlar(30, H, 1.9, 1.1, { rgb: STONE, plain: true, relief: .1, joint: .04, skip: (x0, y0, x1, y1) => x1 > -5.8 && x0 < 5.8 && y0 < 18.4 });
      m.flush(() => { for (const s of [-1, 1]) { m.box(s * 6.3, 0, .2, 1, 18.6, .4, TRIM); m.box(s * 7.3, 0, .15, .7, 18, .3, DARK); m.box(s * 6.3, 18.6, .2, .8, 1.1, .4, PAINT.gold, .05); } m.box(0, 18.3, .18, 12.4, .5, .36, TRIM); });
    });
    wall(124, 0, -Math.PI / 2, () => {
      const door = (x0, y0, x1, y1) => x1 > -6.1 && x0 < 6.1 && y0 < 11;
      for (const s of [-1, 1]) m.quad([s < 0 ? -15 : 6, 0, .03], [s < 0 ? -6 : 15, 0, .03], [s < 0 ? -6 : 15, H, .03], [s < 0 ? -15 : 6, H, .03], STONE, [.5, .5, .5, .5]);
      m.quad([-6, 10.9, .03], [6, 10.9, .03], [6, H, .03], [-6, H, .03], STONE, [.5, .5, .5, .5]);
      m.ashlar(30, H, 1.9, 1.1, { rgb: STONE, plain: true, relief: .1, joint: .04, skip: door });
      m.flush(() => { for (const s of [-1, 1]) m.box(s * 6.5, 0, .14, .9, 11, .28, TRIM); m.box(0, 10.9, .14, 14, .6, .28, TRIM); });
    });
    // A night ceiling: deep blue between the ribs, with gold stars for the observatory.
    m.quad([-176, CEILING, -15], [-124, CEILING, -15], [-124, CEILING, 15], [-176, CEILING, 15], SKY, [1.5, 1.5, 1.5, 1.5]);
    for (let i = 0; i < 150; i++) { const x = -125 - g.rnd() * 50, z = (g.rnd() - .5) * 29, s = .04 + g.rnd() * .09, y = CEILING - .04, k = .5 + g.rnd(); g.quad([x - s, y, z], [x, y, z - s], [x + s, y, z], [x, y, z + s], [1.3, 1, .55], [k, k, k, k]); }
    for (let u = 126; u < 176; u += 6) m.box(-u, CEILING - .28, 0, .3, .28, 30, TRIM);
  }

  function arcades() {
    for (const s of [-1, 1]) {
      const v = s * 5.8;
      for (const u of PIERS) m.at(-u, FLOOR, v, 0, () => { // clustered piers: four shafts round a core
        const top = CEILING - FLOOR; m.box(0, 0, 0, .86, top, .86, STONE, 1, .8);
        for (const [x, z] of [[-.42, 0], [.42, 0], [0, -.42], [0, .42]]) m.at(x, 0, z, 0, () => { for (let k = 0; k < 4; k++) m.band(.8 + k * (top - .8) / 4, .8 + (k + 1) * (top - .8) / 4, .24, .24, 7, TRIM, .9, 1); });
        m.box(0, 0, 0, 1.4, .5, 1.4, DARK); m.box(0, .5, 0, 1.3, .34, 1.3, TRIM, .82);
        for (const y of [3, 10, 16.4]) { m.box(0, y, 0, 1.05, .16, 1.05, PAINT.gold); m.box(0, y + .16, 0, 1.1, .4, 1.1, TRIM, 1.22); }
      });
      // Pointed arches from pier to pier under each gallery edge and the ceiling.
      for (const u of BAYS) for (const [y, rise, fill] of [[3.5, 2.6, 3.15], [10.5, 2.6, 3.15], [16.9, 2.5, 0]]) m.at(-u, FLOOR + y, v, 0, () => pointedArch(m, 5.4, rise, .34, .7, TRIM, fill));
    }
    for (const u of PIERS) m.at(-u, FLOOR + 14.6, 0, Math.PI / 2, () => pointedArch(m, 5.3, 4.6, .4, .6, TRIM)); // across the nave
  }

  function floors() {
    const tile = (u, v, y, w, d, rgb) => { const j = .035, k = .82 + m.rnd() * .34, a = [-u - w + j, y, v + d - j], b = [-u - j, y, v + d - j], c = [-u - j, y, v + j], e = [-u - w + j, y, v + j]; m.quad(a, b, c, e, rgb, [k, k * .94, k, k * 1.06]); };
    m.quad([-176, FLOOR + .01, 15], [-124, FLOOR + .01, 15], [-124, FLOOR + .01, -15], [-176, FLOOR + .01, -15], DEEP, [1, 1, 1, 1]);
    for (let u = 124; u < 176; u += 2) for (let v = -15; v < 15; v += 2) tile(u, v, FLOOR + .025, 2, 2, ((u / 2 + (v + 15) / 2) % 2) ? STONE : DARK);
    for (const level of [1, 2]) {
      const top = CASTLE_LEVELS[level].top, slabs = CASTLE_FLOORS.filter(p => p.top === top), bridge = slabs.find(p => p.width === 4 && p.u === 148);
      for (const p of slabs) {
        m.box(-p.u, p.bottom, p.v, p.width, .33, p.depth, DARK, 1, 1); // the paving lies on this
        const along = p.width > p.depth, L = Math.max(p.width, p.depth), S = Math.min(p.width, p.depth);
        for (let d = -L / 2 + 1; d < L / 2; d += 3) m.box(-(p.u + (along ? d : 0)), p.bottom - .22, p.v + (along ? 0 : d), along ? .28 : S - .1, .24, along ? S - .1 : .28, SOLID.wood, 1, .9);
      }
      const inside = (p, u, v) => Math.abs(u - p.u) < p.width / 2 && Math.abs(v - p.v) < p.depth / 2;
      for (let u = 125; u < 175; u += 2) for (let v = -15; v < 15; v += 2) if (slabs.some(p => p !== bridge && inside(p, u + 1, v + 1))) { if (m.rnd() < .5) tile(u, v, top, 2, 2, STONE); else { tile(u, v, top, 1, 2, STONE); tile(u + 1, v, top, 1, 2, STONE); } }
      if (bridge) for (let v = -7; v < 7; v += 2) for (const u of [146, 148]) tile(u, v, top, 2, 2, STONE);
    }
    for (const r of CASTLE_RAILS) {
      const along = r.width > r.depth, L = Math.max(r.width, r.depth), n = Math.round(L / .62);
      m.at(-r.u, r.bottom, r.v, along ? 0 : Math.PI / 2, () => {
        m.box(0, 0, 0, L, .14, .3, DARK, 1, 1); m.box(0, .96, 0, L, .14, .32, TRIM, 1, 1);
        for (let i = 0; i <= n; i++) { const x = -L / 2 + i * L / n; if (i % 7) m.box(x, .14, 0, .11, .82, .11, TRIM, 1, .85); else { m.box(x, 0, 0, .32, 1.2, .32, STONE); m.box(x, 1.2, 0, .3, .34, .3, PAINT.gold, .05); } }
      });
    }
    for (const s of CASTLE_STAIRS) {
      const n = 28, L = (s.end - s.start) / n, rise = (s.top - s.low) / n, foot = s.low - .2;
      for (let i = 0; i < n; i++) {
        const u = s.start + (i + .5) * L, y = s.low + (i + 1) * rise;
        m.box(-u, y - rise - .05, s.v, L + .02, rise + .05, s.depth, STONE); m.box(-u, y, s.v, L + .02, .03, 1.9, VELVET, 1, 1);
      }
      // Coursed sides under the steps.
      for (const side of [-1, 1]) m.at(-s.u, foot, s.v + side * (s.depth / 2 - .06), side > 0 ? 0 : Math.PI, () => {
        const w = s.width, h = s.top - foot, up = x => (side > 0 ? .5 - x / w : .5 + x / w) * (s.top - s.low) + .2, a = [-w / 2, 0, 0], b = [w / 2, 0, 0];
        if (side > 0) m.tri(a, b, [-w / 2, h, 0], DARK); else m.tri(a, b, [w / 2, h, 0], DARK);
        m.ashlar(w, h, 1.3, .62, { rgb: STONE, plain: true, relief: .08, joint: .03, skip: (x0, y0, x1, y1) => y1 > Math.min(up(x0), up(x1)) });
      });
    }
  }

  function dressing() {
    // Chandeliers in the open nave, clear of the erased path (models/castleEcho.js, u 156 and beyond).
    for (const u of [138, 152]) m.at(-u, 27.4, 0, 0, () => {
      m.box(0, .5, 0, .07, CEILING - 27.9, .07, PAINT.iron);
      for (const [r, y] of [[1.7, 0], [.95, .75]]) {
        const n = r > 1 ? 10 : 6; m.band(y, y + .14, r, r, 18, PAINT.gold); m.band(y + .14, y, r - .1, r - .1, 18, PAINT.iron);
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r; m.box(x, y + .14, z, .12, .34, .12, PAINT.page); f.at(-u, 27.4, 0, 0, () => flame(x, y + .48, z, .6)); }
      }
      for (let i = 0; i < 4; i++) m.at(0, .05, 0, i * Math.PI / 4, () => m.box(0, 0, 0, 3.4, .07, .07, PAINT.iron));
      lamp(u, 28.4, 0, WARM, 6, 16); lamp(u, 25.6, 0, WARM, 5, 15);
    });
    // Long banners under the arcades, crests added by spadeCastle.js.
    for (const u of BAYS) for (const s of [-1, 1]) for (const back of [0, 1]) m.at(-u, FLOOR + 2.75, s * 5.8, back ? Math.PI : 0, () => {
      m.quad([-.8, .5, .4], [.8, .5, .4], [.8, 3.1, .4], [-.8, 3.1, .4], VELVET, [.8, .8, 1.1, 1.1]); m.tri([-.8, .5, .4], [0, 0, .4], [.8, .5, .4], VELVET, [.8, .7, .8]);
      m.box(0, 3.05, .4, 1.9, .1, .1, PAINT.gold); for (const x of [-.77, .77]) m.box(x, .5, .41, .06, 2.6, .02, PAINT.gold, 1, 1);
    });
    // Carpet down the nave.
    m.box(-150, FLOOR + .02, 0, 46, .03, 3.2, VELVET, 1, 1); for (const s of [-1, 1]) m.box(-150, FLOOR + .02, s * 1.66, 46, .035, .14, PAINT.gold, 1, 1);
    for (const y of [FLOOR + 3, FLOOR + 11]) for (const v of [-4, 4]) lamp(173, y, v, VIOLET, 1.5, 11); // the Hollow Gate's glow
  }
  /** A square pedestal: plinth, tapering shaft, gold-edged top, inside w x w x h. */
  function pedestal(u, v, w, h, y) {
    m.box(-u, y, v, w, h * .16, w, DARK); m.box(-u, y + h * .16, v, w * .88, h * .08, w * .88, PAINT.gold, .94); m.box(-u, y + h * .24, v, w * .8, h * .56, w * .8, STONE, .9);
    m.box(-u, y + h * .8, v, w * .76, h * .14, w * .76, DARK, 1.28); m.box(-u, y + h * .94, v, w, h * .06, w, PAINT.gold);
  }
  shell(); arcades(); floors(); dressing();
  return { mason: m, lay, lamp, pedestal, finish: () => ({ solid: bakeLight(m.geometry(), lamps, [.31, .28, .46]), light: g.geometry(), flames: f.geometry() }) };
}

/** One leaf of the great doors: boards, iron straps and studs on both faces; hinge at z = 0, the leaf runs toward -side z. */
export function castleDoor(height, width, side) {
  const m = createMason({ seed: 67 }), n = 9, b = width / n;
  for (const face of [0, 1]) m.at(0, 0, -side * width / 2, face ? -Math.PI / 2 : Math.PI / 2, () => {
    for (let i = 0; i < n; i++) { const x = -width / 2 + (i + .5) * b, k = .75 + m.rnd() * .45; m.quad([x - b / 2 + .02, 0, .16], [x + b / 2 - .02, 0, .16], [x + b / 2 - .02, height, .16], [x - b / 2 + .02, height, .16], linear(0x6a4a58), [k * .7, k * .7, k * 1.1, k * 1.1]); }
    m.quad([-width / 2, 0, .12], [width / 2, 0, .12], [width / 2, height, .12], [-width / 2, height, .12], DEEP, [.4, .4, .4, .4]);
    m.flush(() => {
      for (const y of [.1, 1.6, height / 2, height - 1.6, height - .4]) { m.box(0, y, .18, width - .06, .3, .1, linear(0x6b6f86)); for (let i = 0; i < 6; i++) m.box(-width / 2 + (i + .5) * width / 6, y + .08, .25, .14, .14, .08, PAINT.gold, .4); }
      for (const x of [-width / 2 + .14, width / 2 - .14]) m.box(x, 0, .18, .26, height, .1, linear(0x6b6f86));
      m.at(side * (face ? 1 : -1) * -(width / 2 - .7), height * .42, .3, 0, () => m.band(-.3, .3, .1, .1, 6, PAINT.gold)); // handle
    });
  });
  m.box(0, 0, -side * width / 2, .24, height, width, DEEP);
  return m.geometry();
}
