// How the traveller's four spells look, in every fight, the finale and the practice grounds (the game and the Tutorial Lab):
//   Flame Lance  a licking tongue of fire with a smoke trail, and its light on the floor under it
//   Tide Ward    a dome of moving water that wells up from the floor and drains away
//   Stone Wall   a rampart of stone hounds (rendering/stoneWall.js), in the place's own stone
//   Gale         rendering/gust.js
// The fights keep the rules; show() is handed their state every frame and only draws it.
import { NOISE, airColor, createFightGale } from './gust.js';
import { createPuffs } from './sparks.js';
import { createStoneWall } from './stoneWall.js';

const FLAME = 0xff7a26, TIDE = 0x4fc0e8;
const SKIRT = 7, WARD_RADIUS = 1.55, CHEST = .9; // the ward's centre is this far below the eye
const MATERIAL = { transparent: true, depthWrite: false };

// aDisc 0: a quad along the flight; 1: a round head facing the camera, for a lance seen from behind.
const LANCE_VERTEX = `
attribute float aDisc;
varying vec2 vAt; varying float vDisc;
void main() {
  vAt = position.xy; vDisc = aDisc;
  vec3 axis = vec3(0.0, 0.0, mix(-2.5, 0.5, position.x * 0.5 + 0.5)) * (1.0 - aDisc);
  vec4 view = modelViewMatrix * vec4(axis, 1.0);
  vec3 across = cross((modelViewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz, view.xyz); across /= max(length(across), 1e-4);
  view.xyz += mix(across * position.y * 0.55, vec3(position.x * 0.62, position.y * 0.8 + 0.1, 0.0), aDisc);
  gl_Position = projectionMatrix * view;
}`;
const LANCE_FRAGMENT = `
uniform vec3 uColor; uniform float uTime, uSeed;
varying vec2 vAt; varying float vDisc;
${NOISE}
void main() {
  float body;
  if (vDisc > 0.5) {
    float lift = vAt.y > -0.25 ? 0.62 : 1.25; // a teardrop whose top is pulled into tongues
    float r = length(vec2(vAt.x * 1.25, (vAt.y + 0.25) * lift));
    float lick = noise(vec2(vAt.x * 3.2 + uSeed, vAt.y * 2.0 - uTime * 7.0)) * 0.65 + noise(vec2(vAt.x * 6.5 - uSeed, vAt.y * 4.0 - uTime * 11.0)) * 0.35;
    body = 0.56 - r + 0.75 * (lick - 0.55) * smoothstep(-0.5, 0.5, vAt.y);
  } else {
    float v = vAt.x * 0.5 + 0.5, lick = noise(vec2(v * 5.0 + uTime * 11.0, vAt.y * 2.2 + uSeed)) * 0.65 + noise(vec2(v * 11.0 + uTime * 17.0, vAt.y * 4.5 - uSeed)) * 0.35;
    float width = mix(0.12, 0.8, smoothstep(0.0, 0.8, v)) * sqrt(max(0.0, 1.0 - smoothstep(0.82, 1.0, v)));
    body = width - abs(vAt.y) - (1.0 - v) * 0.85 * (lick - 0.28); // the tail breaks into tongues
  }
  vec3 fire = mix(uColor * vec3(0.75, 0.35, 0.3), uColor * 1.5, smoothstep(0.02, 0.2, body));
  fire = mix(fire, vec3(2.0, 1.65, 0.95), smoothstep(0.26, 0.52, body));
  gl_FragColor = vec4(fire, smoothstep(0.0, 0.16, body) * 0.95);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;
const GLOW_VERTEX = 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const GLOW_FRAGMENT = `
uniform vec3 uColor; uniform float uStrength; varying vec2 vAt;
void main() { float k = max(0.0, 1.0 - length(vAt)); gl_FragColor = vec4(uColor, k * k * uStrength); }`;

const WARD_VERTEX = `
uniform float uTime;
varying vec3 vP, vN, vView;
void main() {
  vP = position; vec3 p = position * (1.0 + 0.018 * sin(position.y * 7.0 - uTime * 4.0) + 0.012 * sin(position.x * 9.0 + uTime * 3.0));
  vec4 view = modelViewMatrix * vec4(p, 1.0); vView = -view.xyz; vN = normalMatrix * normal;
  gl_Position = projectionMatrix * view;
}`;
const WARD_FRAGMENT = `
uniform vec3 uColor; uniform float uTime, uFull, uFoot, uPrism;
varying vec3 vP, vN, vView;
${NOISE}
float water(vec2 p) { return noise(p * 2.4) * 0.6 + noise(p * 5.0 + 3.7) * 0.4; }
void main() {
  vec3 n = normalize(vP), w = n * n; // three flat projections blended: no seam
  float t = uTime * 0.9, level = water(vP.xy + vec2(0.0, t)) * w.z + water(vP.zy + vec2(0.4, t)) * w.x + water(vP.xz + t * 0.5) * w.y;
  float rim = pow(1.0 - clamp(abs(dot(normalize(vN), normalize(vView))), 0.0, 1.0), 2.2);
  float lines = 1.0 - smoothstep(0.0, 0.055, abs(level - 0.5));         // light caught in the surface
  float top = mix(uFoot, ${(WARD_RADIUS + .2).toFixed(2)}, uFull) - vP.y + (level - 0.5) * 0.5;  // it fills and drains through this height
  float foam = (1.0 - smoothstep(0.0, 0.2, top)) * step(uFull, 0.99) + (1.0 - smoothstep(0.0, 0.3, vP.y - uFoot + (level - 0.5) * 0.35));
  vec3 color = mix(uColor, 0.55 + 0.45 * cos(6.2832 * (vP.y * 0.3 + level * 0.5 + uTime * 0.25 + vec3(0.0, 0.33, 0.67))), uPrism * 0.75);
  color = mix(color * (0.75 + 0.5 * level), vec3(1.25, 1.35, 1.35), clamp(lines * (0.25 + rim) + foam * 0.8, 0.0, 1.0));
  float alpha = 0.07 + rim * 0.55 + lines * (0.10 + 0.4 * rim) + clamp(foam, 0.0, 1.0) * 0.5;
  gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.85) * step(0.0, top) * step(uFoot, vP.y));
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;

