import { createPerson, villagerColors } from '../rendering/person.js';
import { createBeam } from '../controllers/flashback.js';
import { createVeyrFight, VEYR_FIGHT } from '../models/veyrFight.js';
import { createTriadRematch, REMATCH } from '../models/triadRematch.js';
import { createArenaHud, createBursts, createFlash, createPortal } from './citadelArena.js';
import { createSigilBlade } from '../rendering/sigilBlade.js';
import { createGrimoireBook } from './grimoireReveal.js';
import { voice as recorded } from './voice.js';

const FINALE_VOICES = ['finale-rematch', 'finale-veyr', ['sile-fight/laugh-long']]; // assets/voice folders (and Sile's laugh) the finale speaks
import { settings } from '../models/settings.js';

// The Last Page (FINALE_DESIGN.md): two spaces hung in the void, unlike every other arena.
//  1. The Broken Observatory: Spade's courtyard torn loose: a cracked disc split into wedges along the old Accord seal,
//     three outer fragments holding the Crown's anchors (grapple across), Veyr's perch with the broken thrones, castle
//     pieces orbiting, and the Hollow Gate filling the sky with Elowen tethered inside it. Morcant's bone gate stands on
//     the west rim for the rematch; his stolen current runs across the courtyard from a spring on the east rim.
//  2. The Hollow: thirty metres below, a black glass disc, the Crown over Veyr, and the four kingdoms drifting in the dark.
// Veyr's look is chains: one instanced mesh draws every link (his orbiting loops, the anchors' bindings, lances, thralls'
// strings, the Crown's tethers, the chains of his signature attack), so the Binder reads as clearly as Morcant's bone.
// Primitives, the existing people, the Sile rift shader and the grimoire book: nothing new downloads.
const lin = hex => new THREE.Color(hex).convertSRGBToLinear();
const ELOWEN_TINT = 0xb02a40; // Queen Elowen's crimson, as in Heart's flashback
const VIOLET = 0x8a4cff, SEAM = 0xc9a8ff, STONE = 0x3b3a4a, GOLD = 0xe8b04a, BONE = 0xe9e0cc, WISP = 0xffe6a8, CRIMSON = 0xff3355, TIDE = 0x5fc8ff, FLAME = 0xff8a2a, ROOT = 0x6fdc8c;
const SIGIL = [0xffb347, 0x6fdc8c, 0x5fc8ff, 0xf2f0ff]; // lantern, root, tide, prism
const FOG = new THREE.Color(0x140c22), FOG_HOLLOW = new THREE.Color(0x05030a), FOG_CHAOS = new THREE.Color(0x2a0a18), FOG_DAWN = new THREE.Color(0x3a2c3c);
const V = VEYR_FIGHT, R = REMATCH;

