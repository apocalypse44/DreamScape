// The Stone Wall: a rampart of three stone hounds that bursts out of a magic circle. The heads are carved on both faces,
// so the traveller behind it sees them too. Ink outlines like the characters', eyes and seams lit from within: amber when
// calm, crimson in chaos. Built in code; rendering/spells.js raises it and sinks it.
import { NOISE } from './gust.js';
import { addOutline } from './outline.js';

const HALF = 2.2; // the half width it is modelled at
const AMBER = 0xffb040, CRIMSON = 0xff3048;
const rough = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }; // the same wall every time

/** A box with a narrower top (taper) and knocked edges. place: [x, y, z], turn: [x, y, z]. */
function block(w, h, d, place, { taper = 1, deep = taper, turn = [0, 0, 0], knock = .04, shade = 1, rows = 1, seed = 1 } = {}) {
  const geometry = new THREE.BoxGeometry(w, h, d, 1, rows, 1).toNonIndexed(), p = geometry.attributes.position;
  for (let v = 0; v < p.count; v++) {
    const x = p.getX(v), y = p.getY(v), z = p.getZ(v), up = y / h + .5, key = Math.round(x * 50) * 7 + Math.round(y * 50) * 3 + Math.round(z * 50) * 13 + seed * 31;
    p.setXYZ(v, x * (1 - up * (1 - taper)) + (rough(key, 2) - .5) * knock, y + (rough(key, 3) - .5) * knock, z * (1 - up * (1 - deep)) + (rough(key, 4) - .5) * knock);
  }
  return seat(geometry, place, turn, shade);
}
function spike(radius, height, place, turn = [0, 0, 0], shade = 1, sides = 4) {
  return seat(new THREE.ConeGeometry(radius, height, sides).toNonIndexed(), place, turn, shade);
}
function seat(geometry, place, turn, shade) {
  geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...place), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)));
  return { geometry, shade };
}
/** One geometry from many parts. Facets are shaded by where they face; the normals are smooth, for the ink line's hull. */
function carve(parts) {
  const position = [], color = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), corners = new Map(), normal = [];
  parts.forEach(({ geometry, shade }, part) => {
    const p = geometry.attributes.position, from = position.length / 3;
    for (let v = 0; v < p.count; v += 3) {
      a.fromBufferAttribute(p, v); b.fromBufferAttribute(p, v + 1); c.fromBufferAttribute(p, v + 2);
      n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
      const tone = shade * (.72 + .3 * Math.max(0, n.y) + .16 * Math.min(1, Math.max(0, (a.y + b.y + c.y) / 3))) * (.93 + rough(v, part) * .14);
      for (const at of [a, b, c]) {
        position.push(at.x, at.y, at.z); color.push(tone, tone, tone);
        const key = `${part},${at.x.toFixed(2)},${at.y.toFixed(2)},${at.z.toFixed(2)}`; if (!corners.has(key)) corners.set(key, new THREE.Vector3()); corners.get(key).add(n);
      }
    }
    for (let v = from; v < position.length / 3; v++) { const s = corners.get(`${part},${position[v * 3].toFixed(2)},${position[v * 3 + 1].toFixed(2)},${position[v * 3 + 2].toFixed(2)}`); n.copy(s).normalize(); normal.push(n.x, n.y, n.z); }
    geometry.dispose();
  });
  const merged = new THREE.BufferGeometry();
  for (const [name, list] of [['position', position], ['color', color], ['normal', normal]]) merged.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), 3));
  return merged;
}

