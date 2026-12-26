// Repaints plain primitives as laid stone, boards, tiles or rock strata (masonry.js) and bakes everything that stands
// still into a few meshes. The original meshes stay where they are but hidden: the camera's raycasts and any code that
// holds them keep working, and they cost no draw.
import { createMason, masonryMaterial, PAINT } from './masonry.js';

const mul = (rgb, k) => rgb.map(v => v * k);
const CELL = 48; // metres: still things merge with their neighbours only, so what is behind the camera can be skipped

/** Slabs with dark joints on the top of a w x h x d box. */
function pave(m, w, h, d, { rgb }) {
  const nx = Math.max(1, Math.round(w / 1.5)), nz = Math.max(1, Math.round(d / 1.1)), sx = w / nx, sz = d / nz, y = h / 2;
  m.quad([-w / 2, y + .005, d / 2], [w / 2, y + .005, d / 2], [w / 2, y + .005, -d / 2], [-w / 2, y + .005, -d / 2], mul(rgb, .5));
  for (let j = 0; j < nz; j++) for (let i = j % 2 ? -.5 : 0; i < nx; i++) {
    const x0 = -w / 2 + Math.max(0, i) * sx + .03, x1 = -w / 2 + Math.min(nx, i + 1) * sx - .03, z0 = -d / 2 + j * sz + .03, z1 = z0 + sz - .06, k = .8 + m.rnd() * .36;
    m.quad([x0, y + .02, z1], [x1, y + .02, z1], [x1, y + .02, z0], [x0, y + .02, z0], rgb, [k, k * .94, k, k * 1.05]);
  }
}

/** One box, centred like THREE.BoxGeometry. p: { rgb, trim, style: 'stone' | 'boards', block, paved, cap }. */
function layBox(m, w, h, d, p) {
  const { rgb, trim = rgb, style = 'stone', block = 1.5 } = p, wide = Math.max(w, d), thin = Math.min(w, d);
  if (h >= 1.05 && wide >= 1.5) { // a wall, a plinth, a hut
    m.at(0, -h / 2, 0, 0, () => {
      m.sides(w, d, fw => {
        const a = fw / 2;
        m.quad([-a, 0, 0], [a, 0, 0], [a, h, 0], [-a, h, 0], mul(rgb, .42));
        if (style === 'stone') m.ashlar(fw, h, block, block * .56, { rgb, plain: true, joint: .03, relief: .04 });
        else for (let i = 0, n = Math.max(1, Math.round(fw / .42)), b = fw / n; i < n; i++) {
          const x = -a + i * b, k = .72 + m.rnd() * .5, y = m.rnd() * .08;
          m.quad([x + .02, y, .03], [x + b - .02, y, .03], [x + b - .02, h, .03], [x + .02, h, .03], rgb, [k * .7, k * .74, k * 1.1, k * 1.06]);
        }
      });
      m.quad([-w / 2, h, d / 2], [w / 2, h, d / 2], [w / 2, h, -d / 2], [-w / 2, h, -d / 2], trim);
      m.quad([-w / 2, 0, -d / 2], [w / 2, 0, -d / 2], [w / 2, 0, d / 2], [-w / 2, 0, d / 2], rgb, [.4, .4, .4, .4]);
      if (p.cap) m.box(0, h - .02, 0, w + .3, .22, d + .3, trim);
    });
    if (p.paved) pave(m, w, h, d, p);
  } else if (p.paved && h < .7 && thin >= 1.5) { // a floor
    m.box(0, -h / 2, 0, w, h, d, mul(rgb, .5), 1, 1); pave(m, w, h, d, p);
  } else { // a beam, kerb, post or step: cut along its length, so it reads as blocks
    const L = Math.max(w, h, d), n = style === 'boards' || L < 2.4 ? 1 : Math.round(L / block);
    for (let i = 0; i < n; i++) {
      const o = (i + .5) / n - .5;
      if (L === h) m.box(0, -h / 2 + i * h / n, 0, w, h / n, d, rgb); else if (L === w) m.box(o * w, -h / 2, 0, w / n - (n > 1 ? .03 : 0), h, d, rgb); else m.box(0, -h / 2, o * d, w, h, d / n - (n > 1 ? .03 : 0), rgb);
    }
  }
}

function layCylinder(m, r1, r0, h, sides, p) {
  const { rgb, trim = rgb, block = 1.5 } = p, radius = y => r0 + (r1 - r0) * (y + h / 2) / h, r = Math.max(r0, r1);
  if (r > .7 && h > 1.5 && sides > 6) {
    m.band(-h / 2, h / 2, r0 * .93, r1 * .93, 14, mul(rgb, .5), 1, 1);
    m.roundWall({ y0: -h / 2, y1: h / 2, courses: Math.max(2, Math.round(h / (block * .62))), around: Math.max(10, Math.round(Math.PI * 2 * r / block)), radius, rgb, plain: true, relief: .05, joint: .02 });
  } else {
    const n = p.style === 'boards' ? 1 : Math.max(1, Math.round(h / 1.1));
    for (let i = 0; i < n; i++) { const y0 = -h / 2 + i * h / n, y1 = y0 + h / n, k = .85 + m.rnd() * .3; m.band(y0, y1, radius(y0) * (n > 1 ? 1.05 : 1), radius(y1), Math.min(10, sides), rgb, k * .78, k * 1.1); }
  }
  m.disc(h / 2, 0, r1, Math.min(12, sides), trim); m.disc(-h / 2, 0, r0, Math.min(12, sides), rgb, false);
}

