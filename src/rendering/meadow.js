// The Grimoire Tower's meadow: real grass blades around the player that sway in the wind and part around their feet.
// Heights and colours are read from the drawn terrain chunks, so the grass always sits on the visible ground.
// Each 16 m tile is one instanced draw, made or refreshed one per frame; blades shrink to nothing at the edge.
import { plazaPathArea } from '../models/plaza.js';
import { cloverApproach } from '../models/cloverTerrain.js';
import { RIDGE_PATH, ridgeArea } from '../models/ridge.js';
import { WATERFALL } from '../models/waterfall.js';
import { SHRINE } from '../models/quest.js';

const CHUNK = 64, SEGMENTS = 36, TILE = 16, CLUMPS = 800, BLADES = 8;
const LAWN_END = 318; // short of the kingdom gates' own paving, sand and snow

// Broad patches of colour over the lawn; the ground shader (grass.js) and the blades share them.
// Worked out per vertex, never per pixel: the patches are metres wide and integrated GPUs feel the difference.
export const PATCH_GLSL = `
float mdHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mdNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mdHash(i), mdHash(i + vec2(1, 0)), f.x), mix(mdHash(i + vec2(0, 1)), mdHash(i + vec2(1, 1)), f.x), f.y);
}
vec3 meadowTint(vec2 p) {
  float broad = mdNoise(p * 0.045), fine = mdNoise(p * 0.21 + 9.0);
  return mix(vec3(0.42, 0.66, 0.50), vec3(1.02, 0.94, 0.46), smoothstep(0.25, 0.8, broad * 0.7 + fine * 0.3));
}
vec3 scorch(vec3 c, float dry) { return mix(c, dot(c, vec3(0.4)) * vec3(0.95, 0.55, 0.35), dry); }`;

export const lawnDry = { value: 0 }; // 0 green, 1 scorched by chaos; the ground (grass.js) shares it
// The last gale thrown over the grass. uGaleAt: x, ground y, z, seconds since; uGaleDir: direction x, z, range, cos(half angle).
const gale = { uGaleAt: { value: { x: 0, y: 0, z: 0, w: 99 } }, uGaleDir: { value: { x: 0, y: -1, z: 1, w: 1 } } };
/** A wave runs down the throw: blades are flattened as it passes, then spring back. */
export function bendGrass({ x, y, z, yaw, range, halfAngle }) {
  Object.assign(gale.uGaleAt.value, { x, y, z, w: 0 });
  Object.assign(gale.uGaleDir.value, { x: -Math.sin(yaw), y: -Math.cos(yaw), z: range, w: Math.cos(halfAngle) });
}
// Ground torn open by the Ember Hound's stones (views/houndChaseArena.js): nothing grows there until it closes. Each: x, z, radius.
const TORN = 14, torn = { uTorn: { value: new Float32Array(TORN * 3) }, uTornCount: { value: 0 } };
export function tearGrass(wounds) { torn.uTornCount.value = Math.min(TORN, wounds.length); wounds.slice(0, TORN).forEach((w, i) => torn.uTorn.value.set([w.x, w.z, w.r], i * 3)); }
// Where blades may grow: the hub's open ground, clear of paving, the water and the tower.
export function grassGrows(x, z) {
  if (Math.hypot(x, z) > LAWN_END) return false;
  if (plazaPathArea(x, z, 1, 8.2) || cloverApproach(x, z)) return false;
  if (Math.hypot(x - WATERFALL.x, z - WATERFALL.z) < 14 || Math.hypot(x - SHRINE.x, z - SHRINE.z) < 4.2) return false;
  return !ridgeArea(x, z) || RIDGE_PATH.every(p => Math.hypot(p.x - x, p.z - z) > 1.5);
}

