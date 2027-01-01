// Small shared effects, moved entirely by their shaders: sparks (thin streaks thrown by a hit, falling and cooling) and
// puffs (dust or smoke that swells, slows and thins out). Each pool is one draw, and none while everything in it is spent.
import { NOISE } from './gust.js';

const SPARK_VERTEX = `
attribute vec3 aAt, aGo, aTint; attribute vec3 aLook; // start, life, size
uniform float uNow;
varying vec2 vAt; varying float vAge; varying vec3 vTint;
void main() {
  float t = uNow - aLook.x, age = t / aLook.y;
  vAt = position.xy; vAge = age; vTint = aTint;
  if (t < 0.0 || age >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float slow = (1.0 - exp(-2.5 * t)) / 2.5;
  vec3 at = aAt + aGo * slow + vec3(0.0, -5.0 * t * t, 0.0), go = aGo * exp(-2.5 * t) + vec3(0.0, -10.0 * t, 0.0);
  vec4 view = modelViewMatrix * vec4(at, 1.0);
  vec3 flow = (modelViewMatrix * vec4(go, 0.0)).xyz, along = normalize(flow + 1e-5), across = cross(along, normalize(view.xyz));
  across /= max(length(across), 1e-4);
  view.xyz += along * position.y * (aLook.z + length(flow) * 0.022) + across * position.x * max(aLook.z * 0.55 * (1.0 - age), -view.z * 0.0011);
  gl_Position = projectionMatrix * view;
}`;
const SPARK_FRAGMENT = `
varying vec2 vAt; varying float vAge; varying vec3 vTint;
void main() {
  float body = (1.0 - vAt.x * vAt.x) * (1.0 - vAt.y * vAt.y);
  gl_FragColor = vec4(mix(vTint, vec3(1.6, 1.5, 1.35), smoothstep(0.55, 1.0, body) * (1.0 - vAge)), smoothstep(0.0, 0.5, body) * (1.0 - vAge * vAge)); // white-hot, then its own colour
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;
const PUFF_VERTEX = `
attribute vec3 aAt, aGo, aTint; attribute vec4 aLook; // start, life, size, strength
uniform float uNow;
varying vec2 vAt; varying float vAge, vPhase, vAlpha; varying vec3 vTint;
void main() {
  float t = uNow - aLook.x, age = t / aLook.y;
  vAt = position.xy; vAge = age; vPhase = fract(aLook.x * 7.31 + aAt.x) * 6.0; vTint = aTint;
  if (t < 0.0 || age >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 view = modelViewMatrix * vec4(aAt + aGo * (1.0 - exp(-3.0 * t)) / 3.0, 1.0);
  view.xy += position.xy * aLook.z * (0.4 + 0.6 * sqrt(age)) * vec2(1.25, 0.9);
  vAlpha = aLook.w * smoothstep(0.0, 0.1, age) * (1.0 - age) * smoothstep(0.5, 2.0, -view.z);
  gl_Position = projectionMatrix * view;
}`;
const PUFF_FRAGMENT = `
varying vec2 vAt; varying float vAge, vPhase, vAlpha; varying vec3 vTint;
${NOISE}
void main() {
  float cloud = noise(vAt * 2.2 + vPhase * 7.0) * 0.6 + noise(vAt * 4.6 - vPhase * 3.0 + vAge) * 0.4;
  gl_FragColor = vec4(vTint * (0.85 + 0.3 * vAt.y), smoothstep(0.0, 0.7, 1.0 - length(vAt)) * smoothstep(0.15 + 0.3 * vAge, 0.75, cloud) * vAlpha); // lit from above
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;

function pool(parent, count, name, lookSize, vertexShader, fragmentShader) {
  const geometry = new THREE.BufferGeometry(), index = [], corner = new Float32Array(count * 12);
  for (let i = 0; i < count; i++) { corner.set([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], i * 12); const at = i * 4; index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3); }
  geometry.setAttribute('position', new THREE.BufferAttribute(corner, 3)); geometry.setIndex(index);
  const attributes = [['aAt', 3], ['aGo', 3], ['aTint', 3], ['aLook', lookSize]].map(([key, size]) => {
    const attribute = new THREE.BufferAttribute(new Float32Array(count * 4 * size), size); geometry.setAttribute(key, attribute); return attribute;
  });
  attributes[3].array.fill(-99);
  const uniforms = { uNow: { value: 0 } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  mesh.name = name; mesh.frustumCulled = false; mesh.visible = false; parent.add(mesh);
  let next = 0, until = 0;
  return {
    add(at, go, tint, life, ...look) {
      const values = [at, go, tint, [uniforms.uNow.value, life, ...look]];
      attributes.forEach((attribute, a) => { for (let v = 0; v < 4; v++) attribute.array.set(values[a], (next * 4 + v) * attribute.itemSize); attribute.needsUpdate = true; });
      next = (next + 1) % count; until = Math.max(until, uniforms.uNow.value + life); mesh.visible = true;
    },
    update(dt) { if (!mesh.visible) return; uniforms.uNow.value += dt; mesh.visible = uniforms.uNow.value < until; },
  };
}
let shade = null; // made on first use: THREE is a global that may load after this module
const tint = hex => (shade ||= new THREE.Color()).set(hex).convertSRGBToLinear().toArray();
const any = size => (Math.random() - .5) * size;

/** at(where, colour, lift, n): a hit's sparks. */
export function createSparks(parent, count = 96) {
  const sparks = pool(parent, count, 'Sparks', 3, SPARK_VERTEX, SPARK_FRAGMENT);
  return {
    at(where, color, lift = 0, n = 12) {
      const c = tint(color);
      for (let i = 0; i < n; i++) sparks.add([where.x, where.y + lift, where.z], [any(11), Math.random() * 6 + .5, any(11)], c, .25 + Math.random() * .3, .02 + Math.random() * .035);
    },
    update: sparks.update,
  };
}

/** puff(where, { color, n, spread, rise, size, life, strength, go }): dust or smoke. */
export function createPuffs(parent, count = 48) {
  const puffs = pool(parent, count, 'Puffs', 4, PUFF_VERTEX, PUFF_FRAGMENT);
  return {
    puff(where, { color = 0xcfc6ac, n = 6, spread = 2, rise = .6, size = .6, life = .7, strength = .5, go = null } = {}) {
      const c = color.isColor ? color.toArray() : tint(color);
      for (let i = 0; i < n; i++) {
        const a = (i + Math.random()) / n * Math.PI * 2, out = spread * (.6 + Math.random() * .6);
        puffs.add([where.x + any(.3), where.y + Math.random() * .15, where.z + any(.3)], [Math.cos(a) * out + (go?.x || 0), rise * (.5 + Math.random()), Math.sin(a) * out + (go?.z || 0)],
          c, life * (.7 + Math.random() * .5), size * (.7 + Math.random() * .6), strength);
      }
    },
    update: puffs.update,
  };
}