function layCone(m, r, h, sides, p) {
  const rows = Math.max(3, Math.round(Math.hypot(r, h) / .55));
  if (sides > 6) m.tiles({ y0: -h / 2, y1: h / 2, rows, around: Math.max(8, Math.round(Math.PI * 2 * r / .75)), radius: t => Math.max(.02, r * (1 - t)), rgb: p.rgb });
  else for (let i = 0; i < sides; i++) m.at(0, -h / 2, 0, (i + .5) * Math.PI * 2 / sides, () => {
    const half = r * Math.sin(Math.PI / sides), out = r * Math.cos(Math.PI / sides);
    m.slope((s, t) => [(s - .5) * 2 * half * (1 - t), t * h, out * (1 - t)], rows, Math.max(3, Math.round(half * 2 / .7)), { rgb: p.rgb });
  });
  m.disc(-h / 2, 0, r * .98, sides, p.rgb, false, .5);
}

/** A ring or arch of cut stones in place of a torus. */
function layTorus(m, R, tube, arc, p) {
  const n = Math.max(5, Math.round(arc * R / (p.block || 1.1))), da = arc / n, w = 2 * (R - tube) * Math.tan(da / 2), W = 2 * (R + tube) * Math.tan(da / 2);
  for (let i = 0; i < n; i++) m.at(0, 0, 0, 0, () => {
    const k = .84 + m.rnd() * .3, a = w / 2 * .97, b = W / 2 * .97, y0 = R - tube, y1 = R + tube, z = tube * 1.05, f = (x, y, s) => [x, y, s * z], q = m.quad, rgb = i % 2 ? p.rgb : p.trim || p.rgb;
    q(f(-a, y0, 1), f(a, y0, 1), f(b, y1, 1), f(-b, y1, 1), rgb, [k * .8, k * .8, k * 1.1, k * 1.1]); q(f(a, y0, -1), f(-a, y0, -1), f(-b, y1, -1), f(b, y1, -1), rgb, [k * .8, k * .8, k * 1.1, k * 1.1]);
    q(f(-b, y1, 1), f(b, y1, 1), f(b, y1, -1), f(-b, y1, -1), rgb, [k * 1.15, k * 1.15, k * 1.1, k * 1.1]); q(f(-a, y0, -1), f(a, y0, -1), f(a, y0, 1), f(-a, y0, 1), rgb, [k * .5, k * .5, k * .5, k * .5]);
    q(f(a, y0, 1), f(a, y0, -1), f(b, y1, -1), f(b, y1, 1), rgb, [k * .6, k * .6, k * .7, k * .7]); q(f(-a, y0, -1), f(-a, y0, 1), f(-b, y1, 1), f(-b, y1, -1), rgb, [k * .6, k * .6, k * .7, k * .7]);
  }, (i + .5) * da - Math.PI / 2);
}

/** Any other shape (cliffs, ribs): its own faces, painted in uneven bands of rock. y is the height above the root. */
function layRock(m, geometry, matrix, p) {
  let top = 0; if (p.moss) { geometry.computeBoundingBox(); top = geometry.boundingBox.max.y + matrix.elements[13]; }
  const at = geometry.attributes.position, idx = geometry.index, n = idx ? idx.count : at.count, v = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < n; i += 3) {
    for (let k = 0; k < 3; k++) { const j = idx ? idx.getX(i + k) : i + k; v[k].set(at.getX(j), at.getY(j), at.getZ(j)).applyMatrix4(matrix); }
    const c = v.map(q => { const wave = q.y * 1.15 + Math.sin(q.x * .31) * .7 + Math.sin(q.z * .27 + 1) * .7, band = Math.sin(wave * 2.1) * .5 + Math.sin(wave * 5.3) * .5; return .82 + band * .16; }), k = .88 + m.rnd() * .24;
    // moss: green runs down from the turf in uneven tongues, and the foot is dark with water
    const y = (v[0].y + v[1].y + v[2].y) / 3, green = p.moss ? Math.max(0, Math.min(.85, 1.15 - (top - y) / (2.2 + Math.sin(v[0].x * .9 + v[0].z * .7) * 1.5) + (m.rnd() - .5) * .5)) : 0;
    const rgb = green ? p.rgb.map((a, j) => a + (PAINT.moss[j] * .8 - a) * green) : p.rgb, wet = p.moss ? w => Math.max(.55, Math.min(1, .75 + (w.y + 2) * .08)) : () => 1;
    m.tri(...v.map(q => [q.x, q.y, q.z]), rgb, c.map((q, j) => q * k * wet(v[j])));
  }
}