function clump(hash) {
  const position = [], index = [], tip = [], petal = []; // petal: 0 grass, 1 a flower's heart, 2 its petals
  for (let b = 0; b < BLADES; b++) {
    const angle = hash(b, 1) * Math.PI * 2, r = Math.sqrt(hash(b, 2)) * .34, x = Math.cos(angle) * r, z = Math.sin(angle) * r;
    const face = hash(b, 3) * Math.PI, h = .30 + hash(b, 4) * .30, w = .026 + hash(b, 5) * .014, lean = .06 + hash(b, 6) * .16;
    const cx = Math.cos(face) * w, cz = Math.sin(face) * w, lx = Math.cos(angle) * lean, lz = Math.sin(angle) * lean, at = position.length / 3;
    position.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x - cx * .7 + lx * .35, h * .55, z - cz * .7 + lz * .35,
      x + cx * .7 + lx * .35, h * .55, z + cz * .7 + lz * .35, x + lx, h, z + lz);
    tip.push(0, 0, .55, .55, 1); petal.push(0, 0, 0, 0, 0);
    index.push(at, at + 1, at + 2, at + 1, at + 3, at + 2, at + 2, at + 3, at + 4);
  }
  // One five-petalled flower facing up and a little outward; clumps without a bloom fold it away (aBloom 0).
  const heart = position.length / 3;
  position.push(.05, .58, .02); tip.push(1); petal.push(1);
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * Math.PI * 2, r = k % 2 ? .046 : .068, dx = Math.cos(a) * r, dz = Math.sin(a) * r;
    position.push(.05 + dx, .595 - dx * .5, .02 + dz); tip.push(1); petal.push(2);
    index.push(heart, heart + 1 + (k + 1) % 10, heart + 1 + k);
  }
  return { position, index, tip, petal };
}