/** A hound's head on its plinth, `k` times life size, looking both ways. Returns [stone, fangs, glow] parts. */
function hound(k, seed) {
  const stone = [
    block(1.0, 1.5, .62, [0, .25, 0], { taper: .9, rows: 3, knock: .07, shade: .86, seed }),                 // plinth, its foot under the floor
    block(1.08, .13, .76, [0, .42, 0], { shade: 1.06, seed: seed + 1 }),                                       // a carved band
    block(.86, .66, .74, [0, 1.2 * k, 0], { taper: .8, knock: .05, seed: seed + 2 }),                          // skull
  ], fangs = [], glow = [];
  for (const x of [-1, 1]) stone.push(
    spike(.2, .56, [x * .31, 1.68 * k, 0], [0, Math.PI / 4, x * -.24], 1.04),                                    // ears
    block(.16, .5, .6, [x * .44, 1.0 * k, 0], { taper: .6, turn: [0, 0, x * .12], shade: .92, seed: seed + 3 })); // jowls
  for (const s of [-1, 1]) {
    stone.push(
      block(.44, .3, .5, [0, 1.06 * k, s * .55], { taper: .74, knock: .03, shade: 1.06, seed: seed + 4 }),       // muzzle
      block(.2, .13, .12, [0, 1.19 * k, s * .81], { knock: .02, shade: .38, seed: seed + 5 }),                   // nose
      block(.38, .12, .4, [0, .76 * k, s * .5], { taper: 1.1, knock: .03, shade: .8, seed: seed + 6 }));         // lower jaw, open
    for (const x of [-1, 1]) {
      stone.push(block(.34, .12, .16, [x * .2, 1.41 * k, s * .38], { turn: [0, 0, x * .42], knock: .02, shade: 1.12, seed: seed + 7 })); // brow: low in the middle, a scowl
      fangs.push(spike(.045, .2, [x * .15, .87 * k, s * .72], [Math.PI, 0, 0]), spike(.035, .13, [x * .1, .87 * k, s * .64]));
      glow.push(block(.17, .075, .05, [x * .21, 1.3 * k, s * .395], { turn: [0, 0, x * .36], knock: 0 }));
    }
  }
  return [stone, fangs, glow];
}
/** The broken rampart between the heads, with a seam of light down both faces. */
function rampart(seed, height) {
  const stone = [block(.66, height + .5, .5, [0, (height - .5) / 2, 0], { taper: .82, rows: 3, knock: .12, shade: .8, seed }), block(.72, .12, .62, [0, .42, 0], { shade: .98, seed: seed + 1 })], glow = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) glow.push(block(.035, height * .27, .03, [(i % 2 ? .05 : -.05), .58 + i * height * .2, s * .25], { turn: [0, 0, i % 2 ? .45 : -.45], knock: 0 }));
  return [stone, [], glow];
}