const LAY = {
  BoxGeometry: (m, g, s, p) => layBox(m, g.width * s.x, g.height * s.y, g.depth * s.z, p),
  CylinderGeometry: (m, g, s, p) => layCylinder(m, g.radiusTop * s.x, g.radiusBottom * s.x, g.height * s.y, g.radialSegments, p),
  ConeGeometry: (m, g, s, p) => layCone(m, g.radius * s.x, g.height * s.y, g.radialSegments, p),
  TorusGeometry: (m, g, s, p) => layTorus(m, g.radius * s.x, g.tube * s.x, g.arc, p),
};

/** Still meshes under root, with their placement in root's own space. moving: objects whose whole subtree is left alone. */
function still(root, moving, visit) {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  (function walk(o) {
    if (moving.has(o) || (!o.visible && o !== root)) return;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material)) visit(o, new THREE.Matrix4().multiplyMatrices(toRoot, o.matrixWorld));
    for (const child of [...o.children]) walk(child);
  })(root);
}
function hide(o) { if (o.children.length) { o.material = o.material.clone(); o.material.visible = false; } else { o.visible = false; o.matrixAutoUpdate = false; o.userData.baked = true; } }
const bake = (root, geometry, material, shadow) => {
  const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.raycast = () => {}; // the hidden originals answer the camera
  root.add(mesh); return mesh;
};

/** paints: Map of material -> paint. Every still mesh under root made of one is laid again in stone, wood or tile. */
export function repaint(root, paints, { moving = new Set(), seed = 41, shadow = true } = {}) {
  const m = createMason({ seed }), at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), euler = new THREE.Euler();
  still(root, moving, (o, matrix) => {
    const p = paints.get(o.material); if (!p) return;
    const lay = p.style !== 'rock' && LAY[o.geometry.type];
    if (lay && !o.geometry.parameters.openEnded && !o.geometry.userData.bent) {
      matrix.decompose(at, turn, size); euler.setFromQuaternion(turn, 'YXZ');
      m.at(at.x, at.y, at.z, euler.y, () => lay(m, o.geometry.parameters, size, p), euler.z, euler.x);
    } else layRock(m, o.geometry, matrix, p);
    hide(o);
  });
  return m.triangles ? bake(root, m.geometry(), masonryMaterial(), shadow) : null;
}

// Loaded models each own a copy of the same material (models.js), so they are matched by what they look like.
const looks = m => [m.type, m.map?.uuid, m.normalMap?.uuid, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.side, m.alphaTest, m.flatShading, m.polygonOffset && m.polygonOffsetFactor, m.fog, m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile ? '' : m.uuid].join('|');

/** Joins still meshes that share a material and stand near each other: one draw instead of many, same picture. */
export function mergeStill(root, { moving = new Set() } = {}) {
  // Parts the game shows and hides on their own (userData.ownMerge) are merged inside themselves.
  root.traverse(o => { if (o !== root && o.userData.ownMerge && !moving.has(o)) { mergeStill(o, { moving }); moving.add(o); } });
  const groups = new Map();
  still(root, moving, (o, matrix) => {
    const g = o.geometry, mat = o.material;
    if (mat.transparent || mat.vertexColors || mat.isShaderMaterial || g.morphAttributes?.position || !g.attributes.normal || matrix.determinant() < 0 || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return;
    const key = [looks(mat), o.castShadow, !!g.attributes.uv, Math.floor(matrix.elements[12] / CELL), Math.floor(matrix.elements[14] / CELL)].join();
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push({ o, matrix, mat });
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const uvs = !!list[0].o.geometry.attributes.uv, count = list.reduce((n, { o }) => n + o.geometry.attributes.position.count, 0);
    const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), uv = uvs && new Float32Array(count * 2), index = [], v = new THREE.Vector3(), turn = new THREE.Matrix3();
    let n = 0;
    for (const { o, matrix } of list) {
      const { position: p, normal: q, uv: t } = o.geometry.attributes, base = n, idx = o.geometry.index; turn.getNormalMatrix(matrix);
      for (let i = 0; i < p.count; i++, n++) {
        v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(matrix).toArray(position, n * 3);
        v.set(q.getX(i), q.getY(i), q.getZ(i)).applyMatrix3(turn).normalize().toArray(normal, n * 3);
        if (uvs) { uv[n * 2] = t.getX(i); uv[n * 2 + 1] = t.getY(i); }
      }
      for (let i = 0, end = idx ? idx.count : p.count; i < end; i++) index.push(base + (idx ? idx.getX(i) : i));
      hide(o);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    if (uvs) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(index);
    bake(root, g, list[0].mat, list[0].o.castShadow);
  }
}
