// Hand-laid stone, tile, timber and ivy built from code. Every block is real geometry with its paint (tone, worn edges,
// mortar, moss, shade under ledges) baked into vertex colours, and a whole building ends up as ONE mesh with ONE
// texture-free material: no downloads, no texture memory, one draw call.
const srgb = hex => { const c = new THREE.Color(hex).convertSRGBToLinear(); return [c.r, c.g, c.b]; };
export const PAINT = {
  stone: srgb(0x9a8d78), stoneDark: srgb(0x6f6759), trim: srgb(0xb9ab90), mortar: srgb(0x4d463b), slate: srgb(0x3f4a86), wood: srgb(0x6a4527),
  woodDark: srgb(0x40291a), iron: srgb(0x2c2b30), gold: srgb(0xe0b04a), moss: srgb(0x5d7a34), leaf: srgb(0x4c8a34), page: srgb(0xf2e6c6), cover: srgb(0x7b2838), dark: srgb(0x15131c),
  // Spade: cold stone, plaster, snow
  frost: srgb(0x7d84a6), frostDark: srgb(0x565c7c), frostTrim: srgb(0xa3a9c6), plaster: srgb(0xb9b6c4), snow: srgb(0xe6eefc), night: srgb(0x3f4a86), rock: srgb(0x4f5676), cloth: srgb(0x4b2f86), shutter: srgb(0x41508a), pine: srgb(0x2c5a4c),
  // Heart: rose stone under red tiles. Diamond: sandstone, slate and scrap boards. Clover: mossy stone and cliff rock
  rose: srgb(0xb98579), roseTrim: srgb(0xdcb8a2), roseDark: srgb(0x7d4f4e), redTile: srgb(0xa3262f), cobble: srgb(0x9a6b62), roseWood: srgb(0x6b4a34),
  sand: srgb(0xb8935c), sandTrim: srgb(0xdfc48e), ash: srgb(0x5d6980), ashTrim: srgb(0x8b97ab), timber: srgb(0x75532f), brick: srgb(0x7a4a38),
  marble: srgb(0xd2bf9b), marbleTrim: srgb(0xf0e2c0), marbleDark: srgb(0x9c8460), teal: srgb(0x1d6b78), copper: srgb(0xa8552b), stucco: srgb(0xd9c49a),
  sage: srgb(0x7c8c6c), sageTrim: srgb(0xa9b592), emerald: srgb(0x2f7d46), cliff: srgb(0x857a66), deck: srgb(0x6d5340),
};
let shared = null;
export const masonryMaterial = () => shared ||= new THREE.MeshLambertMaterial({ vertexColors: true });

// A small repeatable random: buildings look the same on every load and seed.
export function dice(seed = 7) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

