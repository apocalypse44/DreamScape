// Draws a gust of wind: a few broad, faint sweeps of air that rush out low along the throw, and dust rolling under them.
// The grass does the rest (bendGrass in rendering/meadow.js). Everything moves in the shaders; a gust costs two draws, and
// none while it is still. Used by rendering/wildMagic.js for the click gale and the wind's hint, and by every fight's Gale
// (createFightGale).
const SWEEPS = 15, SEGMENTS = 32, PUFFS = 34;
const LIFTS = 5; // ground heights sampled along the throw, so the wind follows a slope instead of entering it

// Local space: the thrower's chest is the origin and the wind blows down -z.
const SHARED = `
uniform float uT, uRange, uSpread, uWild, uPull, uLift[${LIFTS}];
float lift(float u) { // piecewise linear over the samples
  float x = clamp(u, 0.0, 1.0) * ${(LIFTS - 1).toFixed(1)}, sum = 0.0;
  for (int i = 0; i < ${LIFTS}; i++) sum += uLift[i] * max(0.0, 1.0 - abs(x - float(i)));
  return sum;
}`;
export const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`;
const SWEEP_VERTEX = `
attribute vec4 aSeed;  // side -1..1, height 0..1, phase, reach
attribute vec3 aStyle; // delay, length, width
varying vec2 vAt; varying float vAlpha, vPhase;
${SHARED}
vec3 path(float u) {
  float d = 0.5 + u * uRange * aSeed.w;
  float a = aSeed.x * uSpread + (0.07 + 0.08 * uWild) * sin(u * 4.0 + aSeed.z);
  float rise = mix(-0.5, -1.0 + aSeed.y * 1.7, smoothstep(0.0, 0.35, u)); // it drops to the grass, then runs along it
  return vec3(sin(a) * d, rise + 0.16 * sin(u * 6.0 + aSeed.z * 2.0) + lift(u), -cos(a) * d);
}
void main() {
  float p = clamp((uT - aStyle.x) / (1.0 - aStyle.x), 0.0, 1.0);
  float head = (1.0 - (1.0 - p) * (1.0 - p)) * (1.0 + aStyle.y);
  float v = position.x, raw = head - aStyle.y * (1.0 - v), u = clamp(raw, 0.0, 1.0);
  u = mix(u, 1.0 - u, uPull); // a pull runs the same paths home
  vec3 here = path(u), ahead = path(u + 0.004);
  vec4 view = modelViewMatrix * vec4(here, 1.0);
  vec3 flow = (modelViewMatrix * vec4(ahead - here, 0.0)).xyz;
  vec3 across = cross(flow, view.xyz); across /= max(length(across), 1e-5);
  view.xyz += across * position.y * aStyle.z * (0.35 + 0.65 * u) * (1.0 + 0.5 * uWild);
  gl_Position = projectionMatrix * view;
  vAt = vec2(v, position.y); vPhase = aSeed.z;
  vAlpha = smoothstep(0.0, 0.5, v) * (1.0 - smoothstep(0.7, 1.0, v)) * (1.0 - smoothstep(0.45, 1.0, p))
    * step(0.001, p) * smoothstep(0.0, 0.12, raw) * (1.0 - smoothstep(0.75, 1.0, raw)) * smoothstep(0.8, 3.0, -view.z);
}`;
const SWEEP_FRAGMENT = `
uniform vec3 uColor; uniform float uStrength;
varying vec2 vAt; varying float vAlpha, vPhase;
${NOISE}
void main() {
  float edge = 1.0 - vAt.y * vAt.y;
  float brush = noise(vec2(vAt.x * 2.5 - vPhase, vAt.y * 4.0 + vPhase * 9.0)) * 0.65 + noise(vec2(vAt.x * 4.0, vAt.y * 9.0 - vPhase * 5.0)) * 0.35;
  gl_FragColor = vec4(uColor, vAlpha * edge * edge * smoothstep(0.25, 0.8, brush) * 0.5 * uStrength); // dry brush: streaks along the flow
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;
const DUST_VERTEX = `
attribute vec4 aSeed; // side, size, phase, reach
varying vec2 vAt; varying float vAlpha, vPhase;
${SHARED}
void main() {
  float e = (1.0 - uT) * (1.0 - uT), u = mix(1.0 - e, e, uPull) * aSeed.w, d = 0.8 + u * uRange, a = aSeed.x * uSpread;
  float size = (0.3 + 1.3 * u) * (0.7 + 0.6 * aSeed.y);
  vec4 view = modelViewMatrix * vec4(sin(a) * d, -1.3 + size * 0.55 + lift(u), -cos(a) * d, 1.0);
  view.xy += position.xy * size * vec2(1.5, 0.75); // low and wide: it rolls along the ground
  gl_Position = projectionMatrix * view;
  vAt = position.xy; vPhase = aSeed.z;
  vAlpha = smoothstep(0.0, 0.12, uT) * (1.0 - smoothstep(0.3, 1.0, uT)) * smoothstep(0.8, 3.0, -view.z);
}`;
const DUST_FRAGMENT = `
uniform vec3 uDust; uniform float uStrength, uT;
varying vec2 vAt; varying float vAlpha, vPhase;
${NOISE}
void main() {
  float cloud = noise(vAt * 2.2 + vPhase * 7.0 - uT) * 0.6 + noise(vAt * 4.6 - vPhase * 3.0 + uT * 2.0) * 0.4;
  float puff = smoothstep(0.0, 0.7, 1.0 - length(vAt)) * smoothstep(0.2, 0.75, cloud);
  gl_FragColor = vec4(uDust, puff * vAlpha * 0.38 * uStrength);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;

const between = (a, b) => a + Math.random() * (b - a);
/** Geometry from a flat list of vertices: each attribute is [name, size, numbers]. */
function shape(attributes, index) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, size, numbers] of attributes) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(numbers), size));
  geometry.setIndex(index);
  return geometry;
}
const spread = (i, count) => ((i + Math.random()) / count) * 2 - 1; // random, but evenly over the fan
function sweepShape(count) {
  const position = [], seed = [], style = [], index = [];
  for (let i = 0; i < count; i++) {
    const s = [spread(i, count), Math.random(), between(0, 6.28), between(.75, 1)], y = [between(0, .22), between(.35, .6), between(.22, .5)];
    for (let j = 0; j <= SEGMENTS; j++) {
      const at = position.length / 3;
      for (const edge of [-1, 1]) { position.push(j / SEGMENTS, edge, 0); seed.push(...s); style.push(...y); }
      if (j < SEGMENTS) index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
    }
  }
  return shape([['position', 3, position], ['aSeed', 4, seed], ['aStyle', 3, style]], index);
}
function dustShape() {
  const position = [], seed = [], index = [];
  for (let i = 0; i < PUFFS; i++) {
    const at = i * 4, s = [spread(i, PUFFS), Math.random(), between(0, 6.28), between(.3, .95)];
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { position.push(x, y, 0); seed.push(...s); }
    index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
  }
  return shape([['position', 3, position], ['aSeed', 4, seed]], index);
}

/** Air takes the colour of the haze around it, so a gust belongs to the hour, the weather or the hall it blows in. */
export function airColor(scene, hex, haze = .45) {
  const color = new THREE.Color(hex).convertSRGBToLinear();
  return scene.fog ? color.lerp(scene.fog.color, haze) : color;
}

/** One gust, reusable. dust: also what it lifts off the ground (a hint lifts none). */
export function createGust({ groundAt, ribbons = SWEEPS, seconds = .95, strength = 1.25, dust = true }) {
  const uniforms = {
    uT: { value: 1 }, uRange: { value: 13 }, uSpread: { value: .5 }, uWild: { value: 0 }, uPull: { value: 0 }, uStrength: { value: strength },
    uColor: { value: new THREE.Color() }, uDust: { value: new THREE.Color() }, uLift: { value: new Array(LIFTS).fill(0) },
  };
  const material = (vertexShader, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const root = new THREE.Group(); root.name = 'Gust'; root.visible = false;
  if (dust) root.add(new THREE.Mesh(dustShape(), material(DUST_VERTEX, DUST_FRAGMENT)));
  root.add(new THREE.Mesh(sweepShape(ribbons), material(SWEEP_VERTEX, SWEEP_FRAGMENT)));
  for (const mesh of root.children) mesh.frustumCulled = false; // the shader moves it out of its bounds
  return {
    root,
    /** Blow from {x, y, z} (chest height) along the camera yaw. Colours are linear THREE.Colors. */
    blow({ x, y, z, yaw, range, spread, color, dustColor = color, wild = 0, pull = false }) {
      root.position.set(x, y, z); root.rotation.y = yaw; root.visible = true;
      uniforms.uT.value = 0; uniforms.uRange.value = range; uniforms.uSpread.value = spread; uniforms.uWild.value = wild; uniforms.uPull.value = pull ? 1 : 0;
      uniforms.uColor.value.copy(color); uniforms.uDust.value.copy(dustColor);
      const lifts = uniforms.uLift.value, step = range / (LIFTS - 1), base = groundAt(x, z);
      for (let i = 1; i < LIFTS; i++) {
        const rise = groundAt(x - Math.sin(yaw) * step * i, z - Math.cos(yaw) * step * i) - base;
        lifts[i] = lifts[i - 1] + Math.max(-step * .6, Math.min(step * .6, rise - lifts[i - 1])); // wind leaves a cliff edge, and climbs a wall only so fast
      }
    },
    update(dt) {
      if (!root.visible) return;
      uniforms.uT.value = Math.min(1, uniforms.uT.value + dt / seconds); root.visible = uniforms.uT.value < 1;
    },
    stop() { uniforms.uT.value = 1; root.visible = false; },
  };
}

/** The Gale spell in a fight, filling the cone it hits. Call show() every frame with the fight's gale ({ x, z, yaw, pull? } or null). */
export function createFightGale({ scene, parent, range, arc, dust = 0xa9a7ac }) {
  const gust = createGust({ groundAt: () => 0, seconds: .7, strength: 1.6 }); // arena floors are flat
  parent.add(gust.root);
  let blowing = false;
  return {
    show(gale, floor, dt) {
      gust.update(dt);
      if (gale && !blowing) {
        const tint = gale.pull ? 0xd6c8ff : 0xffffff; // Refraction's pull is violet, and runs inward
        gust.blow({ x: gale.x, y: floor + 1.35, z: gale.z, yaw: gale.yaw + Math.PI, range, spread: arc / 2, pull: gale.pull, // a fight's yaw faces +z
          color: airColor(scene, tint, .25), dustColor: airColor(scene, dust, .25) });
      }
      blowing = Boolean(gale);
    },
  };
}