// Every chain link in the finale, one draw call. begin() each frame, add lines/rings, end().
function createChains(group, max = 1600) {
  const T = THREE, geo = new T.TorusGeometry(.1, .028, 4, 10);
  const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color: lin(0x2a2433), metalness: .85, roughness: .3, emissive: lin(VIOLET), emissiveIntensity: .55 }), max);
  mesh.frustumCulled = false; mesh.count = 0; group.add(mesh);
  const m = new T.Matrix4(), q = new T.Quaternion(), roll = new T.Quaternion(), X = new T.Vector3(1, 0, 0), dir = new T.Vector3(), pos = new T.Vector3(), sc = new T.Vector3();
  let n = 0;
  const link = (p, d, size, i) => { if (n >= max) return; q.setFromUnitVectors(X, d); roll.setFromAxisAngle(X, i % 2 ? Math.PI / 2 : 0); q.multiply(roll); sc.set(size * 8.5, size * 4.2, size * 4.2); m.compose(p, q, sc); mesh.setMatrixAt(n++, m); };
  return {
    begin() { n = 0; },
    /** A straight chain from a to b; size is the link length (m). */
    line(a, b, size = .18) {
      dir.set(b.x - a.x, b.y - a.y, b.z - a.z); const len = dir.length(); if (len < .01) return; dir.divideScalar(len);
      const count = Math.min(160, Math.ceil(len / size));
      for (let i = 0; i < count; i++) { const k = (i + .5) / count; pos.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k); link(pos, dir, size, i); }
    },
    /** A chain loop around centre, in the plane whose normal is `axis`, turned by `spin`. */
    ring(c, radius, axis, spin = 0, size = .18) {
      const u = new T.Vector3(), v = new T.Vector3(); u.set(axis.y, axis.z, axis.x).cross(axis).normalize(); if (u.lengthSq() < .1) u.set(1, 0, 0); v.crossVectors(axis, u).normalize();
      const count = Math.max(6, Math.round(Math.PI * 2 * radius / size));
      for (let i = 0; i < count; i++) {
        const a = spin + i / count * Math.PI * 2;
        pos.set(c.x, c.y, c.z).addScaledVector(u, Math.cos(a) * radius).addScaledVector(v, Math.sin(a) * radius);
        dir.copy(u).multiplyScalar(-Math.sin(a)).addScaledVector(v, Math.cos(a)).normalize(); link(pos, dir, size, i);
      }
    },
    /** A chain wound in a helix around the line a-b (the braided spear, the great blade). */
    helix(a, b, radius, phase, turns, size = .16) {
      const ab = new T.Vector3(b.x - a.x, b.y - a.y, b.z - a.z), len = ab.length(); if (len < .01) return; ab.divideScalar(len);
      const u = new T.Vector3(ab.y, ab.z, ab.x).cross(ab).normalize(), v = new T.Vector3().crossVectors(ab, u), count = Math.min(120, Math.ceil(len / size * 1.2)), prev = new T.Vector3();
      for (let i = 0; i <= count; i++) {
        const k = i / count, a2 = phase + k * turns * Math.PI * 2;
        pos.set(a.x, a.y, a.z).addScaledVector(ab, k * len).addScaledVector(u, Math.cos(a2) * radius).addScaledVector(v, Math.sin(a2) * radius);
        if (i) { dir.subVectors(pos, prev).normalize(); link(prev.clone().lerp(pos, .5), dir, size, i); } prev.copy(pos);
      }
    },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; },
    material: mesh.material,
  };
}
// A portal of his: a black swirling eye ringed by violet fire (the same curse-fire as the Ember Hound), tongues licking
// outward from the rim. uOpen 0..1 grows it open.
function createFirePortal() {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpen: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime, uOpen; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 p = (vUv - 0.5) * 2.0; float r = length(p), a = atan(p.y, p.x), R = 0.5 * uOpen;
        float n = noise(vec2(a * 3.0 + uTime * 0.7, r * 4.0 - uTime * 3.5)) * 0.65 + noise(vec2(a * 8.0 - uTime, r * 9.0 - uTime * 6.0)) * 0.35;
        float tongue = R + 0.42 * n * uOpen;
        float flame = smoothstep(tongue, R, r) * step(R - 0.02, r);
        float rim = exp(-abs(r - R) * 28.0) * uOpen;
        vec3 col = mix(vec3(0.28, 0.04, 0.55), vec3(0.78, 0.32, 1.0), flame) + vec3(1.0, 0.82, 1.0) * rim * 1.4;
        float swirl = 0.5 + 0.5 * sin(a * 3.0 - log(r + 0.05) * 6.0 + uTime * 5.0);
        vec3 eye = mix(vec3(0.0), vec3(0.3, 0.06, 0.45), swirl * smoothstep(0.0, R, r) * 0.7);
        bool inside = r < R;
        float alpha = inside ? 1.0 : max(flame * 0.9, rim);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(inside ? mix(eye, col, rim) : col, alpha);
      }`,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(4, 4), material);
}
// His palm sigil: rings, runes and a hexagram, white so a material tints it.
function glyphTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.translate(128, 128);
  g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 118, 0, Math.PI * 2); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 96, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 16; i++) { g.save(); g.rotate(i / 16 * Math.PI * 2); g.fillRect(-2, -116, 4, i % 2 ? 12 : 20); g.beginPath(); g.arc(0, -106, 3, 0, Math.PI * 2); g.fill(); g.restore(); }
  g.lineWidth = 4; for (const r of [0, Math.PI]) { g.beginPath(); for (let i = 0; i < 3; i++) { const a = r + i / 3 * Math.PI * 2 - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 88, Math.sin(a) * 88); } g.closePath(); g.stroke(); }
  g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}

export function createFinaleArena({ scene, center, floor, toast = () => {} }) {
  const T = THREE, C = center, hollowFloor = floor - 30, group = new T.Group(); group.visible = false; group.name = 'The Last Page'; scene.add(group);
  const fight = createVeyrFight({ center: C, floor, hollowFloor }), rematch = createTriadRematch({ center: C, floor }), S = fight.shotAt;
  const at = (a, r) => ({ x: C.x + Math.sin(a) * r, z: C.z + Math.cos(a) * r });
  const cur = () => (rematch.active ? rematch : fight);
  const broken = () => fight.active && fight.snapshot().platformBroken;
  const upper = () => group.visible && !broken(), below = () => group.visible && broken();
  const platforms = [
    { name: 'observatory', x: C.x, z: C.z, top: floor, bottom: floor - 1, solid: false, contains: (x, z, pad = 0) => upper() && Math.hypot(x - C.x, z - C.z) < V.ground.radius + pad },
    ...fight.fragmentAt.map(s => ({ name: 'fragment', x: s.x, z: s.z, top: floor + V.seal.top, bottom: floor, solid: false, contains: (x, z, pad = 0) => upper() && Math.hypot(x - s.x, z - s.z) < 3.6 + pad })),
    { name: 'hollow', x: C.x, z: C.z, top: hollowFloor, bottom: hollowFloor - 1, solid: false, contains: (x, z, pad = 0) => below() && Math.hypot(x - C.x, z - C.z) < 12 + pad },
  ];
  const anchors = [Math.PI / 3, -Math.PI / 3, Math.PI].map(a => ({ ...at(a, 16), y: floor + 9 })); // grapple points over each gap

  let built = false, hud = null, voice = null, saved = null, shake = 0, haveShot = false, lastCut = -1, baseFov = null, nerisOn = false, label = '';
  const poses = new Map();
  let veyr, morcant, sile, neris, crown, crownPieces = [], wedges = [], fragments = [], anchorMeshes = [], tetherMeshes = [], kingdomMeshes = [], drainBeams = [], elowen, elowenBody, elowenAura, elowenPose = '', elowenBeam, chains, glyphTex;
  let glyphPool = [], lanceTips = [], markPool = [], thrallPool = [], stringBeams = [], sweepGlow, bladeLane, greatBlade, firePortals = [], chainHeads = [], palmSigils = [], wisps, wispPos, sun, sunLight, rift, riftState, bursts, flash, keyLight, book, hollowGroup, upperGroup, rootBeams = [];
  let gateFrame, gatePortal, gateState, supportMeshes = [], supportBeams = [], mGates = [], boneSpears = [], rushLane, lanes = [], spikePool = [], sweepRing, shardMeshes = [], circle, routeBeams = [], spring, currentBeam, spiritBall, sealCore, siphonBeam, threadBeam, claimBeams = [], stuckSpear, frozenSpike;
  let lancePool = [], wardMesh, wallPool, galeMesh;
  const daylight = [], camPos = new T.Vector3(), camLook = new T.Vector3(), look = new T.Vector3(), tmpA = new T.Vector3(), tmpB = new T.Vector3();

  function build() {
    if (built) return; built = true;
    const std = (color, extra = {}) => new T.MeshStandardMaterial({ color: lin(color), roughness: .85, flatShading: true, ...extra });
    const glow = (color, opacity = 1, extra = {}) => new T.MeshBasicMaterial({ color: lin(color), transparent: true, opacity, depthWrite: false, toneMapped: false, side: T.DoubleSide, ...extra });
    const add = (geometry, material, x, y, z, parent = group) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); parent.add(m); return m; };
    const stone = std(STONE), pale = std(0x8d8aa0), bone = std(BONE, { roughness: .7 }), gold = std(GOLD, { metalness: .6, roughness: .35, emissive: lin(GOLD), emissiveIntensity: .2 });
    glyphTex = glyphTexture();
    const glyphMat = (color, opacity = .9) => new T.MeshBasicMaterial({ map: glyphTex, color: lin(color), transparent: true, opacity, depthWrite: false, toneMapped: false, side: T.DoubleSide, blending: T.AdditiveBlending });
    upperGroup = new T.Group(); hollowGroup = new T.Group(); group.add(upperGroup, hollowGroup);
    chains = createChains(group);
    // --- The Broken Observatory ---
    for (let i = 0; i < 8; i++) {
      const a0 = i / 8 * Math.PI * 2 + .02, w = new T.Group(); w.position.set(C.x, floor, C.z); upperGroup.add(w);
      add(new T.CylinderGeometry(V.ground.radius, V.ground.radius - 2, 2.4, 6, 1, false, a0, Math.PI / 4 - .04), stone, 0, -1.2, 0, w).receiveShadow = true;
      add(new T.ConeGeometry(V.ground.radius - 2, 6, 6, 1, false, a0, Math.PI / 4 - .04), std(0x26222e), 0, -5.4, 0, w).rotation.x = Math.PI;
      add(new T.RingGeometry(9.6, 10, 8, 1, a0, Math.PI / 4 - .04), glow(SIGIL[i % 4], .75), 0, .03, 0, w).rotation.x = -Math.PI / 2;
      wedges.push({ g: w, a: a0 + Math.PI / 8, spin: (i % 2 ? 1 : -1) * (.4 + i * .05) });
    }
    add(new T.RingGeometry(4.4, 4.7, 48), glow(VIOLET, .5), C.x, floor + .04, C.z, upperGroup).rotation.x = -Math.PI / 2;
    fight.fragmentAt.forEach(s => add(new T.CylinderGeometry(3.6, 2.2, 3, 7), pale, s.x, floor + V.seal.top - 1.5, s.z, upperGroup));
    // The six anchors (three true, three decoys, identical to the eye), each on a glyph, chained up to the Crown.
    fight.anchorAt.forEach(a => {
      const m = add(new T.OctahedronGeometry(.6, 0), std(VIOLET, { emissive: lin(VIOLET), emissiveIntensity: 1.4 }), a.x, a.y, a.z, upperGroup); m.scale.y = 1.7;
      const pad = add(new T.PlaneGeometry(2.4, 2.4), glyphMat(VIOLET, .7), a.x, floor + V.seal.top + .03, a.z, upperGroup); pad.rotation.x = -Math.PI / 2;
      const root = add(new T.RingGeometry(.9, 1.15, 32), glow(ROOT, 0), a.x, floor + V.seal.top + .05, a.z, upperGroup); root.rotation.x = -Math.PI / 2;
      anchorMeshes.push({ m, pad, root }); rootBeams.push(createBeam(upperGroup, lin(ROOT), .05));
    });
    anchors.forEach(a => add(new T.OctahedronGeometry(.45, 0), std(0x7fe3ee, { emissive: lin(0x2bb8c9), emissiveIntensity: .9 }), a.x, a.y, a.z, upperGroup).scale.y = 1.6);
    const P = fight.perch;
    add(new T.CylinderGeometry(3.2, 1.2, 2.6, 7), pale, P.x, P.y - 1.3, P.z, upperGroup);
    [-1.5, 0, 1.5].forEach((x, i) => { const h = 1.5 - i % 2 * .5, th = add(new T.BoxGeometry(.7, h, .4), stone, P.x + x, P.y + h / 2, P.z - 2.4, upperGroup); th.rotation.z = (i - 1) * .3; add(new T.BoxGeometry(.8, .1, .5), gold, 0, h / 2, 0, th); });
    for (let i = 0; i < 16; i++) {
      const kind = i % 3, m = kind === 0 ? new T.Mesh(new T.ConeGeometry(1.2, 6, 6), pale) : kind === 1 ? new T.Mesh(new T.BoxGeometry(4, 2.4, 1), stone) : new T.Mesh(new T.TorusGeometry(2, .5, 5, 10, Math.PI), pale);
      group.add(m); fragments.push({ m, a: i / 16 * Math.PI * 2, r: 28 + (i * 7) % 16, y: floor - 6 + (i * 5) % 22, spin: .05 + (i % 5) * .02, tilt: i * 1.7 });
    }
    // --- The rematch: Morcant's bone gate (west rim), his supports, the spring and its stolen current (east rim) ---
    const G = rematch.gateAt;
    gateFrame = new T.Group(); gateFrame.position.set(G.x, floor, G.z); gateFrame.rotation.y = Math.PI / 2; upperGroup.add(gateFrame);
    for (const k of [-1, 1]) { add(new T.BoxGeometry(.8, 7.5, .8), gold, k * 2.6, 3.75, 0, gateFrame); for (let r = 0; r < 4; r++) add(new T.BoxGeometry(1, .2, 1), bone, k * 2.6, 1 + r * 1.8, 0, gateFrame); }
    add(new T.TorusGeometry(2.6, .4, 6, 20, Math.PI), gold, 0, 7.5, 0, gateFrame);
    gatePortal = new T.Group(); gatePortal.position.set(G.x + .1, floor + 4.6, G.z); gatePortal.scale.setScalar(.3); upperGroup.add(gatePortal);
    gateState = { rift: 0, riftOpen: .4, closing: 0, riftAt: new T.Vector3() }; gatePortal.userData.portal = createPortal(gatePortal);
    rematch.supportAt.forEach(s => {
      const body = new T.Group(); body.position.set(s.x, floor, s.z); upperGroup.add(body);
      for (let k = 0; k < 5; k++) { add(new T.CylinderGeometry(.42 - k * .03, .5 - k * .03, .55, 8), bone, 0, .3 + k * .62, 0, body); const sp = add(new T.ConeGeometry(.12, .9, 5), bone, Math.sin(k * 2.1) * .5, .4 + k * .62, Math.cos(k * 2.1) * .5, body); sp.rotation.set(Math.cos(k * 2.1) * 1.1, 0, -Math.sin(k * 2.1) * 1.1); }
      const core = add(new T.OctahedronGeometry(.45, 0), std(GOLD, { emissive: lin(GOLD), emissiveIntensity: 1.4 }), 0, 3.4, 0, body); core.scale.y = 1.5;
      supportMeshes.push({ body, core }); supportBeams.push(createBeam(upperGroup, lin(GOLD), .07));
    });
    const SP = rematch.springAt;
    spring = new T.Group(); spring.position.set(SP.x, floor, SP.z); upperGroup.add(spring);
    add(new T.CylinderGeometry(1.4, 1.6, .6, 12), pale, 0, .3, 0, spring); add(new T.CircleGeometry(1.2, 24), glow(TIDE, .8), 0, .62, 0, spring).rotation.x = -Math.PI / 2;
    currentBeam = createBeam(upperGroup, lin(TIDE), .14);
    spiritBall = add(new T.SphereGeometry(.45, 16, 12), glow(0xbff0ff, .95, { blending: T.AdditiveBlending }), 0, 0, 0, upperGroup); spiritBall.add(new T.Mesh(new T.SphereGeometry(.9, 12, 10), glow(TIDE, .25, { blending: T.AdditiveBlending }))); spiritBall.visible = false;
    circle = new T.Group(); circle.position.set(rematch.circleAt.x, floor + .05, rematch.circleAt.z); upperGroup.add(circle);
    add(new T.RingGeometry(R.invert.radius - .15, R.invert.radius, 48), glow(SIGIL[3], .9), 0, 0, 0, circle).rotation.x = -Math.PI / 2;
    add(new T.PlaneGeometry(R.invert.radius * 2, R.invert.radius * 2), glyphMat(SIGIL[3], .4), 0, .01, 0, circle).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 3; i++) { const s = add(new T.OctahedronGeometry(.42, 0), std(0xeaf4ff, { emissive: lin(0x9fd8ff), emissiveIntensity: 1, metalness: .3, roughness: .1 }), 0, 0, 0, upperGroup); s.scale.y = 1.6; shardMeshes.push(s); routeBeams.push(createBeam(upperGroup, lin(SIGIL[3]), .04)); }
    siphonBeam = createBeam(upperGroup, lin(CRIMSON), .08); threadBeam = createBeam(group, lin(CRIMSON), .03);
    for (let i = 0; i < 2; i++) claimBeams.push(createBeam(group, lin(i ? CRIMSON : GOLD), .16));
    stuckSpear = add(new T.ConeGeometry(.18, 3, 6), bone, C.x, floor + 1.2, C.z + 5.5, upperGroup); stuckSpear.rotation.z = .25; stuckSpear.visible = false;
    frozenSpike = add(new T.ConeGeometry(.35, 3.2, 6), bone, 0, 0, 0); frozenSpike.geometry.rotateX(Math.PI / 2); frozenSpike.visible = false;
    for (let i = 0; i < 3; i++) { const g = new T.Group(); g.add(new T.Mesh(new T.TorusGeometry(.6, .06, 6, 28), glow(GOLD, .95)), new T.Mesh(new T.CircleGeometry(.56, 24), glow(0x120a22, .92))); g.visible = false; group.add(g); mGates.push(g); }
    const refracted = glow(0xeaf4ff, 1, { blending: T.AdditiveBlending }); // a spear thrown back by Refraction burns prism-white
    for (let i = 0; i < 6; i++) { const s = add(new T.ConeGeometry(.16, 2.4, 6), bone, 0, 0, 0); s.geometry.rotateX(Math.PI / 2); s.visible = false; s.userData = { bone, refracted }; boneSpears.push(s); }
    rushLane = add(new T.PlaneGeometry(R.rush.width * 1.4, R.rush.length), glow(BONE, 0), 0, 0, 0); rushLane.geometry.rotateX(-Math.PI / 2); rushLane.geometry.translate(0, 0, R.rush.length / 2);
    for (let i = 0; i < 3; i++) { const l = add(new T.PlaneGeometry(R.duo.laneWidth, R.duo.laneLength), glow(BONE, 0), 0, 0, 0); l.geometry.rotateX(-Math.PI / 2); l.geometry.translate(0, 0, R.duo.laneLength / 2); lanes.push(l); }
    for (let i = 0; i < 30; i++) { const s = add(new T.ConeGeometry(.4, 2.6, 6), bone, 0, 0, 0); s.visible = false; spikePool.push(s); }
    sweepRing = add(new T.RingGeometry(.85, 1, 64), glow(CRIMSON, 0), 0, 0, 0); sweepRing.rotation.x = -Math.PI / 2;
    sealCore = add(new T.OctahedronGeometry(.32, 0), std(GOLD, { emissive: lin(GOLD), emissiveIntensity: 2.5 }), 0, 0, 0); sealCore.visible = false;
    // --- The traveller's spells, with Refraction ---
    for (let i = 0; i < 9; i++) {
      const l = new T.Group(); l.visible = false; group.add(l);
      l.add(new T.Mesh(new T.SphereGeometry(.26, 12, 8), glow(0xfff1c0)), new T.Mesh(new T.SphereGeometry(.55, 12, 8), glow(FLAME, .45, { blending: T.AdditiveBlending })));
      const tail = new T.Mesh(new T.ConeGeometry(.42, 2, 10), glow(FLAME, .35, { blending: T.AdditiveBlending })); tail.geometry.rotateX(-Math.PI / 2); tail.geometry.translate(0, 0, -1.1); l.add(tail); lancePool.push(l);
    }
    wardMesh = add(new T.IcosahedronGeometry(1.6, 1), new T.MeshStandardMaterial({ color: lin(TIDE), emissive: lin(TIDE), emissiveIntensity: .5, transparent: true, opacity: .3, roughness: .1, depthWrite: false, flatShading: true }), 0, 0, 0);
    wallPool = new T.Group(); wallPool.visible = false; group.add(wallPool); { const rock = std(0x8a7f6c);
      for (let r = 0; r < 7; r++) { const m = add(new T.DodecahedronGeometry(.62, 0), rock, 0, .7, 0, wallPool); m.scale.set(1.1, 1.3, .8); m.rotation.y = r * 1.3; const sp = add(new T.ConeGeometry(.18, 1.2, 5), std(0xd9e4ff, { emissive: lin(0x9fd8ff), emissiveIntensity: .8 }), 0, 1.4, 0, m); sp.userData.spike = true; } }
    galeMesh = add(new T.RingGeometry(.6, 8, 32, 1, -Math.PI / 2 - .85, 1.7), glow(0xdff6ff, 0), 0, 0, 0); galeMesh.geometry.rotateX(-Math.PI / 2);
    // --- The Hollow ---
    add(new T.CylinderGeometry(12, 9, 2, 40), std(0x0b0910, { metalness: .7, roughness: .15 }), C.x, hollowFloor - 1, C.z, hollowGroup);
    add(new T.RingGeometry(11.6, 12, 64), glow(VIOLET, .8), C.x, hollowFloor + .03, C.z, hollowGroup).rotation.x = -Math.PI / 2;
    add(new T.PlaneGeometry(9, 9), glyphMat(VIOLET, .25), C.x, hollowFloor + .02, C.z, hollowGroup).rotation.x = -Math.PI / 2;
    fight.tetherAt.forEach(s => { const m = add(new T.OctahedronGeometry(.55, 0), std(SEAM, { emissive: lin(VIOLET), emissiveIntensity: 2 }), s.x, s.y, s.z, hollowGroup); m.scale.y = 2; tetherMeshes.push(m); });
    const kingdom = [new T.CylinderGeometry(.8, 1.2, 9, 6), new T.IcosahedronGeometry(3, 0), new T.TorusGeometry(3, .6, 5, 12, Math.PI), new T.OctahedronGeometry(3, 0)];
    kingdom.forEach((geo, i) => { const m = add(geo, glow(SIGIL[i], .22, { side: T.FrontSide }), 0, 0, 0, hollowGroup); kingdomMeshes.push(m); drainBeams.push(createBeam(group, lin(SIGIL[i]), .12)); fragments.push({ m, a: i * Math.PI / 2 + Math.PI / 4, r: 34, y: hollowFloor + 6 + i * 2, spin: .015, tilt: i, hollow: true }); });
    // --- Characters ---
    veyr = createPerson({ name: 'veyr' }); veyr.root.scale.setScalar(1.15); group.add(veyr.root);
    morcant = createPerson({ name: 'morcant' }); morcant.root.scale.setScalar(1.3); morcant.root.visible = false; group.add(morcant.root);
    sile = createPerson({ name: 'sile' }); sile.root.visible = false; group.add(sile.root);
    neris = createPerson({ name: 'neris' }); neris.root.visible = false; group.add(neris.root);
    crown = new T.Group(); group.add(crown);
    const band = add(new T.TorusGeometry(.42, .09, 6, 28), std(0x1a1622, { metalness: .8, roughness: .3 }), 0, 0, 0, crown); band.rotation.x = Math.PI / 2;
    const seam = add(new T.TorusGeometry(.42, .03, 4, 28), glow(SEAM), 0, .07, 0, crown); seam.rotation.x = Math.PI / 2;
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, s = add(new T.ConeGeometry(.08, .5 + (i % 2) * .25, 5), std(0x1a1622, { metalness: .8 }), Math.sin(a) * .42, .3, Math.cos(a) * .42, crown); crownPieces.push({ m: s, home: s.position.clone(), rx: 0, v0: new T.Vector3(Math.sin(a) * 4, 3 + i % 3, Math.cos(a) * 4) }); }
    crownPieces.push({ m: band, home: band.position.clone(), rx: Math.PI / 2, v0: new T.Vector3(0, 1.5, 0) }, { m: seam, home: seam.position.clone(), rx: Math.PI / 2, v0: new T.Vector3(0, -1, 0) });
    crownPieces.forEach(p => { p.v = p.v0.clone(); });
    // Queen Elowen of Heart: the same body and crimson as in Heart's flashback (heartStory.js HEART_PAST_CAST.queen), with
    // her gold crown, held in a pale aura while she anchors the Crown.
    elowen = new T.Group(); group.add(elowen);
    elowenBody = createPerson({ name: 'villager', colors: villagerColors(ELOWEN_TINT, Math.round(ELOWEN_TINT / 97) % 7) }); elowen.add(elowenBody.root);
    add(new T.CylinderGeometry(.13, .11, .12, 8, 1, true), new T.MeshStandardMaterial({ color: 0xffd36b, metalness: .8, roughness: .3, side: T.DoubleSide }), 0, 1.86, 0, elowen);
    elowenAura = add(new T.SphereGeometry(1.1, 16, 12), glow(0xdff0ff, .12, { blending: T.AdditiveBlending }), 0, .95, 0, elowen);
    elowenBeam = createBeam(group, lin(0xffffff), .05);
    // --- Veyr's binding magic ---
    for (let i = 0; i < 3; i++) { const g = add(new T.PlaneGeometry(V.glyph.radius * 2, V.glyph.radius * 2), glyphMat(VIOLET), 0, 0, 0); g.rotation.x = -Math.PI / 2; g.visible = false; glyphPool.push(g); }
    for (let i = 0; i < 6; i++) { const tip = add(new T.ConeGeometry(.14, .7, 5), std(SEAM, { emissive: lin(VIOLET), emissiveIntensity: 1.5 }), 0, 0, 0); tip.geometry.rotateX(Math.PI / 2); tip.visible = false; lanceTips.push(tip);
      const mk = add(new T.PlaneGeometry(.35, 1), glow(VIOLET, 0), 0, 0, 0); mk.geometry.translate(0, .5, 0); mk.visible = false; markPool.push(mk); }
    for (let i = 0; i < V.thrall.max; i++) { // a husk strung up from the wisps: hooded, hollow, two violet eyes
      const g = new T.Group(); g.visible = false; group.add(g);
      add(new T.ConeGeometry(.45, 1.5, 7), std(0x1c1826), 0, .75, 0, g); add(new T.SphereGeometry(.26, 10, 8), std(0x1c1826), 0, 1.6, 0, g);
      for (const k of [-1, 1]) add(new T.SphereGeometry(.05, 6, 5), glow(SEAM), k * .09, 1.63, .22, g);
      add(new T.SphereGeometry(.18, 10, 8), glow(WISP, .6, { blending: T.AdditiveBlending }), 0, 1.0, 0, g); // the person still inside
      thrallPool.push(g); stringBeams.push(createBeam(group, lin(SEAM), .015));
    }
    sweepGlow = add(new T.RingGeometry(1.2, V.sweep.length, 48), glow(VIOLET, 0), 0, 0, 0); sweepGlow.rotation.x = -Math.PI / 2;
    bladeLane = add(new T.PlaneGeometry(V.blade.width, V.blade.length), glow(CRIMSON, 0), 0, 0, 0); bladeLane.geometry.rotateX(-Math.PI / 2); bladeLane.geometry.translate(0, 0, V.blade.length / 2);
    greatBlade = add(new T.BoxGeometry(.5, V.blade.length * .9, .12), glow(0x1a0628, .95, { side: T.FrontSide }), 0, 0, 0); greatBlade.geometry.translate(0, V.blade.length * .45, 0); greatBlade.visible = false;
    // The signature attack: five burning portals around the hero, a chain head from each, two palm sigils over his raised hands.
    for (let i = 0; i < V.chains.count; i++) {
      const pm = createFirePortal(); pm.visible = false; group.add(pm); firePortals.push(pm);
      const head = add(new T.ConeGeometry(.16, .9, 6), std(SEAM, { emissive: lin(VIOLET), emissiveIntensity: 2 }), 0, 0, 0); head.geometry.rotateX(Math.PI / 2); head.visible = false; chainHeads.push(head);
    }
    for (let i = 0; i < 2; i++) { const g = add(new T.PlaneGeometry(1.1, 1.1), glyphMat(SEAM, 1), 0, 0, 0); g.visible = false; palmSigils.push(g); }
    // Wisps, the sunbeam, the sky gate, the book.
    const c = document.createElement('canvas'); c.width = c.height = 32; const g2 = c.getContext('2d'), rg = g2.createRadialGradient(16, 16, 0, 16, 16, 16);
    rg.addColorStop(0, '#fff'); rg.addColorStop(.4, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = rg; g2.fillRect(0, 0, 32, 32);
    wispPos = new Float32Array(80 * 3); const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.BufferAttribute(wispPos, 3));
    wisps = new T.Points(wg, new T.PointsMaterial({ color: lin(WISP), size: .5, map: new T.CanvasTexture(c), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 })); wisps.frustumCulled = false; group.add(wisps);
    sun = add(new T.CylinderGeometry(.5, 1.4, 40, 24, 1, true), glow(0xfff0c8, 0, { blending: T.AdditiveBlending }), 0, 0, 0);
    sunLight = new T.PointLight(lin(0xffe2a8), 0, 18, 1.5); group.add(sunLight);
    rift = createPortal(group); riftState = { rift: 1, riftOpen: .5, closing: 0, riftAt: new T.Vector3(C.x, floor + 16, C.z - 46) };
    book = createGrimoireBook(); book.paint(4); book.group.visible = false; group.add(book.group);
    keyLight = new T.PointLight(lin(VIOLET), 1.6, 70, 1.2); keyLight.position.set(C.x, floor + 14, C.z - 20); group.add(keyLight);
    group.add(new T.HemisphereLight(lin(0x9a86d8), lin(0x120a18), .6));
    bursts = createBursts(group, 160); flash = createFlash(group);
    scene.traverse(o => { if ((o.isHemisphereLight || o.isDirectionalLight) && !group.getObjectById(o.id)) daylight.push([o, o.intensity]); });
  }

  // ---- sound: Web Audio tones, recorded lines where they exist, speech otherwise ----
  function createVoice() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ctx = new AC(), dest = ctx.createGain(); dest.connect(ctx.destination);
    const tone = (type, f0, f1, len, gain, delay = 0) => {
      const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g); g.connect(dest); o.start(t); o.stop(t + len + .02);
    };
    return {
      resume() { dest.gain.value = settings.get('effects'); ctx.resume?.(); },
      rumble() { tone('sine', 44, 26, 3, .8); },
      pulse() { for (let i = 0; i < 4; i++) tone('sine', 55, 50, .5, .6, i * .7); },
      chain() { for (let i = 0; i < 5; i++) tone('square', 1800 + i * 140, 1500, .05, .07, i * .035); }, // rattling links
      clang() { for (const [f, d] of [[900, 0], [1350, .01], [540, .02]]) tone('square', f, f * .96, 1.1, .1, d); tone('sine', 70, 40, .6, .7); },
      crack() { tone('square', 1400, 300, .06, .25); tone('triangle', 180, 60, .18, .3, .01); },
      whoosh(f = 300) { tone('sawtooth', f, f * 3, .25, .12); },
      hit(p = 1) { tone('triangle', 520 * p, 120 * p, .16, .4); },
      prism() { for (const [f, d] of [[1046, 0], [1318, .04], [1568, .08], [2093, .12]]) tone('sine', f, f, .5, .08, d); }, // Refraction's chime
      shatter() { for (let i = 0; i < 6; i++) tone('square', 2200 - i * 260, 400, .3, .06, i * .03); tone('sine', 60, 30, 1.4, .8); },
      chord() { for (const [f, d] of [[262, 0], [330, .15], [392, .3], [523, .45]]) tone('sine', f, f, 3, .12, d); },
      say(who, text) {
        if (recorded.say(text, { next: true }) || !window.speechSynthesis) return;
        const u = new SpeechSynthesisUtterance(text), voices = speechSynthesis.getVoices(), male = !['NERIS', 'SILE'].includes(who);
        u.voice = voices.find(v => male ? /david|guy|mark|george|daniel|male/i.test(v.name) && !/female/i.test(v.name) : /zira|female|samantha|susan/i.test(v.name)) || null;
        u.pitch = who === 'VEYR' ? .5 : who === 'MORCANT' ? .55 : who === 'SILE' ? 1.3 : 1; u.rate = who === 'VEYR' ? .8 : .92; speechSynthesis.speak(u);
      },
    };
  }
  const brokeAt = { t: -1 }, prismBurst = at => SIGIL.forEach((c, i) => bursts.at(at, c, i * .1, 8));
  const TOASTS = {
    blocked: 'BLOCKED +CHARGE', dodged: 'DODGED +CHARGE', warded: 'WARDED +CHARGE', reflect: 'REFRACTED · THE SPEAR FLIES HOME', recoil: 'REFRACTED · HIS CHAIN SNAPS BACK',
    wallStop: 'THE WALL HOLDS +CHARGE', impaled: 'IMPALED ON THE SPIKED WALL', supportHit: 'A SUPPORT CRACKS', supportBroken: 'SUPPORT SHATTERED', armourBreak: 'HIS ARMOUR FALLS · STRIKE HIM',
    deflect: 'HIS ARMOUR HOLDS · BREAK THE SUPPORTS', rushWindup: 'BONE RUSH · RAISE A WALL (4)', lanes: 'BONE LANES · THEN HER SWEEP', sheltered: 'SHELTERED +CHARGE', breather: 'AN OPENING',
    reveal: 'THE PRISM SHOWS THE WAY · STAND IN THE CIRCLE', needPull: 'IN CALM GALE PUSHES · ENTER CHAOS TO PULL', shardSeated: 'SHARD SEATED', inverted: 'SILE’S SHIELD INVERTS · SHE FALLS', siphonCut: 'HER SIPHON IS CUT',
    sileRecovers: 'SHE RISES · PULL AGAIN FROM THE CIRCLE', currentCut: 'THE CURRENT IS CUT · THE WATER SPIRIT RISES', sealOpen: 'HIS SEAL IS BARE', sealCut: 'HIS SEAL IS BROKEN', currentBack: 'THE CURRENT FLOWS AGAIN',
    glyph: 'HIS SIGIL BURNS · MOVE', thralls: 'HE STRINGS UP THE WISPS · CUT THEM FREE', freed: 'A PERSON OF SPADE, FREED +CHARGE', bound: 'BOUND', struggle: 'STRUGGLE', voidCut: 'THE VOID CUTS THE CHAIN', unbound: 'FREE',
    rootReveal: 'CLOVER’S ROOTS TRACE THE TRUE ANCHORS', decoy: 'A DECOY · IT LASHES', anchorBroken: 'TRUE ANCHOR BROKEN', wardDown: 'THE OUTER WARD FALLS', sweepWindup: 'CHAIN SWEEP · JUMP',
    tetherHit: 'THE CHAIN STRAINS', tetherCut: 'CHAIN CUT · ELOWEN SLIPS FREER', allCut: 'HE DRAWS THE HOLLOW INTO A BLADE', greatBlade: 'THE GREAT BLADE', open: 'HE IS OPEN · STRIKE',
    feed: 'THE RIFT DRINKS THE BLOW', chaos: 'CHAOS · REFRACTION SPLITS YOUR SPELLS', calm: 'CALM', noCharge: 'NO CHARGE · BLOCK, WARD, WALL OR FREE A THRALL', cooling: 'THAT SPELL IS STILL COOLING',
    down: 'YOU FALL… WHAT YOU BROKE STAYS BROKEN', fight2: 'THE HOLLOW · CUT THE CROWN’S CHAINS', done: 'THE FOURFOLD ACCORD · RENEWED',
  };
  function handle(events, io) {
    const vp = fight.snapshot().veyr;
    for (const e of events) {
      if (TOASTS[e.type] && !(e.type === 'calm' && e.knocked)) toast(e.type === 'needChaos' ? 'THE ANCHOR HOLDS · ENTER CHAOS (G)' : TOASTS[e.type]);
      const spot = e.x !== undefined ? e : io.player;
      switch (e.type) {
        case 'line': voice?.say(e.who, e.text); break;
        case 'rumble': case 'pages': case 'slamWindup': case 'greatBlade': case 'feed': voice?.rumble(); shake = Math.max(shake, .25); break;
        case 'fight': toast(e.who === 'morcant' ? 'MORCANT RETURNS' : e.who === 'duo' ? 'MORCANT AND SILE' : 'VEYR THE BINDER · THE HOLLOW CROWN'); break;
        case 'spearStrike': voice?.crack(); shake = .3; bursts.at(spot, BONE, 0, 20); break;
        case 'emerge': voice?.rumble(); break;
        case 'gates': case 'spear': case 'lanceFly': voice?.whoosh(e.type === 'spear' ? 420 : 160); if (e.type === 'lanceFly') voice?.chain(); break;
        case 'refract': voice?.prism(); prismBurst({ x: io.player.x, y: io.player.y - .6, z: io.player.z }); break;
        case 'reflect': case 'recoil': voice?.prism(); prismBurst(spot); break;
        case 'blocked': case 'dodged': case 'warded': case 'sheltered': bursts.at(spot, TIDE); voice?.hit(1.4); break;
        case 'playerHit': shake = Math.max(shake, .18); bursts.at(io.player, 0xe0553a); voice?.hit(.6); break;
        case 'supportHit': case 'supportBroken': case 'laneErupt': case 'impaled': case 'wallStop': voice?.crack(); shake = Math.max(shake, .2); bursts.at(spot, BONE, 0, e.type === 'supportBroken' ? 36 : 16); break;
        case 'armourBreak': case 'wardDown': case 'inverted': hud.flash(); voice?.rumble(); break;
        case 'strike': bursts.at(spot, FLAME, 0, 16); voice?.hit(1.1); break;
        case 'deflect': bursts.at(spot, GOLD, 0, 8); break;
        case 'shardPulled': case 'shardSeated': prismBurst(spot); voice?.prism(); break;
        case 'siphonCut': case 'sealCut': case 'anchorBroken': bursts.at(spot, e.type === 'sealCut' ? GOLD : e.type === 'siphonCut' ? CRIMSON : VIOLET, 0, 40); shake = .3; voice?.shatter(); break;
        case 'currentCut': case 'sealOpen': bursts.at(spot, TIDE, .5, 24); voice?.chord(); break;
        case 'thread': voice?.whoosh(800); break;
        case 'laugh': if (!recorded.say('sile-fight/laugh-long', { next: true })) voice?.say('SILE', 'Ha ha ha!'); break;
        case 'throw': shake = .3; voice?.whoosh(200); break;
        case 'throwLand': case 'toHollow': io.teleport?.(e.spot); break;
        case 'claimFlow': case 'marks': voice?.chain(); break;
        case 'veyrDescends': voice?.rumble(); break;
        case 'boneSpike': voice?.whoosh(150); break;
        case 'spikeBound': voice?.chain(); voice?.clang(); shake = .2; break;
        case 'sileCuts': voice?.crack(); break;
        case 'gateBreaks': hud.flash(); voice?.shatter(); shake = .4; break;
        case 'silence': window.speechSynthesis?.cancel(); break;
        case 'glyph': case 'thralls': voice?.chain(); break;
        case 'glyphSnap': voice?.chain(); voice?.crack(); bursts.at(spot, VIOLET, .2, 14); break;
        case 'bound': case 'struggle': voice?.chain(); shake = Math.max(shake, .1); break;
        case 'voidCut': bursts.at(io.player, VIOLET, -.6, 24); voice?.crack(); break;
        case 'freed': bursts.at(spot, WISP, .5, 30); voice?.chord(); break;
        case 'rootReveal': voice?.chord(); break;
        case 'decoy': bursts.at(spot, SEAM, 0, 24); voice?.chain(); break;
        case 'clang': voice?.clang(); shake = .3; bursts.at({ x: vp.x, y: vp.y + 1.4, z: vp.z }, SEAM, 0, 30); toast('THE CROWN’S INNER DEFENSE CATCHES THE BLADE'); break;
        case 'raise': voice?.chain(); voice?.rumble(); break;
        case 'portal': voice?.whoosh(120 + e.index * 40); voice?.chain(); break;
        case 'converge': voice?.pulse(); voice?.chain(); break;
        case 'knocked': voice?.hit(.5); shake = .3; break;
        case 'rise': voice?.rumble(); break;
        case 'flourish': voice?.whoosh(500); shake = .15; bursts.at(io.player, VIOLET, -.4, 30); break;
        case 'impact': voice?.shatter(); shake = .5; hud.flash(); brokeAt.t = 0; bursts.at(io.player, SEAM, -.5, 50); break;
        case 'voidBlade': voice?.clang(); bursts.at(io.player, 0x000000, -.6, 30); bursts.at(io.player, VIOLET, -.6, 30); break;
        case 'tetherHit': bursts.at(spot, SEAM, 0, 14); voice?.chain(); break;
        case 'tetherCut': bursts.at(spot, 0xffffff, 0, 40); shake = .25; voice?.crack(); break;
        case 'sweepWindup': voice?.chain(); break;
        case 'bladeFall': shake = .45; voice?.crack(); break;
        case 'clash': voice?.clang(); shake = .4; break;
        case 'colors': case 'return': voice?.chord(); break;
        case 'fracture': flash.fire({ x: vp.x, y: vp.y + 2.4, z: vp.z }); hud.flash(); window.speechSynthesis?.cancel(); break;
        case 'crownBreak': voice?.shatter(); shake = .35; break;
        case 'turnChains': voice?.chain(); voice?.clang(); shake = .25; break;
        case 'drain': voice?.chord(); voice?.rumble(); break;
        case 'crumble': voice?.shatter(); shake = .3; break;
      }
    }
  }
  function pose(person, key, p, map) {
    if (poses.get(person) === p) return; poses.set(person, p);
    const clip = { walk: 'Walk_Loop', talk: 'Idle_Talking_Loop', cast: 'Spell_Simple_Shoot', open: 'Hit_Knockback', kneel: 'Crouch_Idle_Loop', stomp: 'Spell_Simple_Idle_Loop', leap: 'Jump_ToIdle', flinch: 'Hit_Chest', hurt: 'Hit_Chest', pulled: 'Hit_Chest', fly: 'Spell_Simple_Idle_Loop', ...map }[p] || 'Idle_FoldArms_Loop';
    person.play(clip, .2, ['cast', 'open', 'flinch', 'hurt', 'pulled'].includes(p));
    person.setExpression({ open: 'surprised', pulled: 'hurt', flinch: 'hurt', hurt: 'sad', kneel: 'hurt', cast: 'focus', stomp: 'shout', talk: key === 'sile' ? 'smile' : 'determined' }[p] || 'determined', 1.2);
  }
  // The signature attack's geometry: the hero's chest, the direction to him from Veyr, and five portals around him
  // (front-left, front-right, the flanks, behind) at different heights, all facing him.
  const hand = new T.Vector3(), heroChest = new T.Vector3(), dir = new T.Vector3(), right = new T.Vector3(), portalAt = Array.from({ length: V.chains.count }, () => new T.Vector3());
  const PORTAL_ANGLE = [.85, -.85, 2.0, -2.0, Math.PI], PORTAL_HEIGHT = [3.2, 1.6, 4.4, 2.4, 3.6];
  function chainFrame(s, pp) {
    const v = s.veyr; heroChest.set(pp.x, pp.y - .95, pp.z); // his heart, not his head: every chain converges on it
    dir.set(heroChest.x - v.x, 0, heroChest.z - v.z).normalize(); right.set(dir.z, 0, -dir.x);
    hand.set(v.x, v.y + 2.3, v.z);
    const base = Math.atan2(-dir.x, -dir.z); // from the hero back toward Veyr
    portalAt.forEach((p, i) => p.set(pp.x + Math.sin(base + PORTAL_ANGLE[i]) * 7, pp.y - 2 + PORTAL_HEIGHT[i], pp.z + Math.cos(base + PORTAL_ANGLE[i]) * 7));
  }
  // The fall and the rise: the hero faces the Hollow's centre, where Veyr waits.
  const riseFacing = pp => Math.atan2(C.x - pp.x, C.z - 3 - pp.z);
  const ease = x => x * x * (3 - 2 * x);

  function renderRematch(dt, t, s, pp, camera) {
    const G = rematch.gateAt, m = s.morcant, si = s.sile;
    gateState.rift = s.gateK; gateState.riftOpen = .4 + s.gateK * .3; gatePortal.userData.portal.update(gateState, dt, camera);
    morcant.root.visible = m.shown; if (m.shown) { morcant.root.position.set(m.x, m.y, m.z); morcant.root.rotation.y = m.yaw; pose(morcant, 'morcant', m.pose, {}); morcant.update(dt, { look: look.set(pp.x, pp.y, pp.z), talking: m.pose === 'talk' }); }
    sile.root.visible = si.shown; if (si.shown) { sile.root.position.set(si.x, si.y, si.z); sile.root.rotation.y = si.yaw; pose(sile, 'sile', si.pose, { fly: 'Spell_Simple_Idle_Loop', idle: 'Spell_Simple_Idle_Loop' }); sile.update(dt, { look: look.set(pp.x, pp.y, pp.z), talking: si.pose === 'talk' }); }
    const chest = tmpA.set(m.x, m.y + 2.1, m.z);
    supportMeshes.forEach((v, i) => { const sp = s.supports[i]; v.core.visible = !sp.broken; v.core.rotation.y += dt * 2; v.body.scale.y += ((sp.broken ? .35 : 1) - v.body.scale.y) * Math.min(1, dt * 6); supportBeams[i].set(look.set(sp.x, floor + 3.4, sp.z), chest, s.phase === 'morcant' && !sp.broken ? .5 : 0); });
    mGates.forEach((g, i) => { const gt = s.gates[i]; g.visible = Boolean(gt) && !gt.fired && gt.t > 0; if (g.visible) { g.position.set(gt.x, gt.y, gt.z); g.scale.setScalar(Math.max(.05, gt.k)); g.lookAt(pp); } });
    boneSpears.forEach((b, i) => { const sp = s.spears[i]; b.visible = Boolean(sp); if (sp) { b.position.set(sp.x, sp.y, sp.z); b.lookAt(sp.x + sp.vx, sp.y + sp.vy, sp.z + sp.vz); b.material = sp.back ? b.userData.refracted : b.userData.bone; } });
    rushLane.visible = Boolean(s.rush) && s.rush.k < 1; if (rushLane.visible) { rushLane.position.set(s.rush.x, floor + .04, s.rush.z); rushLane.rotation.y = s.rush.yaw; rushLane.material.opacity = .15 + .4 * s.rush.k * (.7 + .3 * Math.sin(t * 30)); }
    let used = 0;
    lanes.forEach((l, i) => { const ln = s.lanes[i]; l.visible = Boolean(ln) && !ln.erupted; if (ln) { l.position.set(ln.x, floor + .05, ln.z); l.rotation.y = ln.yaw; l.material.opacity = .15 + .5 * ln.k; if (ln.erupted) for (let j = 1; j < 9; j++) { const sp = spikePool[used++]; if (!sp) break; const d = j * 2.4, up = Math.min(1, (ln.t - R.duo.laneWindup) / .12) * (1 - Math.max(0, (ln.t - R.duo.laneWindup - .6) / .4)); sp.visible = up > 0; sp.position.set(ln.x + Math.sin(ln.yaw) * d, floor + 1.3 * up - .2, ln.z + Math.cos(ln.yaw) * d); } } });
    for (; used < spikePool.length; used++) spikePool[used].visible = false;
    sweepRing.visible = Boolean(s.sweep) && s.sweep.r > 0; if (sweepRing.visible) { sweepRing.position.set(s.sweep.x, floor + .25, s.sweep.z); sweepRing.scale.setScalar(s.sweep.r); sweepRing.material.opacity = .9 * (1 - s.sweep.r / R.duo.sweepReach); }
    // Sile's siphon to the gate, the shards, the circle and the Prism route.
    siphonBeam.set(look.set(si.x, si.y + 1.2, si.z), tmpB.set(G.x, floor + 4.6, G.z), s.phase === 'duo' && !s.siphonCut ? .5 : 0);
    s.shards.forEach((sh, i) => { const m2 = shardMeshes[i]; m2.visible = s.phase === 'duo'; m2.position.set(sh.x, floor + 1.2 + Math.sin(t * 2 + i) * .15 - (sh.seated ? .5 : 0), sh.z); m2.rotation.y += dt * (sh.seated ? 4 : 1); routeBeams[i].set(m2.position, look.set(s.circleAt.x, floor + .3, s.circleAt.z), s.revealed && !sh.seated ? .45 : 0); });
    circle.visible = s.phase === 'duo' && (s.revealed || s.shards.some(x => x.seated)) && !s.siphonCut; circle.rotation.y += dt * .5;
    // Morcant's stolen current, the water spirit, his seal.
    currentBeam.set(look.set(rematch.springAt.x, floor + .7, rematch.springAt.z), tmpB.set(m.x, m.y + 1.6, m.z), s.phase === 'duo' && s.current && !s.sealCut ? .55 + .2 * Math.sin(t * 8) : 0);
    spiritBall.visible = s.spirit >= 0; if (spiritBall.visible) { const k = s.spirit, sp = rematch.springAt; spiritBall.position.set(sp.x + (m.x - sp.x) * k, floor + 1 + Math.sin(k * Math.PI) * 4 + (m.y + .6) * k, sp.z + (m.z - sp.z) * k); }
    sealCore.visible = s.sealOpen; if (sealCore.visible) { sealCore.position.set(m.x, m.y + 1.9, m.z + .2); sealCore.rotation.y += dt * 4; sealCore.scale.setScalar(1 + .2 * Math.sin(t * 10)); }
    threadBeam.set(look.set(G.x, floor + 4.6, G.z), tmpB.set(pp.x, pp.y - .9, pp.z), s.thread * .6);
    stuckSpear.visible = s.phase === 'mIntro' && s.time > .4;
    // Veyr claims them: power pours up to the Crown, chains bind both, his chain freezes Morcant's spike.
    const claim = s.phase === 'claim' ? s.time : -1;
    claimBeams.forEach((b, i) => { const who = i ? si : m; b.set(look.set(who.x, who.y + 1.5, who.z), crown.position, claim > .2 && claim < 8 + i * -.8 ? .6 : 0); });
    frozenSpike.visible = claim > 6.4 && claim < 9.5; if (frozenSpike.visible) { const k = Math.min(1, (claim - 6.4) / .8); frozenSpike.position.set(m.x + (fight.perch.x - m.x) * .7 * k, floor + 2.5 + 2 * k, m.z + (fight.perch.z - m.z) * .7 * k); frozenSpike.lookAt(fight.perch.x, fight.perch.y + 1.6, fight.perch.z); }
    return claim;
  }

  const api = {
    fight, rematch, platforms, anchors, group, entry: rematch.entry,
    get active() { return rematch.active || fight.active; }, get cinematic() { return cur().cinematic; }, get targets() { return cur().targets; },
    get respawn() { return cur().respawn; }, get lowest() { return (broken() ? hollowFloor : floor) - 12; },
    get voidForm() { return fight.active && fight.snapshot().voidForm; },
    get bound() { return fight.bound; },
    /** Spells are on the keys (1 2 E 4) during the rematch and Veyr's ward; the void form fights with the blade alone. */
    /** Chaos charge of whichever fight is running (the mana bar mirrors it). */
    get charge() { return cur().snapshot().charge; },
    /** The whole finale has played: the sunbeam has faded in and the inscription been read. */
    get done() { return fight.active && fight.phase === 'done' && fight.snapshot().time > 2.5; },
    get spellsOn() { return rematch.active ? rematch.snapshot().fighting : fight.active && fight.snapshot().spellsOn; },
    get runes() { return cur().runes; },
    get timeScale() { return fight.active ? fight.snapshot().timeScale : 1; },
    /** The hero's pose while a cinematic owns them. */
    heroPose(pp) {
      if (!this.cinematic) return null;
      if (rematch.active) { const s = rematch.snapshot(), w = s.phase === 'mKneel' && s.time > 3.2 ? s.sile : s.morcant; return { facing: Math.atan2(w.x - pp.x, w.z - pp.z) }; }
      const s = fight.snapshot(), v = s.veyr, facing = Math.atan2(v.x - pp.x, v.z - pp.z);
      if (s.phase === 'chainShot' && s.time > S.converge - .2 && s.time < S.end) return { clip: 'block', time: .35, facing, drawn: true }; // the blade comes up as the chains close
      if (s.phase === 'transform') {
        const U = V.rise, t = s.time, f = riseFacing(pp);
        if (t < U.up) return { clip: 'death', time: 2.4, facing: f, drawn: false };                                   // down on the black glass
        if (t < U.stand) return { clip: 'death', time: 2.4 * (1 - ease((t - U.up) / (U.stand - U.up))), facing: f, drawn: t >= U.blade }; // the get-up
        if (t < U.flourish) return { clip: 'combatIdle', time: (t - U.stand) % 1, facing: f, drawn: true };            // standing tall, void blade out
        return { clip: 'slash1', time: Math.min(.42, (t - U.flourish) * .6), facing: f, drawn: true, trail: true };      // the first cut of the void blade
      }
      if (s.phase === 'clashShot' && s.time < 3) return { clip: 'slash3', time: .5 + s.time * .03, facing, drawn: true, trail: true };
      return { facing };
    },
    /** from: 'mIntro' (the whole finale), 'duo', 'claim' (rematch jump-ins), or Veyr's 'intro', 'chainShot', 'hollow', 'clashShot'. */
    begin(from = 'mIntro') {
      build(); hud ||= createArenaHud(document); group.visible = true; voice ||= createVoice(); voice?.resume(); FINALE_VOICES.forEach(k => recorded.preload(k)); haveShot = false; poses.clear(); elowenPose = ''; brokeAt.t = -1; lastCut = -1; nerisOn = false;
      crownPieces.forEach(p => { p.m.position.copy(p.home); p.m.rotation.set(p.rx, 0, 0); p.v.copy(p.v0); }); wedges.forEach(w => { w.g.position.set(C.x, floor, C.z); w.g.rotation.set(0, 0, 0); });
      fight.stop(); rematch.stop();
      if (['mIntro', 'duo', 'claim'].includes(from)) rematch.start(from); else fight.start(from);
      const el = document.querySelector('#bossBar span');
      saved ||= { fog: scene.fog.color.clone(), near: scene.fog.near, far: scene.fog.far, background: scene.background?.isColor ? scene.background.clone() : null, label: el?.textContent };
      scene.fog.near = 40; scene.fog.far = 140; hud.show(true);
    },
    exit() {
      fight.stop(); rematch.stop(); group.visible = false; hud?.show(false); window.speechSynthesis?.cancel(); recorded.stop(); FINALE_VOICES.forEach(k => recorded.release(k));
      for (const [light, base] of daylight) light.intensity = base;
      if (!saved) return;
      scene.fog.color.copy(saved.fog); scene.fog.near = saved.near; scene.fog.far = saved.far; if (saved.background) scene.background.copy(saved.background);
      const el = document.querySelector('#bossBar span'); if (el && saved.label) el.textContent = saved.label; saved = null; label = '';
    },
    skip() { cur().skip(); window.speechSynthesis?.cancel(); recorded.stop(); },
    step(dt, io) {
      if (!this.active) return;
      if (rematch.active) { rematch.update(dt, io); handle(rematch.takeEvents(), io); if (rematch.phase === 'done') { rematch.stop(); fight.start('intro'); } return; } // Veyr takes the Crown: straight into his fight
      fight.update(dt, io); handle(fight.takeEvents(), io);
    },
    render(dt, now, { camera, player }) {
      if (!built || !group.visible) return;
      const rm = rematch.active, s = fight.snapshot(), rs = rm ? rematch.snapshot() : null, v = s.veyr, pp = player.position, slow = dt * s.timeScale, t = now / 1000;
      const name = rm ? (rs.phase === 'morcant' || rs.phase === 'mIntro' || rs.phase === 'mKneel' ? 'MORCANT THE GATEKEEPER' : 'MORCANT & SILE') : 'VEYR THE BINDER · THE HOLLOW CROWN';
      if (name !== label) { label = name; const el = document.querySelector('#bossBar span'); if (el) el.textContent = name; }
      const chaosOn = rm ? rs.chaos : s.chaos;
      const fog = !rm && (s.phase === 'ending' || s.phase === 'done') ? FOG_DAWN : chaosOn ? FOG_CHAOS : !rm && s.platformBroken ? FOG_HOLLOW : FOG;
      scene.fog.color.lerp(fog, Math.min(1, dt * (s.phase === 'ending' ? .6 : 3))); if (scene.background?.isColor) scene.background.copy(scene.fog.color);
      for (const [light, base] of daylight) light.intensity = base * .3;
      chains.begin();
      if (brokeAt.t >= 0) brokeAt.t += dt;
      const isBroken = !rm && s.platformBroken;
      upperGroup.visible = !isBroken || brokeAt.t < 4; hollowGroup.visible = !rm && (s.platformBroken || s.phase === 'chainShot');
      wedges.forEach((w, i) => { if (brokeAt.t < 0) return; const k = brokeAt.t; w.g.position.set(C.x + Math.sin(w.a) * k * 2.2, floor - k * k * (2.5 + i * .3), C.z + Math.cos(w.a) * k * 2.2); w.g.rotation.set(k * w.spin * .6, 0, k * w.spin * .4); });
      fragments.forEach((f, i) => { if (f.hollow && !isBroken) { f.m.visible = false; return; } f.m.visible = true; f.a += f.spin * slow; f.m.position.set(C.x + Math.sin(f.a) * f.r, f.y + Math.sin(t * .4 + i) * .8, C.z + Math.cos(f.a) * f.r); f.m.rotation.set(f.tilt + t * .05, f.a, t * .03 * (i % 3)); });
      gateFrame.visible = rm || false; gatePortal.visible = rm;
      // ---- the rematch ----
      let claim = -1;
      if (rm) claim = renderRematch(dt, t, rs, pp, camera);
      else { morcant.root.visible = sile.root.visible = false; shardMeshes.forEach(x => { x.visible = false; }); circle.visible = spiritBall.visible = sealCore.visible = stuckSpear.visible = frozenSpike.visible = rushLane.visible = sweepRing.visible = false;
        [...mGates, ...boneSpears, ...lanes, ...spikePool].forEach(x => { x.visible = false; }); [siphonBeam, currentBeam, threadBeam, ...claimBeams, ...supportBeams, ...routeBeams].forEach(b => b.set(null, null, 0)); }
      if (claim >= 0) { // binding chains wrap both rulers as Veyr takes their power; the spike hangs bound in the air
        const k = Math.min(1, Math.max(0, (claim - 1.6) / 1.2));
        for (const who of [rs.morcant, rs.sile]) for (let r = 0; r < 3; r++) if (k > r / 3) chains.ring({ x: who.x, y: who.y + .6 + r * .55, z: who.z }, .55 - r * .05, look.set(0, 1, 0), t * (r % 2 ? 2 : -2), .14);
        if (frozenSpike.visible) for (let r = 0; r < 3; r++) chains.ring(frozenSpike.position, .5, look.set(Math.sin(r), 1, Math.cos(r)).normalize(), t * 3 + r, .14);
      }
      // ---- the traveller's spells and Refraction ----
      const sp = rm ? rs.spells : s.spells, chaos = chaosOn;
      lancePool.forEach((l, i) => { const ln = sp.lances[i]; l.visible = Boolean(ln); if (!ln) return; l.position.set(ln.x, ln.y, ln.z); l.lookAt(ln.x + ln.vx, ln.y + ln.vy, ln.z + ln.vz); const c = ln.chaos ? SIGIL[i % 4] : FLAME; l.children[1].material.color.set(c).convertSRGBToLinear(); l.children[2].material.color.copy(l.children[1].material.color); });
      wardMesh.visible = sp.ward > 0; if (wardMesh.visible) { wardMesh.position.set(pp.x, pp.y - .9, pp.z); wardMesh.rotation.y += dt * (sp.wardChaos ? 2 : .3); wardMesh.material.color.set(sp.wardChaos ? 0xeaf4ff : TIDE).convertSRGBToLinear(); wardMesh.material.emissive.set(sp.wardChaos ? SIGIL[Math.floor(t * 6) % 4] : TIDE).convertSRGBToLinear(); }
      const w = sp.walls[0]; wallPool.visible = Boolean(w);
      if (w) { const rise = Math.min(1, (6 - w.t) / .2), sink = Math.min(1, w.t / .4), fl = rm || !isBroken ? floor : hollowFloor; wallPool.position.set(w.x, fl - 2.2 * (1 - rise * sink), w.z); wallPool.rotation.y = w.yaw + Math.PI / 2; wallPool.children.forEach((m2, r) => { m2.position.x = (r - 3) / 6 * (w.half * 2 - .8); m2.children[0].visible = w.spikes; }); }
      galeMesh.visible = Boolean(sp.gale); if (sp.gale) { galeMesh.position.set(sp.gale.x, (rm || !isBroken ? floor : hollowFloor) + .3, sp.gale.z); galeMesh.rotation.y = sp.gale.yaw; const k = sp.gale.t / .45; galeMesh.material.opacity = .6 * (1 - k); galeMesh.scale.setScalar(sp.gale.pull ? 1.4 - k * .9 : .6 + k * 1.2); galeMesh.material.color.set(sp.gale.pull ? SIGIL[Math.floor(t * 8) % 4] : 0xdff6ff).convertSRGBToLinear(); } // Refraction: the pull runs inward, in prism colours
      // ---- Veyr ----
      const veyrOn = !rm || claim > 3;
      const F = V.fate, ct = !rm && s.phase === 'clashShot' ? s.time : -1, gone = ['calm', 'ending', 'done'].includes(s.phase) || ct >= F.ash;
      const bindK = ct >= F.turn ? Math.min(1, (ct - F.turn) / 1.2) : 0, crumble = ct >= F.crumble ? Math.min(1, (ct - F.crumble) / 2) : 0;
      const gateAt = riftState.riftAt;
      if (rm) { const k = Math.min(1, Math.max(0, (claim - 3) / 2.2)); v.x = fight.perch.x; v.z = fight.perch.z; v.y = fight.perch.y + 14 * (1 - k) ** 2; v.yaw = Math.atan2(pp.x - v.x, pp.z - v.z); } // he descends onto the perch
      veyr.root.visible = veyrOn && !gone;
      veyr.root.position.set(v.x, v.y - crumble * .5, v.z); veyr.root.rotation.y = v.yaw;
      veyr.root.scale.set(1.15 * (1 - crumble * .3), 1.15 * (1 - crumble * .85), 1.15 * (1 - crumble * .3)); // he slumps and crumbles inside the chains
      pose(veyr, 'veyr', ct >= F.crumble ? 'kneel' : ct >= F.drain ? 'cast' : ct >= F.turn ? 'hurt' : rm ? (claim > 3.6 && claim < 6 ? 'talk' : 'cast') : s.phase === 'intro' || s.phase === 'monologue' ? 'talk' : v.pose, {});
      veyr.update(slow, { look: ct >= F.drain ? null : look.set(pp.x, pp.y, pp.z), talking: s.phase === 'intro' || s.phase === 'monologue' || (claim > 3.6 && claim < 6) });
      const vr = veyr.root.position, vs = veyr.root.scale.y / 1.15;
      if (veyr.root.visible && bindK <= 0) for (let r = 0; r < 3; r++) chains.ring({ x: vr.x, y: vr.y + (.7 + r * .32) * vs, z: vr.z }, (.75 - r * .08) * vs, look.set(Math.sin(r * 2.1) * .35, 1, Math.cos(r * 2.1) * .35).normalize(), t * (r % 2 ? .9 : -1.2) * s.timeScale, .16 * vs); // his orbiting chain loops
      if (ct >= F.turn && ct < F.ash + 1.5) { // his own chains turn on him: coils from his feet to his shoulders, tightening; slack on the floor once he is ash
        const fall = ct >= F.crumble ? Math.min(1, (ct - F.crumble) / 1.6) : 0;
        for (let r = 0; r < 6; r++) { if (bindK <= r / 6) continue; // coils climb from his feet up
          chains.ring({ x: v.x, y: v.y + (.25 + r * .32) * (1 - fall) + fall * (.06 + r * .03), z: v.z }, (.95 - .5 * bindK) + fall * (.4 + r * .08), look.set(Math.sin(r * 1.7) * .15 * (1 - fall), 1, Math.cos(r * 1.7) * .15 * (1 - fall)).normalize(), r + t * .3 * (1 - fall), .14); }
      }
      // The Hollow drains what he stole: light pours out of him to the four kingdoms.
      drainBeams.forEach((b, i) => b.set(tmpA.set(v.x, v.y + 1.4, v.z), kingdomMeshes[i].position, ct >= F.drain && ct < F.crumble + .8 ? .45 + .25 * Math.sin(t * 9 + i) : 0));
      if (ct >= F.drain && ct < F.crumble && Math.random() < dt * 20) bursts.at({ x: v.x, y: v.y + 1.4, z: v.z }, SIGIL[Math.floor(Math.random() * 4)], 0, 3);
      if (ct >= F.crumble && ct < F.ash + .6 && Math.random() < dt * 40) bursts.at({ x: v.x + (Math.random() - .5) * .8, y: v.y + .3 + Math.random() * 1.6 * (1 - crumble), z: v.z + (Math.random() - .5) * .8 }, Math.random() < .7 ? 0x0a0810 : VIOLET, .2, 4); // black ash
      crown.visible = veyrOn && (!s.crownBroken || s.phase === 'clashShot');
      if (!s.crownBroken) { crown.position.set(vr.x, vr.y + 2.3 * vs + Math.sin(t * 1.5) * .04, vr.z); crown.scale.setScalar(.6 * vs); crown.rotation.y += slow * .5; crown.children[1].material.opacity = s.phase === 'chainShot' && s.time < S.converge ? 1 : .55 + .3 * Math.sin(t * 3); }
      else crownPieces.forEach(p => { p.v.y -= 6 * slow; p.m.position.addScaledVector(p.v, slow); p.m.rotation.x += slow * 4; });
      // The ward: anchors chained to the Crown; Calm stillness lights the true ones with Clover's roots.
      const wardOn = !rm && s.phase === 'ward' || (rm && claim > 5);
      s.anchors.forEach((a, i) => {
        const mm = anchorMeshes[i], live = (wardOn || s.phase === 'intro' || (!rm && !isBroken)) && !a.broken;
        mm.m.visible = mm.pad.visible = live; mm.m.rotation.y += dt * (chaos ? 3 : 1); mm.pad.rotation.z += dt * .4;
        const reveal = !rm && s.revealed && live; mm.root.material.opacity = reveal && a.real ? .9 : 0; mm.root.scale.setScalar(1 + .15 * Math.sin(t * 4));
        mm.m.material.emissiveIntensity = reveal && !a.real ? .4 + .4 * Math.random() : 1.4; // decoys flicker under the roots
        rootBeams[i].set(look.set(pp.x, pp.y - 1.9, pp.z), tmpB.set(a.x, a.y - 1, a.z), reveal && a.real ? .5 : 0);
        if (live) chains.line({ x: a.x, y: a.y + .9, z: a.z }, crown.position, .2);
      });
      // Bound: chains around the traveller.
      if (s.bound) for (let r = 0; r < 3; r++) chains.ring({ x: pp.x, y: pp.y - 1.5 + r * .45, z: pp.z }, .5 + .05 * Math.sin(t * 20 + r), look.set(0, 1, 0), t * (r % 2 ? 3 : -3), .14);
      // Glyphs under you, his chain lances, the marionettes.
      glyphPool.forEach((g, i) => { const gl = s.glyphs[i]; g.visible = Boolean(gl); if (!gl) return; g.position.set(gl.x, gl.y + .06, gl.z); g.rotation.z += dt * (1 + gl.k * 6); g.scale.setScalar(gl.fired ? 1 + (gl.t - V.glyph.windup) * 2 : .3 + .7 * gl.k); g.material.opacity = gl.fired ? Math.max(0, 1 - (gl.t - V.glyph.windup) / .7) : .4 + .6 * gl.k;
        if (gl.fired && gl.t < V.glyph.windup + .5) for (let c = 0; c < 5; c++) { const a = c / 5 * Math.PI * 2 + gl.t, r0 = V.glyph.radius; chains.line({ x: gl.x + Math.sin(a) * r0, y: gl.y, z: gl.z + Math.cos(a) * r0 }, { x: gl.x, y: gl.y + 1.4, z: gl.z }, .16); } });
      lanceTips.forEach((tip, i) => {
        const l = s.lances[i], mk = markPool[i]; tip.visible = Boolean(l) && l.state !== 'mark'; mk.visible = Boolean(l) && l.state === 'mark'; if (!l) return;
        const dx = Math.sin(l.yaw) * Math.cos(l.pitch), dy = Math.sin(l.pitch), dz = Math.cos(l.yaw) * Math.cos(l.pitch);
        if (mk.visible) { mk.position.set(l.x, l.y, l.z); mk.lookAt(l.x + dx, l.y + dy, l.z + dz); mk.rotateX(Math.PI / 2); mk.scale.set(1, V.lance.length * Math.min(1, l.t / V.lance.mark), 1); mk.material.opacity = .25 + .35 * Math.sin(t * 30) ** 2; return; }
        const tp = { x: l.x + dx * l.len, y: l.y + dy * l.len, z: l.z + dz * l.len }; tip.position.set(tp.x, tp.y, tp.z); tip.lookAt(tp.x + dx, tp.y + dy, tp.z + dz); chains.line(l, tp, .2);
      });
      thrallPool.forEach((g, i) => { const th = s.thralls[i]; g.visible = Boolean(th); stringBeams[i].set(g.position, hand, 0); if (!th) return; g.position.set(th.x, th.y + Math.abs(Math.sin(t * 6 + i)) * .1, th.z); g.rotation.set(Math.sin(t * 3 + i) * .12, th.yaw, Math.sin(t * 2.3 + i) * .1);
        hand.set(vr.x, vr.y + 2.2, vr.z); stringBeams[i].set(look.set(th.x, th.y + 1.8, th.z), hand, .7); }); // the strings run to his fingers
      // Hollow: the chain sweep, the Crown's chains, the great blade.
      sweepGlow.visible = Boolean(s.sweep) && s.sweep.k < 1; if (s.sweep) { sweepGlow.position.set(v.x, hollowFloor + .05, v.z); sweepGlow.material.opacity = .3 * s.sweep.k;
        if (s.sweep.k >= 1 || s.sweep.t > V.sweep.windup * .5) for (const a of [s.sweep.angle, s.sweep.angle + Math.PI]) chains.line({ x: v.x + Math.sin(a) * V.sweep.inner, y: hollowFloor + .35, z: v.z + Math.cos(a) * V.sweep.inner }, { x: v.x + Math.sin(a) * V.sweep.length, y: hollowFloor + .35, z: v.z + Math.cos(a) * V.sweep.length }, .3); }
      tetherMeshes.forEach((mm, i) => { const x = s.tethers[i]; mm.visible = !x.cut; mm.rotation.y += dt * 2; mm.scale.x = mm.scale.z = x.hp < V.tether.hits ? .7 + .2 * Math.sin(t * 20) : 1; if (isBroken && !x.cut) chains.line(mm.position, crown.position, x.hp < V.tether.hits ? .18 : .22); });
      bladeLane.visible = greatBlade.visible = Boolean(s.blade);
      if (s.blade) {
        const b = s.blade, fall = Math.min(1, Math.max(0, (b.t - V.blade.windup) / V.blade.active));
        bladeLane.position.set(v.x, hollowFloor + .05, v.z); bladeLane.rotation.y = b.yaw; bladeLane.material.opacity = .15 + .5 * b.k * (.7 + .3 * Math.sin(t * 25));
        greatBlade.position.set(v.x, v.y + 1.6, v.z); greatBlade.rotation.set(0, b.yaw, 0); greatBlade.rotateX(-Math.PI / 2 * fall + .2 * (1 - b.k)); greatBlade.scale.y = .3 + .7 * b.k; greatBlade.updateMatrixWorld();
        chains.helix(greatBlade.localToWorld(tmpA.set(0, 0, 0)), greatBlade.localToWorld(tmpB.set(0, V.blade.length * .9, 0)), .45, t * 3, 7, .24); // chains wound round the Hollow's blade
      }
      // Elowen.
      const cut = s.tethers.filter(x => x.cut).length, free = s.crownBroken ? 1 : 0;
      if (!isBroken) elowen.position.set(gateAt.x, gateAt.y - 2, gateAt.z + 1);
      else if (!free) elowen.position.set(C.x, hollowFloor + 11 - cut * 1.5 + Math.sin(t * 1.3) * .15, C.z - 2);
      else { const ax = pp.x - v.x, az = pp.z - v.z, al = Math.hypot(ax, az) || 1; elowen.position.lerp(look.set(pp.x + ax / al * .6 - az / al * 1.8, hollowFloor + .1, pp.z + az / al * .6 + ax / al * 1.8), Math.min(1, dt * 1.5)); } // freed, she comes down at the traveller's side, out of the line to Veyr
      if (veyrOn && !s.crownBroken) chains.line(crown.position, look.set(elowen.position.x, elowen.position.y + 1, elowen.position.z), .2); elowenBeam.set(null, null, 0);
      { const want = free ? 'Idle_Loop' : 'Hit_Chest'; if (elowenPose !== want) { elowenPose = want; elowenBody.play(want, .4, !free); } // held and straining, then standing free
        elowen.rotation.y = Math.atan2(pp.x - elowen.position.x, pp.z - elowen.position.z); elowenAura.material.opacity = free ? Math.max(0, elowenAura.material.opacity - dt * .5) : .12;
        elowenBody.update(dt, { look: free ? look.set(pp.x, pp.y, pp.z) : null }); }
      // ---- the signature attack: he raises his hands, five portals burn open, every chain converges on the hero ----
      const shot = !rm && s.phase === 'chainShot';
      if (shot) chainFrame(s, pp);
      palmSigils.forEach((g, i) => { g.visible = shot && s.time < S.impact; if (!g.visible) return; const k = Math.min(1, s.time / .8);
        g.position.set(vr.x + (i ? .55 : -.55) * vs, vr.y + (1.9 + .7 * k) * vs, vr.z); g.rotation.set(-Math.PI / 2, 0, t * (i ? 2 : -2) * Math.max(.3, s.timeScale * 4)); g.scale.setScalar(.4 + .6 * k); });
      if (shot && s.time < S.converge) for (let i = 0; i < 2; i++) { const g = palmSigils[i].position; chains.line(g, { x: g.x + (i ? 1.5 : -1.5), y: g.y + 14, z: g.z - 1 }, .18); } // chains climb from his raised hands into the sky
      firePortals.forEach((pm, i) => {
        chainHeads[i].visible = false;
        const open = shot ? Math.min(1, Math.max(0, (s.time - S.portals[i] + .15) / .35)) * (s.time < S.impact + .2 ? 1 : Math.max(0, 1 - (s.time - S.impact - .2) / .4)) : 0;
        pm.visible = open > 0; if (!pm.visible) return;
        pm.position.copy(portalAt[i]); pm.lookAt(heroChest); pm.material.uniforms.uOpen.value = open; pm.material.uniforms.uTime.value += dt * (.4 + s.timeScale * 2);
        const u = s.chainU[i]; if (u <= 0) return;
        const from = portalAt[i], tip = tmpA.copy(from).lerp(heroChest, Math.min(u, .93)); // the heads stop a breath short of him until the impact
        chains.line(from, tip, .2); chainHeads[i].visible = true; chainHeads[i].position.copy(tip); chainHeads[i].lookAt(heroChest);
        if (Math.random() < dt * 6) bursts.at(from, VIOLET, 0, 2); // embers off the burning rim
      });
      if (shot && s.time >= S.impact) for (let r = 0; r < 4; r++) chains.ring({ x: pp.x, y: pp.y - 1.5 + r * .4, z: pp.z }, .42, look.set(Math.sin(r) * .3, 1, Math.cos(r) * .3).normalize(), t * 3 * (r % 2 ? 1 : -1), .13); // they wrap him as he falls
      // Down in the Hollow: the chains slacken and fall off him; black wisps crawl up his arm as the pages open.
      const fallen = !rm && s.phase === 'transform' ? s.time : -1;
      if (fallen >= 0 && fallen < V.rise.up) for (let r = 0; r < 3; r++) { const k = Math.min(1, fallen / 1.4); chains.ring({ x: pp.x, y: hollowFloor + .25 + r * .12 - k * .2, z: pp.z }, .55 + k * (.8 + r * .3), look.set(0, 1, 0), r * .7, .14); }
      if (fallen >= V.rise.pages && fallen < V.rise.stand && Math.random() < dt * 14) bursts.at({ x: pp.x + (Math.random() - .5) * .8, y: hollowFloor + .4 + (fallen > V.rise.up ? 1 : 0), z: pp.z + (Math.random() - .5) * .8 }, Math.random() < .5 ? 0x000000 : VIOLET, 0, 3);
      // The black pages.
      const tr = !rm && s.phase === 'transform' ? s.time : -1; book.group.visible = tr >= V.rise.pages - .3 && tr < V.rise.stand + .6;
      if (book.group.visible) { const U = V.rise, f = riseFacing(pp), d = Math.min(1, Math.max(0, (tr - U.pages + .3) / .6)) * (tr < U.stand ? 1 : Math.max(0, 1 - (tr - U.stand) / .6));
        book.group.position.set(pp.x + Math.cos(f) * .9, hollowFloor + .06 + (tr > U.up ? (tr - U.up) * .5 : 0), pp.z - Math.sin(f) * .9); book.group.rotation.set(-Math.PI / 2 + (tr > U.up ? .6 : 0), 0, -f); book.group.scale.setScalar(Math.max(.001, d));
        book.setOpen(Math.min(1, Math.max(0, (tr - U.pages) / .7)), 0); book.setVoid(Math.min(1, Math.max(0, (tr - U.pages - .3) / 1.2)), dt); } // the black pages lie open by the fallen hand, then rise with him
      // Wisps.
      const wispOn = rm ? 0 : s.phase === 'clashShot' ? Math.min(1, Math.max(0, (s.time - 1.4) / 1.5)) : s.phase === 'calm' ? .6 : s.phase === 'ending' || s.phase === 'done' ? 1 : 0;
      wisps.material.opacity = wispOn;
      if (wispOn > 0) for (let i = 0; i < 80; i++) {
        const k = i / 80, a = k * Math.PI * 2 * 3 + t * .4; let x, y, z;
        if (s.phase === 'clashShot') {
          const gx = gateAt.x + Math.cos(a) * (2 + 9 * k), gy = gateAt.y + Math.sin(a) * (2 + 9 * k), gz = gateAt.z + 2, go = ct >= F.turn ? Math.min(1, (ct - F.turn) / 1.2) : 0;
          const hold = i < 6, ha = hold ? Math.atan2(pp.x - v.x, pp.z - v.z) + Math.PI + [-1.9, -1.15, -.4, .4, 1.15, 1.9][i] : a * .5 + t * .3, hr = hold ? 4.5 : 6 + 3 * k, rise = ct >= F.ash - 1 ? (ct - F.ash + 1) * 2.5 : 0; // holders stand on his far side, clear of the cameras
          const tx = v.x + Math.sin(ha) * hr, ty = v.y + (hold ? 1.3 + Math.sin(t * 2 + i) * .2 : .8 + k * 4) + rise, tz = v.z + Math.cos(ha) * hr;
          x = gx + (tx - gx) * go; y = gy + (ty - gy) * go; z = gz + (tz - gz) * go;
          if (hold && go >= 1 && ct < F.ash) chains.line({ x, y, z }, { x: v.x, y: v.y + (.5 + (i % 3) * .5) * (1 - crumble), z: v.z }, .16); // his people hold the ends
        }
        else { const ring = i % 4, settle = s.phase === 'calm' ? 0 : s.phase === 'done' ? 1 : Math.min(1, s.time / 4), ra = ring * Math.PI / 2 + Math.PI / 4;
          x = pp.x + Math.cos(ra) * 3 * settle + Math.cos(a) * (3 * (1 - settle) + .4); y = pp.y + .6 + Math.sin(t + i) * .3 + k * 2 * (1 - settle); z = pp.z + Math.sin(ra) * 3 * settle + Math.sin(a) * (3 * (1 - settle) + .4); }
        wispPos[i * 3] = x; wispPos[i * 3 + 1] = y; wispPos[i * 3 + 2] = z;
      }
      wisps.geometry.attributes.position.needsUpdate = wispOn > 0;
      riftState.riftAt.set(C.x, isBroken ? hollowFloor + 22 : floor + 16, C.z - (isBroken ? 20 : 46));
      const end = !rm && s.phase === 'ending' ? Math.min(1, s.time / 3.5) : !rm && s.phase === 'done' ? 1 : 0;
      riftState.rift = Math.max(0, 1 - end); riftState.riftOpen = .5 + s.feed * 1.2 + (s.phase === 'clashShot' ? .6 : 0); riftState.closing = end > 0 ? .3 : 0;
      rift.update(riftState, dt, camera);
      neris.root.visible = !rm && ['calm', 'ending', 'done'].includes(s.phase);
      if (neris.root.visible) { neris.root.position.set(pp.x + 2.2, s.floor, pp.z + 1.4); neris.root.rotation.y = Math.atan2(pp.x - neris.root.position.x, pp.z - neris.root.position.z); if (!nerisOn) { nerisOn = true; neris.play('Idle_FoldArms_Loop', .3); } neris.update(dt, { look: look.set(pp.x, pp.y, pp.z), talking: Boolean(s.subtitle && s.subtitle.who === 'NERIS') }); }
      const beam = !rm && s.phase === 'ending' ? Math.min(1, Math.max(0, (s.time - 4) / 1.5)) : !rm && s.phase === 'done' ? 1 : 0, nx = neris.root.position.x, nz = neris.root.position.z;
      sun.visible = beam > 0; sun.material.opacity = .3 * beam; sun.position.set(nx, s.floor + 20, nz); sunLight.position.set(nx, s.floor + 3, nz); sunLight.intensity = 1.8 * beam;
      keyLight.intensity = 1.6 * (1 - beam * .6); keyLight.position.set(C.x, (isBroken ? hollowFloor : floor) + 14, C.z - 10);
      chains.material.emissive.set(chaos ? CRIMSON : VIOLET).convertSRGBToLinear(); chains.end();
      bursts.update(dt); flash.update(dt); hud.update(rm ? rs : s);
    },
    /** Cutscene cameras. Returns the camera's distance to the player when it drove it, else null. */
    shot(camera, dt, player) {
      if (!this.cinematic) { haveShot = false; if (baseFov !== null && camera.fov !== baseFov) { camera.fov = baseFov; camera.updateProjectionMatrix(); } return null; }
      baseFov ??= camera.fov;
      const rm = rematch.active, s = rm ? rematch.snapshot() : fight.snapshot(), t = s.time, pp = player.position, pos = new T.Vector3(), aim = new T.Vector3();
      const v = rm ? { x: fight.perch.x, y: fight.perch.y, z: fight.perch.z } : s.veyr;
      const toHero = new T.Vector3(pp.x - v.x, 0, pp.z - v.z).normalize(), side = new T.Vector3(toHero.z, 0, -toHero.x);
      let fov = baseFov, shotId = 0;
      const face = (who, d = 2.6, h = 1.8, off = .7, tilt = 0) => { const f = new T.Vector3(pp.x - who.x, 0, pp.z - who.z).normalize(), sd = new T.Vector3(f.z, 0, -f.x); pos.set(who.x, who.y + h - tilt, who.z).addScaledVector(f, d).addScaledVector(sd, off); aim.set(who.x, who.y + h, who.z); };
      if (rm) {
        const m = s.morcant, si = s.sile, G = rematch.gateAt;
        if (s.phase === 'mIntro') {
          if (t < 1.2) { shotId = 20; pos.set(pp.x + 1.2, pp.y + .6, pp.z + 3.2); aim.set(C.x, floor + 1, C.z + 5.5); }
          else if (t < 3) { shotId = 21; pos.set(C.x + 1, floor + 1.4, G.z + 3); aim.set(G.x, floor + 4.2, G.z); }
          else if (t < 5.4) { shotId = 22; pos.set(m.x + 4.5, floor + 1.2, m.z + 3); aim.set(m.x, m.y + 2, m.z); }
          else { shotId = 23; face(m, 3.2, 2.3, .9); fov = baseFov - 8; }
        } else if (s.phase === 'mKneel') {
          if (t < 2.2) { shotId = 24; pos.set(m.x + 3, floor + 1.1, m.z - 3.5); aim.set((m.x + pp.x) / 2, floor + 1.4, (m.z + pp.z) / 2); }
          else if (t < 3.2) { shotId = 25; pos.set(pp.x + 1.4, pp.y - .5, pp.z + 1.2); aim.set(pp.x, pp.y - .9, pp.z); fov = baseFov - 12; }
          else if (t < 6.6) { shotId = 26; face(si, 2.8, 1.5, -.6); }
          else { shotId = 27; pos.set(C.x + 8, floor + 7, C.z + 10); aim.set(C.x, floor + 1, C.z); }
        } else { // claim
          if (t < 3) { shotId = 28; pos.set(C.x + 2, floor + .6, C.z + 8); aim.set(C.x, floor + 5 + t, fight.perch.z); }
          else if (t < 6.4) { shotId = 29; const vv = { x: fight.perch.x, y: veyr.root.position.y, z: fight.perch.z }; pos.set(vv.x + 1.2, floor + 2.2, vv.z + 6.5); aim.set(vv.x, vv.y + 1.9, vv.z); fov = baseFov - 10; } // below the perch, looking up past the thrones
          else if (t < 8) { shotId = 30; pos.copy(frozenSpike.position).add(look.set(3, .5, 2)); aim.copy(frozenSpike.position); }
          else if (t < 9.2) { shotId = 31; pos.set(C.x, floor + 6, C.z + 14); aim.set(C.x - 4, floor + 2, C.z - 2); }
          else { shotId = 32; pos.set(v.x + 1.5, floor + .8, v.z + 6); aim.set(v.x, v.y + 2.2, v.z); fov = baseFov - 6; }
        }
      } else if (s.phase === 'intro') {
        if (t < 3.2) { shotId = 1; pos.set(pp.x + 1.6, pp.y + .9, pp.z + 3.6); aim.set(v.x, v.y + 2.5 + t * .6, v.z); }
        else { shotId = 2; pos.copy(v).addScaledVector(toHero, 3).addScaledVector(side, .9); pos.y = v.y + 1.7; aim.set(v.x, v.y + 1.85, v.z); fov = baseFov - 8; }
      } else if (s.phase === 'monologue') { // his face, the chains that orbit him, the traveller listening, his face again
        if (t < 4.6) { shotId = 60; const a = t * .08; pos.copy(v).addScaledVector(toHero, 2.6 * Math.cos(a)).addScaledVector(side, .7 + 2.6 * Math.sin(a)); pos.y = v.y + 1.8; aim.set(v.x, v.y + 1.85, v.z); fov = baseFov - 6; }
        else if (t < 7) { shotId = 61; const a = (t - 4.6) * .35; pos.copy(v).addScaledVector(toHero, 1.7 * Math.cos(a)).addScaledVector(side, -1.7 * Math.sin(a) - .4); pos.y = v.y + 1.1; aim.set(v.x, v.y + 1.3, v.z); } // close on the orbiting chains
        else if (t < 9.4) { shotId = 62; pos.set(pp.x, pp.y + .25, pp.z).addScaledVector(toHero, 1.8).addScaledVector(side, .7); aim.set(v.x, v.y + 1.8, v.z); } // over the traveller's shoulder, up at him
        else { shotId = 63; const k = (t - 9.4) / 2.1; pos.copy(v).addScaledVector(toHero, 3.4 - k * .9); pos.y = v.y + .7; aim.set(v.x, v.y + 2, v.z); fov = baseFov - 8; } // low, pushing in
      } else if (s.phase === 'chainShot') {
        chainFrame(s, pp); const P = S.portals, n = P.length;
        if (t < P[0]) { shotId = 3; pos.set(v.x, v.y + .6, v.z).addScaledVector(dir, 2.6).addScaledVector(right, -.8); aim.set(v.x, v.y + 2.6 + t * .5, v.z); fov = baseFov - 6; } // low, looking up: his hands rise
        else if (t < S.converge) { // one cut per portal: beside its burning rim, the hero far beyond, the chain head creeping out
          const i = Math.min(n - 1, Math.floor((t - P[0]) / V.chains.portal)), k = (t - P[i]) / V.chains.portal, p = portalAt[i];
          const out = tmpA.subVectors(p, heroChest).normalize(), sd = tmpB.set(out.z, 0, -out.x);
          shotId = 40 + i; pos.copy(p).addScaledVector(out, 2.4 - k * .5).addScaledVector(sd, i % 2 ? 1.4 : -1.4); pos.y += .4; aim.copy(p).lerp(heroChest, .3);
        } else if (t < S.hold) { shotId = 5; const k = (t - S.converge) / V.chains.converge, a = Math.atan2(right.x, right.z) + k * 1.3; pos.set(pp.x + Math.sin(a) * 5, pp.y + .4, pp.z + Math.cos(a) * 5); aim.copy(heroChest); } // orbit: every chain closing at once
        else if (t < S.impact) { shotId = 7; pos.copy(heroChest).addScaledVector(right, 1.7).addScaledVector(dir, -.4); pos.y += .3; aim.copy(heroChest).setY(heroChest.y + .45); fov = baseFov - 12; } // held: the heads a breath from his face
        else { shotId = 8; pos.copy(heroChest).addScaledVector(right, 10).addScaledVector(dir, -5); pos.y = floor + 6; aim.set(pp.x, floor - 3 - (t - S.impact) * 6, pp.z); }
      } else if (s.phase === 'transform') { // the fall and the rise
        const U = V.rise, f = riseFacing(pp), fx = Math.sin(f), fz = Math.cos(f), rx = Math.cos(f), rz = -Math.sin(f), fl = hollowFloor;
        if (t < U.pages) { shotId = 50; pos.set(pp.x + .5, fl + 4.2 + t * .5, pp.z + .4); aim.set(pp.x, fl + .3, pp.z); }                                  // from above: down on the black glass, the chains slackening
        else if (t < U.up) { shotId = 51; pos.set(pp.x + rx * 2.2 - fx * .6, fl + .45, pp.z + rz * 2.2 - fz * .6); aim.set(pp.x + rx * .7, fl + .2, pp.z + rz * .7); } // low by his hand: the pages turn black
        else if (t < U.stand) { shotId = 52; pos.set(pp.x + rx * 3 + fx * .8, fl + .6, pp.z + rz * 3 + fz * .8); aim.set(pp.x, fl + .9 + (t - U.up) * .6, pp.z); } // side-on: he gets up
        else if (t < U.flourish) { shotId = 53; const k = (t - U.stand) / (U.flourish - U.stand), d = 2.8 - k * .7; pos.set(pp.x + fx * d + rx * .5, fl + .8, pp.z + fz * d + rz * .5); aim.set(pp.x, pp.y - .35, pp.z); fov = baseFov - 8; } // the anime hero shot: low, looking up, pushing in
        else { shotId = 54; pos.set(pp.x - fx * 3 + rx * .6, pp.y + .4, pp.z - fz * 3 + rz * .6); aim.set(pp.x + fx * 6, pp.y - .6, pp.z + fz * 6); }      // behind him: the Hollow and Veyr ahead
      }
      else if (s.phase === 'clashShot') {
        if (t < 1.5) { shotId = 10; pos.set(pp.x, pp.y - .4, pp.z).addScaledVector(side, 2.2).addScaledVector(toHero, -.6); aim.set((pp.x + v.x) / 2, pp.y - .4, (pp.z + v.z) / 2); fov = baseFov - 10; }
        else if (t < 3) { shotId = 11; pos.copy(v).addScaledVector(toHero, 2.4).addScaledVector(side, -.6); pos.y = v.y + 1.8; aim.set(v.x, v.y + 1.9, v.z); }
        else if (t < V.fate.turn) { shotId = 12; pos.set(v.x, v.y + 2.6, v.z).addScaledVector(side, 3.5).addScaledVector(toHero, 2); aim.set(v.x, v.y + 2.3, v.z); } // the Crown breaks
        else if (t < V.fate.drain) { shotId = 70; const a = Math.atan2(toHero.x, toHero.z) + .9 + (t - V.fate.turn) * .25; pos.set(v.x + Math.sin(a) * 7, v.y + 2.4, v.z + Math.cos(a) * 7); aim.set(v.x, v.y + 1.3, v.z); } // his chains turn on him; his people take the ends
        else if (t < V.fate.crumble) { shotId = 71; const d = 3.4 + (t - V.fate.drain) * .7; pos.copy(v).addScaledVector(toHero, d).addScaledVector(side, 1.2); pos.y = v.y + .5; aim.set(v.x, v.y + 1.7, v.z); } // low, pulling back: the light pours out of him
        else if (t < V.fate.crumble + 1.4) { shotId = 72; pos.copy(v).addScaledVector(toHero, 3).addScaledVector(side, .5); pos.y = v.y + 2.1; aim.set(v.x, v.y + 1.3, v.z); fov = baseFov - 8; } // his face: 'Nothing… leaves… me…'
        else { shotId = 73; pos.copy(v).addScaledVector(toHero, 6).addScaledVector(side, 2); pos.y = v.y + 2; aim.set(v.x, v.y + .8, v.z); } // the ash rises, the chains lie empty
      } else { shotId = t < 4 ? 14 : 15;
        if (t < 4) { const a = t * .25; pos.set(pp.x + Math.sin(a) * 7, pp.y + 2, pp.z + Math.cos(a) * 7); aim.set(pp.x, pp.y - .5, pp.z); }
        else { pos.set(pp.x - 2.5, pp.y - 1, pp.z + 3.4); aim.set(pp.x + 1.6, pp.y + .4, pp.z + 1.2); }
      }
      if (Math.abs(camera.fov - fov) > .01) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
      const cut = !haveShot || shotId !== lastCut; lastCut = shotId;
      const tight = !rm && s.phase === 'chainShot' && shotId >= 5 && shotId <= 7;
      if (cut) { camPos.copy(pos); camLook.copy(aim); haveShot = true; }
      else { camPos.lerp(pos, tight ? 1 - Math.exp(-14 * dt) : 1 - Math.exp(-3 * dt)); camLook.lerp(aim, tight ? 1 - Math.exp(-16 * dt) : 1 - Math.exp(-6 * dt)); }
      camera.position.copy(camPos); camera.lookAt(camLook); api.applyShake(camera, dt);
      return camera.position.distanceTo(pp);
    },
    applyShake(camera, dt) { if (shake > 0) { camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; shake = Math.max(0, shake - dt * .8); } },
  };
  return api;
}

/** The void blade (§6): the sigil-blade gone black, with a violet edge glow. */
export function createVoidBlade() {
  const b = createSigilBlade();
  b.traverse(o => { if (!o.material) return; o.material = o.material.clone(); o.material.color?.setHex(0x0a0810); if (o.material.emissive) { o.material.emissive.set(lin(VIOLET)); o.material.emissiveIntensity = .9; } });
  return b;
}