const CIRCLE_VERTEX = 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const CIRCLE_FRAGMENT = `
uniform vec3 uColor; uniform float uAge, uFade; varying vec2 vAt;
${NOISE}
float line(float d, float w) { return 1.0 - smoothstep(w * 0.4, w, abs(d)); }
void main() {
  vec2 p = vAt / vec2(3.1, 1.75); float r = length(p), a = atan(p.y, p.x), turn = a + uAge * 0.5;
  float open = smoothstep(0.0, 0.16, uAge);                                       // the circle is drawn outward, then the floor breaks
  float ring = line(r - 0.92 * open, 0.022) + line(r - 0.74 * open, 0.014);
  float ticks = step(0.5, fract(turn * 24.0 / 6.2832)) * step(0.77, r) * step(r, 0.87);
  float runes = step(0.52, noise(vec2(floor(turn * 48.0 / 6.2832) * 3.7, floor(r * 46.0)))) * step(0.79, r) * step(r, 0.90) * step(0.25, fract(turn * 12.0 / 6.2832));
  float star = min(abs(abs(p.x) * 0.5 + p.y * 0.866 - 0.37), min(abs(abs(p.x) * 0.5 - p.y * 0.866 - 0.37), min(abs(p.y - 0.37), abs(p.y + 0.37))));
  float figure = line(star, 0.018) * step(r, 0.74);
  float sigil = (ring + max(ticks * 0.35, runes) + figure * 0.7) * open * (0.16 + 0.84 * exp(-uAge * 2.6));
  float jag = a * 9.0 / 6.2832 + (noise(vAt * 2.6) - 0.5) * 1.1;                     // cracks run out from the wall's foot
  float crack = line(abs(fract(jag) - 0.5), 0.05 * (1.15 - r)) * step(r, (0.55 + 0.45 * noise(vec2(floor(jag) * 5.3, 1.0))) * smoothstep(0.05, 0.3, uAge));
  float hot = exp(-uAge * 1.1) * 0.85 + 0.15;
  vec3 color = mix(vec3(0.03, 0.02, 0.03), uColor * 1.6, clamp(sigil + crack * hot, 0.0, 1.0));
  gl_FragColor = vec4(color, clamp(sigil + crack * 0.8, 0.0, 1.0) * uFade);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;

const PIECES = [[-1.98, 0], [-1.36, 1], [-.7, 0], [0, 2], [.7, 0], [1.36, 1], [1.98, 0]]; // x; 0 rampart, 1 head, 2 the great head
const RUBBLE = 16;

/** raise() starts it; update() every frame with the seconds it has stood and has left. Returns nothing: add .root to the scene. */
export function createStoneWall({ stone }) {
  const T = THREE, lin = hex => new T.Color(hex).convertSRGBToLinear(), root = new T.Group(); root.name = 'Stone wall'; root.visible = false;
  const rock = new T.MeshStandardMaterial({ color: lin(stone).multiplyScalar(1.25), roughness: .95, flatShading: true, vertexColors: true });
  const bone = new T.MeshStandardMaterial({ color: lin(0xe9e0cc), roughness: .7, flatShading: true });
  const light = new T.MeshBasicMaterial({ color: 0xffffff }), ice = new T.MeshStandardMaterial({ color: lin(0xcfe4ff), emissive: lin(0x7fb8ff), emissiveIntensity: .5, roughness: .25, flatShading: true });
  const wall = new T.Group(); root.add(wall);
  const pieces = PIECES.map(([x, kind], i) => {
    const piece = new T.Group(); piece.position.x = x; wall.add(piece);
    const [body, fangs, glow] = kind ? hound(kind === 2 ? 1.08 : .94, i * 17 + 3) : rampart(i * 17 + 3, 1.05 + rough(i, 1) * .25);
    const mesh = new T.Mesh(carve(body), rock); mesh.castShadow = mesh.receiveShadow = true; piece.add(mesh);
    if (fangs.length) piece.add(new T.Mesh(carve(fangs), bone));
    piece.add(new T.Mesh(carve(glow), light));
    let thorn = null;
    if (!kind) { thorn = new T.Mesh(new T.ConeGeometry(.15, 1.1, 5), ice); thorn.position.set(0, .8, .6); thorn.rotation.x = 1.1; piece.add(thorn); } // Refraction's spikes, toward the enemy
    piece.rotation.set(0, (rough(i, 7) - .5) * .12, (rough(i, 8) - .5) * .05);
    return { piece, thorn, wait: Math.abs(i - 3) * .035, lean: (rough(i, 9) - .5) * .5 };
  });
  addOutline(wall);
  const uniforms = { uColor: { value: new T.Color() }, uAge: { value: 0 }, uFade: { value: 0 } };
  const circle = new T.Mesh(new T.PlaneGeometry(6.4, 3.7).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms, vertexShader: CIRCLE_VERTEX, fragmentShader: CIRCLE_FRAGMENT, transparent: true, depthWrite: false }));
  circle.position.y = .04; root.add(circle);
  const rubble = new T.InstancedMesh(new T.DodecahedronGeometry(.13, 0), new T.MeshStandardMaterial({ color: lin(stone), roughness: .95, flatShading: true }), RUBBLE);
  rubble.castShadow = true; rubble.frustumCulled = false; root.add(rubble);
  const stones = Array.from({ length: RUBBLE }, () => ({})), pose = new T.Object3D();
  return {
    root, halfWidth: HALF,
    raise() {
      for (const s of stones) Object.assign(s, { x: (Math.random() - .5) * 4.4, z: (Math.random() < .5 ? -1 : 1) * (.3 + Math.random() * .3), vx: (Math.random() - .5) * 2.5, vy: 3 + Math.random() * 4.5, out: 1 + Math.random() * 2.2, spin: 4 + Math.random() * 9, size: .5 + Math.random() * 1.1 });
    },
    update({ x, z, yaw, half, t, spikes, chaos }, floor, age) {
      root.position.set(x, floor, z); root.rotation.y = yaw; root.scale.set(half / HALF, .9, 1); // low enough to see the enemy over
      const stay = Math.min(1, t / .4); // 1, then down to 0 as it goes
      for (const { piece, thorn, wait, lean } of pieces) {
        const since = Math.max(0, age - wait), up = Math.min(1, since / .15), high = up < 1 ? up * (2 - up) * 1.14 : 1 + .14 * Math.exp(-(since - .15) * 16); // bursts past its height, then drops into place
        piece.position.y = -2.3 * (1 - high * stay); piece.rotation.x = (1 - stay) * lean; // it breaks up as it sinks
        if (thorn) thorn.visible = Boolean(spikes);
      }
      light.color.set(chaos || spikes ? CRIMSON : AMBER).convertSRGBToLinear(); uniforms.uColor.value.copy(light.color);
      light.color.multiplyScalar((1.3 + 2.2 * Math.exp(-age * 4) + .25 * Math.sin(age * 5)) * (.2 + .8 * stay)); // the eyes flare open, then smoulder
      uniforms.uAge.value = age; uniforms.uFade.value = stay;
      stones.forEach((s, i) => {
        const y = .1 + s.vy * age - 9 * age * age; pose.position.set(s.x + s.vx * age, y, s.z * (1 + s.out * age)); pose.rotation.set(s.spin * age, s.spin * age * .7, 0);
        pose.scale.setScalar(y < -.2 || s.size === undefined ? 0 : s.size); pose.updateMatrix(); rubble.setMatrixAt(i, pose.matrix);
      });
      rubble.visible = age < 1.2; rubble.instanceMatrix.needsUpdate = true;
    },
  };
}