function lanceShape() {
  const geometry = new THREE.BufferGeometry(), corners = [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0];
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...corners, ...corners]), 3));
  geometry.setAttribute('aDisc', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 1, 1, 1, 1]), 1));
  geometry.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]);
  return geometry;
}
/**
 * stone: the wall's colour, the place's own. dust: what rolls off the floor. chaosFlames: lance colours in chaos, by index.
 * show(state, io) every frame. state: { lances, walls, ward, wardChaos?, gale }; io: { floor, player, dt }.
 */
export function createSpellLook({ scene, parent, range, arc, stone = 0x8a7a63, dust = 0xa9a7ac, chaosFlames = [0xff3d4e], lances: most = 9 }) {
  const T = THREE, lin = hex => new T.Color(hex).convertSRGBToLinear(), root = new T.Group(); root.name = 'Spells'; parent.add(root);
  const gale = createFightGale({ scene, parent: root, range, arc, dust }), puffs = createPuffs(root, 72);
  const hidden = mesh => { mesh.visible = false; root.add(mesh); return mesh; };
  const shape = lanceShape(), floorShape = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const lances = Array.from({ length: most }, (_, i) => {
    const color = { value: lin(FLAME) };
    const fire = hidden(new T.Mesh(shape, new T.ShaderMaterial({ ...MATERIAL, side: T.DoubleSide, vertexShader: LANCE_VERTEX, fragmentShader: LANCE_FRAGMENT, uniforms: { uColor: color, uTime: { value: 0 }, uSeed: { value: i * 3.7 } } })));
    const light = hidden(new T.Mesh(floorShape, new T.ShaderMaterial({ ...MATERIAL, blending: T.AdditiveBlending, vertexShader: GLOW_VERTEX, fragmentShader: GLOW_FRAGMENT, uniforms: { uColor: color, uStrength: { value: 0 } } })));
    fire.frustumCulled = false; light.scale.setScalar(5.5);
    return { fire, light };
  });
  const ward = hidden(new T.Mesh(new T.SphereGeometry(WARD_RADIUS, 40, 28), new T.ShaderMaterial({ ...MATERIAL, vertexShader: WARD_VERTEX, fragmentShader: WARD_FRAGMENT,
    uniforms: { uColor: { value: lin(TIDE) }, uTime: { value: 0 }, uFull: { value: 0 }, uFoot: { value: -1.15 }, uPrism: { value: 0 } } })));
  ward.renderOrder = 3;
  const wall = createStoneWall({ stone }); root.add(wall.root);
  let time = 0, smoke = 0, wardFor = 0, wallFor = 0, standing = null, sinking = false, flying = [];
  const skirt = (w, floor, strength) => { // dust along the wall's foot
    const color = airColor(scene, dust, .25);
    for (let i = 0; i < SKIRT; i++) { const k = (i / (SKIRT - 1) * 2 - 1) * w.half; puffs.puff({ x: w.x + Math.cos(w.yaw) * k, y: floor + .2, z: w.z - Math.sin(w.yaw) * k }, { color, n: 2, spread: 1.6, rise: .7, size: .7, life: .9, strength }); }
  };
  return {
    root,
    show(s, { floor, player, dt }) {
      time += dt; puffs.update(dt); gale.show(s.gale, floor, dt);

      const puffing = (smoke += dt) > .035; if (puffing) smoke = 0;
      lances.forEach(({ fire, light }, i) => {
        const l = s.lances[i]; fire.visible = light.visible = Boolean(l); if (!l) return;
        fire.position.set(l.x, l.y, l.z); fire.lookAt(l.x + l.vx, l.y + l.vy, l.z + l.vz);
        const u = fire.material.uniforms; u.uTime.value = time; u.uColor.value.set(l.chaos ? chaosFlames[i % chaosFlames.length] : FLAME).convertSRGBToLinear();
        light.position.set(l.x, floor + .06, l.z); light.material.uniforms.uStrength.value = .55 * Math.max(0, 1 - Math.abs(l.y - floor) / 5);
        if (puffing) puffs.puff({ x: l.x - l.vx * .05, y: l.y, z: l.z - l.vz * .05 }, { color: 0x4a4048, n: 1, spread: .3, rise: .9, size: .42, life: .6, strength: .4 });
      });
      // A lance keeps its velocity for life, so one that is no longer there has hit something or burned out.
      for (const old of flying) if (!s.lances.some(l => l.vx === old.vx && l.vz === old.vz && l.vy === old.vy)) {
        puffs.puff(old, { color: old.chaos ? chaosFlames[0] : 0xff9a4a, n: 4, spread: 1.6, rise: .6, size: .6, life: .3, strength: .9 });
        puffs.puff(old, { color: 0x4a4048, n: 4, spread: 1.1, rise: 1.4, size: .75, life: .9, strength: .5 });
      }
      flying = s.lances.map(({ x, y, z, vx, vy, vz, chaos }) => ({ x, y, z, vx, vy, vz, chaos }));

      ward.visible = s.ward > 0; wardFor = ward.visible ? wardFor + dt : 0;
      if (ward.visible) {
        const p = player.position, u = ward.material.uniforms; ward.position.set(p.x, p.y - CHEST, p.z);
        u.uTime.value = time; u.uFull.value = Math.min(1, wardFor / .28, s.ward / .35); u.uPrism.value = s.wardChaos ? 1 : 0;
        u.uFoot.value = Math.max(-WARD_RADIUS, Math.min(-.3, floor + .03 - ward.position.y)); // where the floor cuts it
      }

      const w = s.walls[0]; wall.root.visible = Boolean(w);
      if (w) {
        const key = `${w.x},${w.z}`;
        if (standing !== key) { standing = key; sinking = false; wallFor = 0; wall.raise(); skirt(w, floor, .75); }
        wallFor += dt; wall.update(w, floor, wallFor);
        if (w.t < .4 && !sinking) { sinking = true; skirt(w, floor, .6); }
      } else standing = null;
    },
  };
}
