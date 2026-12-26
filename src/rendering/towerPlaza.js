// The Grimoire Tower's plaza: a five-leaf clover crest set in the paving (its black fifth leaf smoulders in
// chaos), banners of the four kingdoms, lamp posts along the three trails, a stone arch before the tower and
// green-gold motes rising around its base.
// Everything stands clear of the paths, benches, planters, signs and NPC spots; `colliders` keeps the
// player, NPCs and scattered props off each piece.
import { createSoftDot } from './fx.js';
import { createMason, masonryMaterial, PAINT } from './masonry.js';
import { SHRINE } from '../models/quest.js';
import { PLAZA_ROUTES } from '../models/plaza.js';
import { spadeOutline } from '../models/spade.js';
import { signMaterial } from './signs.js';

const GOLD = 0xd8b45a;
const MOTES = 90;
// Four kingdoms around the plaza, off every trail. torn: Spade's banner until its settlement is free.
const BANNERS = [
  { suit: 'clover', x: -10.5, z: 2.5, cloth: '#2f6b3a', mark: '#f1dc9a' },
  { suit: 'heart', x: 10.5, z: 2.5, cloth: '#8c2440', mark: '#ffd6dc' },
  { suit: 'diamond', x: -6, z: 9.5, cloth: '#1f5f6e', mark: '#f6e6a6' },
  { suit: 'spade', x: 6.5, z: -9, cloth: '#2e2448', mark: '#d9c8ff' },
];
const ARCH = { z: -6.3, half: 1.9, height: 4.6 }; // between spawn and the tower's door
const CLOTH_OFFSET = .2; // each banner hangs this far in front of / behind the post (radius .11 at its foot)

// A leaf: a heart whose point sits at the origin and whose lobes reach along +y (size s).
function leafShape(s) {
  const h = new THREE.Shape(); h.moveTo(0, 0);
  h.bezierCurveTo(-.15 * s, .35 * s, -.55 * s, .55 * s, -.45 * s, .85 * s);
  h.bezierCurveTo(-.38 * s, 1.05 * s, -.1 * s, 1.08 * s, 0, .9 * s);
  h.bezierCurveTo(.1 * s, 1.08 * s, .38 * s, 1.05 * s, .45 * s, .85 * s);
  h.bezierCurveTo(.55 * s, .55 * s, .15 * s, .35 * s, 0, 0);
  return h;
}
// Canvas suit marks for the banners, centred at (cx, cy), about `size` tall.
function drawSuit(ctx, suit, cx, cy, size) {
  ctx.save(); ctx.translate(cx, cy); ctx.beginPath();
  const s = size / 2;
  if (suit === 'heart') {
    ctx.moveTo(0, s); ctx.bezierCurveTo(-1.6 * s, -.1 * s, -.7 * s, -1.1 * s, 0, -.45 * s);
    ctx.bezierCurveTo(.7 * s, -1.1 * s, 1.6 * s, -.1 * s, 0, s);
  } else if (suit === 'diamond') {
    ctx.moveTo(0, -s); ctx.lineTo(.7 * s, 0); ctx.lineTo(0, s); ctx.lineTo(-.7 * s, 0); ctx.closePath();
  } else if (suit === 'spade') {
    const k = s / 3.8; // spadeOutline is about 7.6 tall, tip at +y
    spadeOutline().getPoints(10).forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x * k, -p.y * k));
  } else { // clover: three leaves and a stem
    for (const a of [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6]) {
      const lx = Math.cos(a) * .48 * s, ly = Math.sin(a) * .48 * s;
      ctx.moveTo(lx + .42 * s, ly); ctx.arc(lx, ly, .42 * s, 0, Math.PI * 2);
    }
    ctx.rect(-.07 * s, .2 * s, .14 * s, .8 * s);
  }
  ctx.fill(); ctx.restore();
}