/** tint(x, y, z, rgb): optional last pass over every painted corner, e.g. moss near the ground. */
export function createMason({ seed = 7, tint = null } = {}) {
  const index = [], position = [], normal = [], color = [], rnd = dice(seed), stack = [new THREE.Matrix4()];
  const p = [0, 1, 2, 3].map(() => new THREE.Vector3()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), out = [0, 0, 0];
  const M = () => stack[stack.length - 1];
  function corner(v, n, rgb, k) {
    out[0] = rgb[0] * k; out[1] = rgb[1] * k; out[2] = rgb[2] * k; tint?.(v.x, v.y, v.z, out);
    position.push(v.x, v.y, v.z); normal.push(n.x, n.y, n.z); color.push(out[0], out[1], out[2]);
  }
  // Corners counter-clockwise seen from outside; k: brightness of each corner.
  function face(points, rgb, k) {
    points.forEach((q, i) => p[i].set(q[0], q[1], q[2]).applyMatrix4(M()));
    e1.subVectors(p[1], p[0]); e2.subVectors(p[2], p[0]); e1.cross(e2).normalize();
    const n = position.length / 3; // corners are shared within a face: a third less vertex work
    index.push(n, n + 1, n + 2); if (points.length === 4) index.push(n, n + 2, n + 3);
    points.forEach((_, i) => corner(p[i], e1, rgb, k[i]));
  }
  const quad = (a, b, c, d, rgb, k = [1, 1, 1, 1]) => face([a, b, c, d], rgb, k);
  const tri = (a, b, c, rgb, k = [1, 1, 1]) => face([a, b, c], rgb, k);
  /** Run fn with everything it lays placed by a transform. */
  function at(x, y, z, yaw, fn, roll = 0, pitch = 0) {
    stack.push(M().clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), new THREE.Vector3(1, 1, 1))));
    fn(); stack.pop();
  }
  /** On a round wall: u to the right, v up, n out of the wall. yaw 0 faces +z. */
  const onWall = (angle, radius, y, fn) => at(Math.sin(angle) * radius, y, Math.cos(angle) * radius, angle, fn);
  /** Boxes laid inside fn sit against a wall: their hidden backs (-z) are left out. */
  let against = false;
  const flush = fn => { const was = against; against = true; fn(); against = was; };
  /** A box standing on y; top: how much its top is scaled (a taper). Lit above, shaded below. */
  function box(x, y, z, w, h, d, rgb, top = 1, tone = .92 + rnd() * .16) {
    const a = w / 2, b = d / 2, s = a * top, t = b * top, Y = y + h, lo = tone * .74, hi = tone * 1.06;
    const B = [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b]], T = [[x - s, Y, z + t], [x + s, Y, z + t], [x + s, Y, z - t], [x - s, Y, z - t]];
    for (let i = 0; i < 4; i++) { if (against && i === 2) continue; const j = (i + 1) % 4; quad(B[i], B[j], T[j], T[i], rgb, [lo, lo, hi, hi]); }
    quad(T[0], T[1], T[2], T[3], rgb, [tone * 1.12, tone * 1.12, tone * 1.12, tone * 1.12]);
    quad(B[3], B[2], B[1], B[0], rgb, [lo * .7, lo * .7, lo * .7, lo * .7]);
  }
  /** One raised stone filling a patch [bl, br, tr, tl] of wall; `lift(point, d)` moves a point d out of the wall. */
  function stone(patch, lift, rgb, joint, relief) {
    const [bl, br, tr, tl] = patch, tone = .84 + rnd() * .30, mid = [0, 1, 2].map(i => (bl[i] + br[i] + tr[i] + tl[i]) / 4);
    const inset = patch.map(q => { const v = [mid[0] - q[0], mid[1] - q[1], mid[2] - q[2]], l = Math.hypot(...v); return lift([q[0] + v[0] / l * joint * 1.5, q[1] + v[1] / l * joint * 1.5, q[2] + v[2] / l * joint * 1.5], relief * (.8 + rnd() * .5)); });
    quad(...inset, rgb, [tone * .88, tone * .9, tone * 1.1, tone * 1.12]);
    const rim = tone * .5; // the sloped edges fall into dark mortar; the top edge catches light
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, k = i === 2 ? 1.25 : i === 0 ? .55 : .85; quad(patch[i], patch[j], inset[j], inset[i], rgb, [rim, rim, tone * k, tone * k]); }
  }
  /** A round (or n-sided) wall of staggered stones between two heights. radius(y); skip(angle, y0, y1) leaves an opening. */
  function roundWall({ y0, y1, courses, around, radius, rgb = PAINT.stone, joint = .035, relief = .07, plain = false, skip = () => false }) {
    const h = (y1 - y0) / courses;
    for (let c = 0; c < courses; c++) for (let i = 0; i < around; i++) {
      const a0 = (i + (c % 2) / 2) / around * Math.PI * 2, a1 = a0 + Math.PI * 2 / around, lo = y0 + c * h, hi = lo + h;
      if (skip((a0 + a1) / 2, lo, hi)) continue;
      const q = (a, y) => [Math.sin(a) * radius(y), y, Math.cos(a) * radius(y)];
      if (plain) { // flat stones over a mortar backing the caller lays
        const e = joint / radius(lo), k = .84 + rnd() * .3, s = 1 + relief / radius(lo), w = (a, y) => { const v = q(a, y); return [v[0] * s, y, v[2] * s]; };
        quad(w(a0 + e, lo + joint), w(a1 - e, lo + joint), w(a1 - e, hi - joint), w(a0 + e, hi - joint), rgb, [k * .72, k * .76, k * 1.12, k * 1.14]);
      } else stone([q(a0, lo), q(a1, lo), q(a1, hi), q(a0, hi)], (v, d) => { const l = Math.hypot(v[0], v[2]), k = (l + d) / l; return [v[0] * k, v[1], v[2] * k]; }, rgb, joint, relief);
    }
  }
  /** A flat ring facing up (or down). */
  function disc(y, r0, r1, sides, rgb, up = true, k = 1) {
    for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2, q = (t, r) => [Math.sin(t) * r, y, Math.cos(t) * r];
      if (up) quad(q(a, r1), q(b, r1), q(b, r0), q(a, r0), rgb, [k, k, k * .8, k * .8]); else quad(q(a, r0), q(b, r0), q(b, r1), q(a, r1), rgb, [k * .6, k * .6, k, k]);
    }
  }
  /** Smooth band around, for trims. */
  function band(y0, y1, r0, r1, sides, rgb, k0 = .8, k1 = 1.1) {
    for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2;
      quad([Math.sin(a) * r0, y0, Math.cos(a) * r0], [Math.sin(b) * r0, y0, Math.cos(b) * r0], [Math.sin(b) * r1, y1, Math.cos(b) * r1], [Math.sin(a) * r1, y1, Math.cos(a) * r1], rgb, [k0, k0, k1, k1]);
    }
  }
  /** Overlapping rounded tiles up a spire. radius(t), t from 0 at the eave to 1 at the tip. */
  function tiles({ y0, y1, rows, around, radius, rgb = PAINT.slate }) {
    const h = (y1 - y0) / rows;
    for (let r = 0; r < rows; r += 2) band(y0 + r * h, y0 + Math.min(rows, r + 2) * h, radius(r / rows) - .03, radius(Math.min(1, (r + 2) / rows)) - .03, 12, PAINT.dark, 1, 1); // no sky between the tiles
    for (let r = 0; r < rows; r++) {
      const n = Math.max(6, Math.round(around * Math.pow(1 - r / rows, .6))), lip = .07;
      for (let i = 0; i < n; i++) {
        const a0 = (i + (r % 2) / 2) / n * Math.PI * 2, da = Math.PI * 2 / n, tone = .78 + rnd() * .42, R = radius(r / rows), S = radius((r + 1) / rows), y = y0 + r * h;
        const q = (f, up, rr) => [Math.sin(a0 + da * f) * rr, y + h * up, Math.cos(a0 + da * f) * rr], mid = R + (S - R) * .3;
        const pts = [q(.5, -.32, R + lip * 1.5), q(1, .12, mid + lip), q(1, 1, S), q(0, 1, S), q(0, .12, mid + lip)], k = [1.25, 1.05, .55, .55, 1.05].map(v => v * tone);
        for (const [a, b, c] of [[0, 1, 4], [4, 1, 2], [4, 2, 3]]) tri(pts[a], pts[b], pts[c], rgb, [k[a], k[b], k[c]]);
      }
    }
  }
  /** Outline of a round-headed opening, w wide and h tall in all, from bottom right anticlockwise to bottom left. */
  function archOutline(w, h, steps = 6) {
    const r = w / 2, pts = [[r, 0]];
    for (let i = 0; i <= steps; i++) { const a = i / steps * Math.PI; pts.push([Math.cos(a) * r, h - r + Math.sin(a) * r]); }
    return pts.concat([[-r, 0]]);
  }
  /** Dressed stones around a round-headed opening, standing `proud` out of the wall and reaching `deep` into it. */
  function archFrame(w, h, thick, proud, deep, rgb = PAINT.trim) {
    const inner = archOutline(w, h), outer = archOutline(w + thick * 2, h + thick);
    for (let i = 0; i + 1 < inner.length; i++) {
      const tone = .86 + rnd() * .26, [a, b, c, d] = [inner[i], outer[i], outer[i + 1], inner[i + 1]], f = z => q => [q[0], q[1], z], F = f(proud), B = f(-deep);
      quad(F(a), F(b), F(c), F(d), rgb, [tone, tone * .85, tone * .95, tone * 1.1]);
      quad(F(b), B(b), B(c), F(c), rgb, [tone * .8, tone * .5, tone * .5, tone * .8]);
      quad(B(a), F(a), F(d), B(d), rgb, [tone * .3, tone * .75, tone * .75, tone * .3]);
    }
  }
  /** Fill of a round-headed opening at depth z; shade(u, v) gives each corner's brightness. */
  function archFill(w, h, z, rgb, shade = () => 1) {
    const o = archOutline(w, h), c = [0, h * .45, z], k = shade(0, .45);
    o.forEach((q, i) => { const n = o[(i + 1) % o.length]; tri(c, [q[0], q[1], z], [n[0], n[1], z], rgb, [k, shade(q[0] / w, q[1] / h), shade(n[0] / w, n[1] / h)]); });
  }
  /** A strand of ivy leaves; surface(s) gives [angle, y, radius] for s in 0..1. */
  function ivy(surface, leaves, spread = .3, size = .2) {
    for (let i = 0; i < leaves; i++) {
      const [a, y, r] = surface(i / leaves), s = size * (.7 + rnd() * .7), tone = .6 + rnd() * .75;
      onWall(a + (rnd() - .5) * spread / r, r + .1 + rnd() * .1, y + (rnd() - .5) * spread, () => at(0, 0, 0, (rnd() - .5) * 1.1, () => {
        quad([0, -s, .05], [s * .62, 0, 0], [0, s * .5, .02], [-s * .62, 0, 0], PAINT.leaf, [tone * 1.2, tone, tone * .6, tone]);
      }, (rnd() - .5) * 1.4, -.35));
    }
  }
  /** Coursed stone filling a flat wall w wide and h tall, standing on y = 0 and facing +z. skip(x0, y0, x1, y1) leaves holes. */
  function ashlar(w, h, bw, bh, { rgb = PAINT.stone, joint = .04, relief = .07, plain = false, skip = () => false } = {}) {
    const rows = Math.max(1, Math.round(h / bh)), H = h / rows, n = Math.max(1, Math.round(w / bw)), W = w / n;
    for (let r = 0; r < rows; r++) for (let i = r % 2 ? -.5 : 0; i < n; i++) {
      const x0 = Math.max(0, i) * W - w / 2, x1 = Math.min(n, i + 1) * W - w / 2, y0 = r * H, y1 = y0 + H;
      if (skip(x0, y0, x1, y1)) continue;
      if (plain) { // for walls seen from afar: a lit top edge and a dark lower one, a third of the triangles
        const k = .84 + rnd() * .3, j = joint, z = relief * .6;
        quad([x0 + j, y0 + j, z], [x1 - j, y0 + j, z], [x1 - j, y1 - j, z], [x0 + j, y1 - j, z], rgb, [k * .72, k * .76, k * 1.12, k * 1.14]);
      } else stone([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], (v, d) => [v[0], v[1], v[2] + d], rgb, joint, relief);
    }
  }
  /** Run fn(width, side) on each side of a w x d plan, set so the wall faces +z: 0 front, 1 right, 2 back, 3 left. */
  function sides(w, d, fn, which = [0, 1, 2, 3]) {
    for (const i of which) at([0, w / 2, 0, -w / 2][i], 0, [d / 2, 0, -d / 2, 0][i], [0, Math.PI / 2, Math.PI, -Math.PI / 2][i], () => fn(i % 2 ? d : w, i));
  }
  /**
   * A roof slope: P(s, t) gives its surface, s along the eave and t up to the ridge. Tiles are laid up to where
   * the snow begins (snow: 0..1 of the slope, 1 for none); the snow lies on top with a soft uneven edge.
   */
  function slope(P, rows, cols, { rgb = PAINT.slate, snow = 1, depth = .2, edge = .12 } = {}) {
    const o = P(.5, .5), a = P(.51, .5), b = P(.5, .51), u = [a[0] - o[0], a[1] - o[1], a[2] - o[2]], v = [b[0] - o[0], b[1] - o[1], b[2] - o[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); n = n.map(q => q / l);
    const L = (s, t, d) => { const q = P(Math.max(0, Math.min(1, s)), Math.min(1, t)); return [q[0] + n[0] * d, q[1] + n[1] * d, q[2] + n[2] * d]; };
    const tiled = Math.min(rows, Math.ceil((snow + edge) * rows));
    for (let r = 0; r < rows; r++) quad(L(0, r / rows, 0), L(1, r / rows, 0), L(1, (r + 1) / rows, 0), L(0, (r + 1) / rows, 0), PAINT.dark); // follows a curved roof
    for (let r = 0; r < tiled; r++) for (let i = r % 2 ? -.5 : 0; i < cols; i++) {
      const s0 = Math.max(0, i) / cols, s1 = Math.min(cols, i + 1) / cols, m = (s0 + s1) / 2, t0 = r / rows, h = 1 / rows, tone = .75 + rnd() * .45;
      const pts = [L(m, Math.max(0, t0 - h * .3), .13), L(s1, t0 + h * .15, .1), L(s1, t0 + h, .02), L(s0, t0 + h, .02), L(s0, t0 + h * .15, .1)], k = [1.25, 1.05, .55, .55, 1.05].map(q => q * tone);
      for (const [x, y, z] of [[0, 1, 4], [4, 1, 2], [4, 2, 3]]) tri(pts[x], pts[y], pts[z], rgb, [k[x], k[y], k[z]]);
    }
    if (snow >= 1) return;
    const N = Math.max(4, Math.round(cols * .8)), low = Array.from({ length: N + 1 }, () => snow + (rnd() - .5) * edge * 2);
    for (let i = 0; i < N; i++) {
      const s0 = i / N, s1 = (i + 1) / N;
      quad(L(s0, low[i], .1), L(s1, low[i + 1], .1), L(s1, low[i + 1] + .04, depth), L(s0, low[i] + .04, depth), PAINT.snow, [.62, .62, .95, .95]);
      quad(L(s0, low[i] + .04, depth), L(s1, low[i + 1] + .04, depth), L(s1, 1, depth), L(s0, 1, depth), PAINT.snow, [.95, .95, 1.05, 1.05]);
    }
  }
  function geometry() {
    const g = new THREE.BufferGeometry();
    g.setIndex(index); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
  return { rnd, quad, tri, at, onWall, box, stone, roundWall, disc, band, tiles, archFrame, archFill, ashlar, sides, flush, slope, ivy, geometry, get triangles() { return index.length / 3; } };
}