export function createMeadow({ scene, world, player, isLow }) {
  const { hash, noise, chunks, biomeAt } = world;
  const root = new THREE.Group(); root.name = 'Tower meadow'; scene.add(root);
  const shape = clump(hash), tiles = new Map(), pool = [];
  const shared = { uMeadowTime: { value: 0 }, uFeet: { value: new THREE.Vector3() }, uReach: { value: 42 }, uDry: lawnDry, ...gale, ...torn };
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
attribute float aTip, aPetal; attribute vec4 aSpot; attribute vec4 aLook; attribute float aBloom;
uniform float uMeadowTime, uReach; uniform vec3 uFeet; uniform vec4 uGaleAt, uGaleDir; uniform vec3 uTorn[${TORN}]; uniform int uTornCount;
varying vec4 vBlade; varying vec3 vRoot; varying float vBloom, vPetal, vShade;${PATCH_GLSL}
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
#include <packing>
uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
#endif`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);') // lit like the ground it grows from
      .replace('#include <begin_vertex>', `
float c = cos(aLook.w), s = sin(aLook.w);
vec3 rootAt = (modelMatrix * vec4(aSpot.xyz, 1.0)).xyz;
vec2 away = rootAt.xz - uFeet.xz; float gap = length(away);
float size = aSpot.w * (1.0 - smoothstep(uReach * 0.7, uReach, gap));
for (int i = 0; i < ${TORN}; i++) { if (i >= uTornCount) break; float d = distance(rootAt.xz, uTorn[i].xy); size *= smoothstep(uTorn[i].z * 0.84, uTorn[i].z * 1.06, d); }
vec3 transformed = vec3(c * position.x - s * position.z, position.y, s * position.x + c * position.z) * vec3(1.0, size, 1.0);
transformed.xz *= min(1.0, size * 2.0);
if (aPetal > 0.5 && aBloom < 0.5) transformed = vec3(0.0);
float gust = sin(dot(rootAt.xz, vec2(0.16, 0.11)) - uMeadowTime * 1.5) * 0.5 + 0.5;
float wind = 0.05 + 0.17 * gust * gust + 0.03 * sin(uMeadowTime * 4.3 + rootAt.x * 2.1 + rootAt.z * 1.7);
transformed.xz += vec2(0.83, 0.56) * wind * aTip * aTip * size;
float press = (1.0 - smoothstep(0.25, 1.0, gap)) * step(abs(rootAt.y - uFeet.y), 1.2);
transformed.xz += normalize(away + 1e-4) * press * 0.34 * aTip; transformed.y *= 1.0 - press * 0.6;
float blown = 0.0;
if (uGaleAt.w < 3.0) {
  vec2 from = rootAt.xz - uGaleAt.xz; float d = max(length(from), 1e-3), since = uGaleAt.w - d / (uGaleDir.z * 2.0); // the wave takes half a second
  float inside = (1.0 - smoothstep(uGaleDir.z * 0.7, uGaleDir.z, d)) * smoothstep(uGaleDir.w - 0.12, uGaleDir.w + 0.06, dot(from / d, uGaleDir.xy));
  blown = inside * smoothstep(0.0, 0.12, since) * exp(-max(since, 0.0) * 2.4) * (0.8 + 0.2 * cos(since * 12.0)) * step(abs(rootAt.y - uGaleAt.y), 7.0);
  transformed.xz += from / d * blown * 0.55 * aTip * size; transformed.y *= 1.0 - blown * 0.6;
}
transformed += aSpot.xyz;
vBlade = vec4(rootAt.xz, aTip, gust + blown * 1.6); vRoot = aLook.rgb * meadowTint(rootAt.xz); vBloom = aBloom; vPetal = aPetal;
// One shadow lookup per clump, not a soft lookup on every blade pixel: that was most of the grass's cost.
vShade = 1.0;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
vec4 sc = directionalShadowMatrix[0] * vec4(rootAt + vec3(0.0, 0.25, 0.0), 1.0); sc.xyz /= sc.w;
if (all(greaterThan(sc.xyz, vec3(0.0))) && all(lessThan(sc.xyz, vec3(1.0))))
  vShade = step(sc.z - 0.002, unpackRGBAToDepth(texture2D(directionalShadowMap[0], sc.xy)));
#endif`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
uniform float uDry; varying vec4 vBlade; varying vec3 vRoot; varying float vBloom, vPetal, vShade;${PATCH_GLSL}`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
vec3 blade = vRoot;
blade *= mix(vec3(0.62, 0.72, 0.62), vec3(1.55, 1.42, 1.05) + 0.25 * vBlade.w, vBlade.z);
vec3 petal = vBloom > 2.5 ? vec3(0.95, 0.55, 0.12) : vBloom > 1.5 ? vec3(0.45, 0.28, 0.85) : vec3(0.95, 0.9, 0.85);
if (vPetal > 0.5) blade = mix(vec3(0.95, 0.55, 0.05), petal, smoothstep(1.25, 1.4, vPetal));
blade = scorch(blade, uDry);
vec4 diffuseColor = vec4( blade, opacity );`)
      
      .replace('getShadowMask()', 'vShade')
      .replace(/\( gl_FrontFacing \)/g, '( true )'); // both sides of a blade are lit the same
  };

  function makeTile() {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(shape.position, 3));
    geometry.setAttribute('aTip', new THREE.Float32BufferAttribute(shape.tip, 1));
    geometry.setAttribute('aPetal', new THREE.Float32BufferAttribute(shape.petal, 1));
    geometry.setIndex(shape.index);
    for (const [name, n] of [['aSpot', 4], ['aLook', 4], ['aBloom', 1]]) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(CLUMPS * n), n));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(TILE / 2, 0, TILE / 2), 1);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true; mesh.userData.noFogCull = true; root.add(mesh);
    return mesh;
  }
  // Returns false while the ground under the tile isn't formed yet.
  function plant(mesh, tx, tz) {
    const x0 = tx * TILE, z0 = tz * TILE, cx = Math.round((x0 + TILE / 2) / CHUNK), cz = Math.round((z0 + TILE / 2) / CHUNK);
    const chunk = chunks.get(`${cx},${cz}`);
    if (!chunk) return false;
    const { position, color } = chunk.children[0].geometry.attributes, { aSpot, aLook, aBloom } = mesh.geometry.attributes;
    let n = 0, low = Infinity, high = -Infinity;
    for (let i = 0; i < CLUMPS; i++) {
      const x = x0 + hash(tx * 131 + i, tz * 57 + 3) * TILE, z = z0 + hash(tx * 71 - i, tz * 193 + 5) * TILE;
      if (biomeAt(x, z).kind !== 'hub' || !grassGrows(x, z)) continue;
      // Height on the drawn triangle (same split as world.surfaceHeight).
      const gx = (x - cx * CHUNK + CHUNK / 2) / CHUNK * SEGMENTS, gz = (z - cz * CHUNK + CHUNK / 2) / CHUNK * SEGMENTS;
      const ix = Math.min(SEGMENTS - 1, Math.floor(gx)), iz = Math.min(SEGMENTS - 1, Math.floor(gz)), fx = gx - ix, fz = gz - iz;
      const at = iz * (SEGMENTS + 1) + ix, a = position.getY(at), d = position.getY(at + 1), b = position.getY(at + SEGMENTS + 1), c = position.getY(at + SEGMENTS + 2);
      const y = fx + fz <= 1 ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
      const tall = noise(x * .07 + 40, z * .07 - 12), field = noise(x * .05 - 90, z * .05 + 33), pick = hash(i + tx * 7, tz * 13 - i);
      aSpot.setXYZW(n, x - x0, y - .02, z - z0, (.55 + tall * .75 + hash(i, tx + tz) * .3) * Math.min(1, .25 + (LAWN_END - Math.hypot(x, z)) / 35));
      aLook.setXYZW(n, color.getX(at), color.getY(at), color.getZ(at), hash(i, 77) * Math.PI * 2);
      aBloom.setX(n, field > .55 && pick < .3 ? 1 + Math.floor(noise(x * .02, z * .02 + 60) * 6) % 3 : 0);
      low = Math.min(low, y); high = Math.max(high, y); n++;
    }
    const sphere = mesh.geometry.boundingSphere; mesh.visible = n > 0;
    if (n) { sphere.center.set(TILE / 2, (low + high) / 2, TILE / 2); sphere.radius = Math.hypot(TILE * .71, (high - low) / 2 + 1); }
    mesh.position.set(x0, 0, z0); mesh.userData.grown = n;
    for (const attribute of [aSpot, aLook, aBloom]) attribute.needsUpdate = true;
    return true;
  }

  return {
    root,
    /** dry (0..1): how far chaos has scorched the lawn. */
    update(dt, dry) {
      const low = isLow(), reach = low ? 21 : 42, { x, y, z } = player.position;
      shared.uMeadowTime.value += dt; gale.uGaleAt.value.w += dt; shared.uDry.value = dry; shared.uReach.value = reach;
      shared.uFeet.value.set(x, y - 2.05, z); // the player's position is 2.05 m above their feet
      const wanted = [];
      if (Math.hypot(x, z) < world.kingdomStart + reach) {
        for (let tx = Math.floor((x - reach) / TILE); tx <= Math.floor((x + reach) / TILE); tx++)
          for (let tz = Math.floor((z - reach) / TILE); tz <= Math.floor((z + reach) / TILE); tz++) {
            const gap = Math.hypot(Math.max(tx * TILE - x, 0, x - (tx + 1) * TILE), Math.max(tz * TILE - z, 0, z - (tz + 1) * TILE));
            if (gap < reach) wanted.push({ key: `${tx},${tz}`, tx, tz, gap });
          }
      }
      const keep = new Set(wanted.map(w => w.key));
      for (const [key, tile] of tiles) if (!keep.has(key)) { tile.mesh.visible = false; pool.push(tile.mesh); tiles.delete(key); }
      for (const w of wanted) { const tile = tiles.get(w.key); if (tile) tile.mesh.userData.gap = w.gap; }
      // One tile per frame: new ground first, nearest first, then tiles whose terrain chaos has moved.
      wanted.sort((a, b) => a.gap - b.gap);
      const stamp = world.terrainVersion;
      const next = wanted.find(w => !tiles.has(w.key)) ?? wanted.find(w => tiles.get(w.key).stamp !== stamp);
      if (next) {
        const mesh = tiles.get(next.key)?.mesh ?? pool.pop() ?? makeTile();
        if (plant(mesh, next.tx, next.tz)) { mesh.userData.gap = next.gap; tiles.set(next.key, { mesh, stamp }); }
        else if (!tiles.has(next.key)) { mesh.visible = false; pool.push(mesh); }
      }
      for (const { mesh } of tiles.values()) mesh.geometry.instanceCount = Math.round(mesh.userData.grown * (low ? .45 : 1) * (mesh.userData.gap > 18 ? .55 : 1));
    },
    get tiles() { return tiles.size; },
  };
}