// ground(x, z): the drawn terrain. spadeFree(): the border settlement is free (Spade's banner is mended).
// occupied(x, z): something already stands there (a sign, a landmark); lamps skip those spots.
export function createTowerPlaza({ scene, ground, spadeFree = () => false, occupied = () => false }) {
  const root = new THREE.Group(); root.name = 'Grimoire Tower plaza dressing'; scene.add(root);
  const colliders = [], grounded = []; // grounded: [object, x, z, lift], re-seated when the terrain changes
  const gold = new THREE.MeshStandardMaterial({ color: GOLD, roughness: .35, metalness: .7, emissive: 0x3a2a08 });
  const place = (object, x, z, lift = 0) => { object.position.set(x, ground(x, z) + lift, z); grounded.push([object, x, z, lift]); root.add(object); return object; };

  // 1. Five-leaf clover crest in the plaza floor, around the spawn point. Four leaves in green and gold;
  // the fifth, pointing at the tower, is black, and its rim smoulders brighter as the world turns chaotic.
  const crest = new THREE.Group();
  const decal = color => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const fill = Object.assign(decal(0x5f9e4f), { opacity: .5 }), rim = Object.assign(decal(GOLD), { opacity: .85 });
  const darkFill = Object.assign(decal(0x0d0a10), { opacity: .7 }), darkRim = Object.assign(decal(0x7a2b5a), { opacity: .3 });
  for (const m of [rim, darkRim]) m.polygonOffsetFactor = m.polygonOffsetUnits = -2; // rims sit under their leaves
  const leafFill = new THREE.ShapeGeometry(leafShape(2.15), 12), leafRim = new THREE.ShapeGeometry(leafShape(2.36), 12);
  for (let i = 0; i < 5; i++) { // turn 0 points the leaf toward -z, the tower
    const dark = i === 0, turn = i * Math.PI * 2 / 5;
    for (const [geometry, material, y] of [[leafRim, dark ? darkRim : rim, .045], [leafFill, dark ? darkFill : fill, .055]]) {
      const leaf = new THREE.Mesh(geometry, material); leaf.rotation.set(-Math.PI / 2, 0, turn); leaf.position.y = y; crest.add(leaf);
    }
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.15, 3.35, 48), rim); ring.rotation.x = -Math.PI / 2; ring.position.y = .05; crest.add(ring);
  place(crest, 0, 0, 0);

  // 2. Banners of the four kingdoms on tall poles; the cloth sways (vertices moved each frame).
  const poles = createMason({ seed: 5 }); // post, foot, arm, both cloth bars and the finial in one mesh
  poles.box(0, 0, 0, .62, .3, .62, PAINT.stoneDark, .85); poles.box(0, .3, 0, .42, .22, .42, PAINT.stone, .7);
  poles.band(0, 6.2, .11, .08, 8, PAINT.iron); for (const y of [1.6, 3.4]) poles.band(y, y + .1, .14, .14, 8, PAINT.gold);
  poles.box(0, 5.82, 0, .08, .08, 2 * CLOTH_OFFSET + .1, PAINT.iron);
  for (const face of [1, -1]) { poles.box(0, 5.77, face * CLOTH_OFFSET, 1.7, .07, .07, PAINT.iron); for (const x of [-.88, .88]) poles.box(x, 5.74, face * CLOTH_OFFSET, .1, .13, .13, PAINT.gold); }
  poles.band(6.15, 6.4, .02, .17, 6, PAINT.gold); poles.band(6.4, 6.75, .17, .01, 6, PAINT.gold);
  const poleGeometry = poles.geometry();
  const banners = BANNERS.map((b, i) => {
    const pole = new THREE.Group();
    const solid = new THREE.Mesh(poleGeometry, masonryMaterial()); solid.castShadow = true; pole.add(solid);
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 512;
    const texture = new THREE.CanvasTexture(canvas); texture.encoding = THREE.sRGBEncoding;
    const geometry = new THREE.PlaneGeometry(1.5, 3, 1, 10).translate(0, -1.5, 0);
    const material = new THREE.MeshStandardMaterial({ map: texture, alphaTest: .5, roughness: .95 });
    for (const face of [1, -1]) { // front and back, each on its own bar, clear of the post
      const cloth = new THREE.Mesh(geometry, material); cloth.position.set(0, 5.75, face * CLOTH_OFFSET); cloth.rotation.y = face > 0 ? 0 : Math.PI; pole.add(cloth);
    }
    pole.rotation.y = Math.atan2(-b.x, -b.z); // the front cloth faces the plaza's centre
    place(pole, b.x, b.z);
    colliders.push({ x: b.x, z: b.z, radius: .3 });
    const banner = { ...b, canvas, texture, geometry, rest: geometry.attributes.position.array.slice(), phase: i * 1.9, torn: null };
    drawBanner(banner, b.suit === 'spade');
    return banner;
  });
  function drawBanner(b, torn) {
    if (b.torn === torn) return;
    b.torn = torn;
    const ctx = b.canvas.getContext('2d'); ctx.clearRect(0, 0, 256, 512);
    ctx.fillStyle = b.cloth; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(256, 0);
    if (torn) { // ragged, shortened hem: the Triad's hold on Spade
      ctx.lineTo(256, 300); [[220, 360], [190, 310], [150, 390], [110, 330], [70, 370], [40, 320], [0, 350]].forEach(([x, y]) => ctx.lineTo(x, y));
    } else { ctx.lineTo(256, 440); ctx.lineTo(128, 512); ctx.lineTo(0, 440); } // swallowtail point
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d8b45a'; ctx.lineWidth = 10; ctx.strokeRect(14, 14, 228, torn ? 250 : 380);
    ctx.fillStyle = b.mark; drawSuit(ctx, b.suit, 128, 180, 150);
    b.texture.needsUpdate = true;
  }

  // 3. Lamp posts every 8 m along the trails to the Falls and the Ridge (beside the paving) and the
  // north road to Clover, behind the tower. Each lamp glows by itself: no extra scene lights.
  // All lamps are three draws (iron, flames, halos), however many there are.
  const post = createMason({ seed: 9 }), flames = createMason({ seed: 2 });
  post.box(0, 0, 0, .5, .22, .5, PAINT.stoneDark, .85); post.box(0, .22, 0, .3, .3, .3, PAINT.iron, .6); post.band(.4, 2.6, .075, .055, 6, PAINT.iron);
  post.band(2.5, 2.62, .06, .17, 6, PAINT.iron); post.box(0, 2.62, 0, .34, .05, .34, PAINT.iron);
  for (const [x, z] of [[-.14, -.14], [.14, -.14], [.14, .14], [-.14, .14]]) post.box(x, 2.67, z, .035, .46, .035, PAINT.iron);
  post.box(0, 3.13, 0, .46, .22, .46, PAINT.iron, .25); post.band(3.33, 3.5, .05, .01, 5, PAINT.gold);
  flames.box(0, 2.69, 0, .22, .42, .22, [1, .5, .12], .9, 1.5);
  const lampSpots = [];
  for (const route of PLAZA_ROUTES.slice(1)) { // [0] is the short walk to the tower door
    let carry = 4;
    for (let i = 1; i < route.length && lampSpots.length < 14; i++) {
      const [ax, az] = route[i - 1], [bx, bz] = route[i], length = Math.hypot(bx - ax, bz - az);
      for (let d = carry; d < length; d += 8) {
        const t = d / length, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (Math.hypot(x, z) < 10) continue; // the plaza itself already has its crest and banners
        lampSpots.push([x + (bz - az) / length * 1.9, z - (bx - ax) / length * 1.9]); // 1.9 m to the trail's right
      }
      carry = (carry - length) % 8; if (carry < 0) carry += 8;
    }
  }
  for (let z = -22; z >= -62; z -= 10) lampSpots.push([9.5, z]); // north road, east of the Clover signs (x 5) and the Lantern Guard (7, -42)
  const lampsAt = lampSpots.filter(([x, z]) => !occupied(x, z));
  const lampPosts = new THREE.InstancedMesh(post.geometry(), masonryMaterial(), lampsAt.length), lampFlames = new THREE.InstancedMesh(flames.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), lampsAt.length);
  const haloGeometry = new THREE.BufferGeometry(); haloGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(lampsAt.length * 3), 3));
  const halo = new THREE.PointsMaterial({ color: 0xffb85a, map: createSoftDot(), size: 2.4, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false });
  const halos = new THREE.Points(haloGeometry, halo);
  for (const o of [lampPosts, lampFlames, halos]) { o.frustumCulled = false; root.add(o); } // spread along the trails: one bound would cover them all anyway
  lampPosts.castShadow = true;
  for (const [x, z] of lampsAt) colliders.push({ x, z, radius: .25 });
  const spot = new THREE.Matrix4();
  function seatLamps() {
    lampsAt.forEach(([x, z], i) => { const y = ground(x, z); spot.makeTranslation(x, y, z); lampPosts.setMatrixAt(i, spot); lampFlames.setMatrixAt(i, spot); haloGeometry.attributes.position.setXYZ(i, x, y + 2.9, z); });
    lampPosts.instanceMatrix.needsUpdate = lampFlames.instanceMatrix.needsUpdate = haloGeometry.attributes.position.needsUpdate = true;
  }
  seatLamps();

  // 4. Stone arch before the tower: two pillars, a lintel carved GRIMOIRE TOWER, a gold clover crest.
  const arch = new THREE.Group();
  const masons = createMason({ seed: 21, tint: (x, y, z, c) => { const wet = Math.max(0, 1 - y / 1.3) * .4; for (let i = 0; i < 3; i++) c[i] += (PAINT.moss[i] * .8 - c[i]) * wet; } });
  for (const side of [-1, 1]) {
    const x = side * ARCH.half;
    masons.box(x, 0, 0, 1.05, .28, 1.05, PAINT.stoneDark, .95); masons.box(x, .28, 0, .9, .2, .9, PAINT.trim, .9);
    for (let k = 0; k < 8; k++) masons.box(x, .48 + k * .47, 0, k % 2 ? .66 : .74, .45, k % 2 ? .74 : .66, k % 3 ? PAINT.stone : PAINT.stoneDark, .985);
    masons.box(x, ARCH.height - .36, 0, .8, .16, .8, PAINT.trim); masons.box(x, ARCH.height - .2, 0, .8, .2, .8, PAINT.trim, 1.2);
    masons.at(x, 0, 0, 0, () => masons.ivy(s => [side * .5 + Math.sin(s * 8) * .3, .3 + s * 3.6, .42], 44, .3, .13));
    colliders.push({ x, z: ARCH.z, radius: .5 });
  }
  for (let k = 0; k < 7; k++) masons.box((k - 3) * .7, ARCH.height, 0, .68, .74, .82, k % 2 ? PAINT.stone : PAINT.stoneDark, 1);
  masons.box(0, ARCH.height + .74, 0, 5.2, .16, 1, PAINT.trim); for (const x of [-2.2, 2.2]) masons.box(x, ARCH.height + .9, 0, .5, .5, .5, PAINT.trim, .1);
  const archStone = new THREE.Mesh(masons.geometry(), masonryMaterial()); archStone.castShadow = archStone.receiveShadow = true; arch.add(archStone);
  const plaqueFace = signMaterial('tower', ['Grimoire Tower'], ARCH.half * 2 + .6, .7);
  for (const side of [-1, 1]) { // carved on both faces
    const face = new THREE.Mesh(new THREE.PlaneGeometry(ARCH.half * 2 + .6, .7), plaqueFace);
    face.position.set(0, ARCH.height + .37, side * .43); face.rotation.y = side > 0 ? 0 : Math.PI; arch.add(face);
  }
  const crestTop = new THREE.Group();
  const leafSolid = new THREE.ExtrudeGeometry(leafShape(.55), { depth: .1, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -.05);
  for (const turn of [0, Math.PI * 2 / 3, -Math.PI * 2 / 3]) { const leaf = new THREE.Mesh(leafSolid, gold); leaf.rotation.z = turn; crestTop.add(leaf); }
  crestTop.position.y = ARCH.height + 1.3; arch.add(crestTop);
  place(arch, 0, ARCH.z);

  // 5. Green-gold motes rising around the tower's base.
  const towerBase = ground(SHRINE.x, SHRINE.z);
  const moteData = new Float32Array(MOTES * 3), moteSeed = Array.from({ length: MOTES }, (_, i) => [Math.random() * Math.PI * 2, 3.8 + Math.random() * 2.4, Math.random(), .35 + Math.random() * .4]);
  const moteGeometry = new THREE.BufferGeometry(); moteGeometry.setAttribute('position', new THREE.BufferAttribute(moteData, 3));
  const motes = new THREE.Points(moteGeometry, new THREE.PointsMaterial({ color: 0xcfe88a, map: createSoftDot(), size: .24, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }));
  motes.frustumCulled = false; root.add(motes);

  let time = 0, terrainVersion = null;
  return {
    root, colliders,
    // version: the world's terrain version (chaos reshapes land beyond the levelled plaza).
    update(dt, chaos, version, playerPosition, daylight = 1) {
      halo.opacity = .85 - daylight * .65; // lamps glow at night and fade by day
      time += dt;
      if (version !== terrainVersion) { terrainVersion = version; seatLamps(); for (const [o, x, z, lift] of grounded) o.position.y = ground(x, z) + lift; }
      root.visible = Math.hypot(playerPosition.x, playerPosition.z) < 260;
      if (!root.visible) return;
      darkRim.opacity += ((.3 + chaos * .65) - darkRim.opacity) * Math.min(1, dt * 2);
      drawBanner(banners[3], !spadeFree());
      for (const b of banners) { // sway grows toward the free hem, and only outward, away from the post
        const p = b.geometry.attributes.position.array;
        for (let i = 0; i < p.length; i += 3) {
          const down = -b.rest[i + 1] / 3;
          p[i + 2] = b.rest[i + 2] + (.5 + .5 * Math.sin(time * 2.1 + b.phase + down * 3)) * .3 * down * (1 + chaos);
        }
        b.geometry.attributes.position.needsUpdate = true;
      }
      for (let i = 0; i < MOTES; i++) {
        const s = moteSeed[i]; s[2] = (s[2] + dt * s[3] / 9) % 1;
        const a = s[0] + time * .15;
        moteData[i * 3] = SHRINE.x + Math.cos(a) * s[1]; moteData[i * 3 + 1] = towerBase + s[2] * 9; moteData[i * 3 + 2] = SHRINE.z + Math.sin(a) * s[1];
      }
      moteGeometry.attributes.position.needsUpdate = true;
    },
  };
}
