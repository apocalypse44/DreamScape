// Diamond Kingdom skyline: the Prism Citadel on its mesa (Phases 1 and 5 of DIAMOND_KINGDOM_TERRAIN.md).
// Curtain walls, towers, gatehouse and keep in one code-built mesh (diamondMasonry.js), with a crown of crystal
// spires; the drawbridge across the
// causeway's break; and the inversion core's beam from the quarry to the tallest spire when the relay
// runs. While the Triad holds the citadel its crystals glow violet; once the relay powers they clear
// to ice-white. No new lights.
import { CITADEL, CITADEL_TOP, CAUSEWAY_BREAK, BRIDGE } from '../models/diamond.js';
import { socketCenter, BOARD } from '../models/diamondCampaign.js';
import { DEFAULT_RELAY, DIRS } from '../models/diamondWfc.js';
import { loadModel } from './models.js';
import { pennant } from './signs.js';
import { gem, gemColor, gemMaterial, goldPaint, matteModel, paint } from './gems.js';
import { prismCitadel, royalTower } from './diamondMasonry.js';
import { createMason, masonryMaterial } from './masonry.js';

const KENNEY = 'assets/kenney_castle-kit/Models/GLB format/';
const ICE = gemColor(0xbfe6ff), VIOLET = gemColor(0xa87bff);

// kingdom: world.diamond. surfaceHeight(x, z): drawn ground. held(): whether the Triad still holds the citadel.
export function buildDiamondKingdom({ scene, kingdom, surfaceHeight, held = () => true }) {
  const root = new THREE.Group();
  root.name = 'diamond-kingdom';
  scene.add(root);
  const colliders = [];
  const centre = kingdom.at(CITADEL.u, CITADEL.v);
  const into = kingdom.at(CITADEL.u + 1, CITADEL.v);
  // Local frame: +z runs into the kingdom (south), +x is east (-v). The gatehouse faces -z.
  const citadel = new THREE.Group();
  citadel.position.set(centre.x, CITADEL_TOP, centre.z);
  citadel.rotation.y = Math.atan2(into.x - centre.x, into.z - centre.z);
  root.add(citadel);
  const toWorld = (lx, lz) => new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), citadel.rotation.y).add(citadel.position);
  const block = (lx, lz, radius) => { const p = toWorld(lx, lz); colliders.push({ x: p.x, z: p.z, radius }); };

  const gold = goldPaint(), crystal = gemMaterial(0xa87bff), lit = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

  // Mesa body: the terrain cliff only exists where chunks are loaded, so from far away this keeps the
  // citadel standing on rock. It sits just inside the terrain, which hides it up close.
  const body = new THREE.Mesh(new THREE.CylinderGeometry(CITADEL.r - 1, CITADEL.r + 2, CITADEL.h - 0.5, 9),
    paint(0xa98450));
  body.position.y = -(CITADEL.h + 0.5) / 2;
  citadel.add(body);

  // Curtain walls on a 32 m square with a gatehouse gap on the north (-z) side, four corner towers, the keep.
  const H = 16, WALL = 7, GAP = 3.5, KEEP_R = 6.5, KEEP_H = 18, CORNER = { r: 3.2, h: 14, roof: 8 }, GATE = { r: 1.9, h: 10.5, roof: 5.5 };
  const built = prismCitadel({ half: H, wall: WALL, gap: GAP, corner: CORNER, gate: GATE, keep: { r: KEEP_R, h: KEEP_H } });
  citadel.add(new THREE.Mesh(built.solid, masonryMaterial()), new THREE.Mesh(built.light, lit));
  const wall = (lx, lz, w, d) => { const along = w > d, length = Math.max(w, d); for (let s = -length / 2 + 1; s <= length / 2 - 1; s += 1.8) block(along ? lx + s : lx, along ? lz : lz + s, 1.05); };
  wall(0, H, 2 * H, 1.6);                                   // south
  wall(-H, 0, 1.6, 2 * H); wall(H, 0, 1.6, 2 * H);          // west, east
  const side = (H - GAP) / 2 + GAP;                         // north, either side of the gate
  wall(-side, -H, H - GAP, 1.6); wall(side, -H, H - GAP, 1.6);
  const CORNERS = [[-H, -H], [H, -H], [-H, H], [H, H]];
  for (const [x, z] of CORNERS) block(x, z, CORNER.r * 1.12 + 0.2);
  for (const s of [-1, 1]) block(s * (GAP + 1.2), -H, GATE.r * 1.12 + 0.2);
  block(0, 0, KEEP_R * 1.1 + 0.2);
  // Diamond banners on the north wall, facing the causeway.
  for (const x of [-11, -6.5, 6.5, 11]) { const cloth = pennant('diamond', 'DIAMOND', 1.9); cloth.position.set(x, 6.4, -H - 1.1); cloth.rotation.y = Math.PI; citadel.add(cloth); }

  // The keep's crystal crown: a tall central spire, six more leaning out from the rim.
  const spireGeo = gem(new THREE.CylinderGeometry(0, 1, 1, 6));
  const spire = (x, z, radius, height, leanX, leanZ, base = KEEP_H - 1) => {
    const mesh = new THREE.Mesh(spireGeo, crystal);
    mesh.scale.set(radius, height, radius);
    mesh.position.set(x, base + height / 2, z);
    mesh.rotation.set(leanZ, 0, -leanX);
    mesh.castShadow = true;
    citadel.add(mesh);
    return mesh;
  };
  spire(0, 0, 2.6, 30, 0, 0);
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2 + Math.PI / 6;
    spire(Math.sin(a) * 3.8, Math.cos(a) * 3.8, 1.5, 14 + (k % 3) * 4, Math.sin(a) * 0.28, Math.cos(a) * 0.28);
  }
  // Corner towers carry smaller crystal finials; the tallest spire carries the spinning diamond.
  for (const [x, z] of CORNERS) spire(x, z, .55, 3, 0, 0, CORNER.h + CORNER.roof - .1);
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), gold);
  finial.scale.y = 1.6;
  finial.position.y = KEEP_H + 30 + 1.5;
  citadel.add(finial);
  for (const m of citadel.children) if (m !== body) m.castShadow = true;

  // --- The drawbridge across the causeway's break: plank deck, rail posts, two bridge towers, chains. ---
  const ga = kingdom.at(0, 0), gb = kingdom.at(1, 0), yaw = Math.atan2(gb.x - ga.x, gb.z - ga.z);
  const reach = CAUSEWAY_BREAK.half + 1 + BRIDGE.overlap, mid = kingdom.at(CAUSEWAY_BREAK.u, 0);
  const deckY = u => kingdom.causewayY(u);
  const slope = Math.atan2(deckY(CAUSEWAY_BREAK.u + 1) - deckY(CAUSEWAY_BREAK.u - 1), 2);
  const deck = new THREE.Group();
  deck.rotation.order = 'YXZ'; deck.rotation.set(-slope, yaw, 0);       // tilt with the causeway, then face along it
  deck.position.set(mid.x, deckY(CAUSEWAY_BREAK.u) - 0.35, mid.z); root.add(deck);
  const planks = new THREE.Mesh(new THREE.BoxGeometry(2 * BRIDGE.half, 0.35, 2 * reach), paint(0x75532f));
  planks.position.y = 0.175; planks.receiveShadow = true; deck.add(planks);
  loadModel(encodeURI(`${KENNEY}bridge-draw.glb`), 1).then(({ object, size }) => {
    matteModel(object, 0x8fae9c); object.scale.set(2 * reach / size.x, 0.35 / size.y, 2 * BRIDGE.half / size.z); object.rotation.y = Math.PI / 2;
    deck.add(object); planks.visible = false;
  }).catch(error => console.warn('Drawbridge model unavailable, keeping the planks.', error));
  const ironMat = paint(0x3b3f46);
  const brassMat = paint(0xb08d57);
  const railPosts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 6), brassMat, kingdom.bridge.rails.length);
  const dummy = new THREE.Object3D();
  kingdom.bridge.rails.forEach((r, i) => {
    dummy.position.set(r.x, deckY(kingdom.local(r.x, r.z).u) + 0.55, r.z); dummy.updateMatrix(); railPosts.setMatrixAt(i, dummy.matrix);
  });
  root.add(railPosts);
  const nearTop = deckY(CAUSEWAY_BREAK.u - reach);
  for (const s of [-1, 1]) {
    const foot = kingdom.at(CAUSEWAY_BREAK.u - reach - 0.6, s * 4.6), fy = surfaceHeight(foot.x, foot.z);
    const m = createMason({ seed: 77 }), g = createMason({ seed: 77 }), top = nearTop + 5 - fy;
    royalTower(m, g, 1, top, 3.4, { windows: [top - 2.6], detail: 1.3 });
    for (const [geometry, material] of [[m.geometry(), masonryMaterial()], [g.geometry(), lit]]) { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(foot.x, fy, foot.z); mesh.castShadow = material !== lit; root.add(mesh); }
    colliders.push({ x: foot.x, z: foot.z, radius: 1.2 });
    // A chain from the tower top to the deck's far corner.
    const far = kingdom.at(CAUSEWAY_BREAK.u + reach - 0.3, s * BRIDGE.half);
    const a = new THREE.Vector3(foot.x, nearTop + 4.6, foot.z), b = new THREE.Vector3(far.x, deckY(CAUSEWAY_BREAK.u + reach) + 0.2, far.z);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, a.distanceTo(b), 4), ironMat);
    chain.position.copy(a).add(b).multiplyScalar(0.5); chain.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    root.add(chain);
  }

  // --- The inversion core's beam: from the relay's core port on the quarry floor to the tallest spire. ---
  const corePort = DEFAULT_RELAY.ports.find(p => p.role === 'core');
  const coreCell = socketCenter(kingdom.layout, corePort.x, corePort.y);
  const coreAt = { x: coreCell.x + DIRS[corePort.dir][0] * BOARD.socket * 0.95, z: coreCell.z + DIRS[corePort.dir][1] * BOARD.socket * 0.95 };
  const from = new THREE.Vector3(coreAt.x, kingdom.quarry.pit(coreAt.x, coreAt.z) + 2.6, coreAt.z);   // the core crystal
  const to = toWorld(0, 0).setY(CITADEL_TOP + KEEP_H + 26);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 10, 1, true), beamMat);
  beam.position.copy(from).add(to).multiplyScalar(0.5); beam.scale.y = from.distanceTo(to);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  beam.visible = false; beam.frustumCulled = false; root.add(beam);

  // --- Chaos: violet lightning cracks down onto the spires and the corner finials. ---
  const strikeTargets = [toWorld(0, 0).setY(CITADEL_TOP + KEEP_H + 29), ...[[-H, -H], [H, -H], [-H, H], [H, H]].map(([x, z]) => toWorld(x, z).setY(CITADEL_TOP + 22))];
  const BOLT = 9, boltPositions = new Float32Array(BOLT * 3);
  const boltGeo = new THREE.BufferGeometry(); boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPositions, 3));
  const bolt = new THREE.Line(boltGeo, new THREE.LineBasicMaterial({ color: 0xe2d0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  bolt.frustumCulled = false; root.add(bolt);
  let nextStrike = 0, struckAt = -10;
  function strike() {
    const target = strikeTargets[Math.floor(Math.random() * strikeTargets.length)];
    const sx = target.x + (Math.random() - 0.5) * 30, sz = target.z + (Math.random() - 0.5) * 30, sy = target.y + 40;
    for (let i = 0; i < BOLT; i++) {
      const k = i / (BOLT - 1), jag = i && i < BOLT - 1 ? 3.2 * (1 - k * 0.6) : 0;
      boltPositions.set([sx + (target.x - sx) * k + (Math.random() - 0.5) * jag, sy + (target.y - sy) * k, sz + (target.z - sz) * k + (Math.random() - 0.5) * jag], i * 3);
    }
    boltGeo.attributes.position.needsUpdate = true;
  }

  let time = 0, clear = held() ? 0 : 1, firedAt = null, wasHeld = held();
  return {
    root, colliders, citadel,
    // Height of the citadel courtyard (for spawns and tests) and the beam's target.
    courtyard: { ...centre, y: CITADEL_TOP }, spireTop: () => to.clone(),
    update(dt, chaos) {
      time += dt;
      finial.rotation.y = time * 0.8;
      clear += ((held() ? 0 : 1) - clear) * Math.min(1, dt * 0.6);   // fades over a few seconds when freed
      if (chaos > 0.5 && time > nextStrike) { strike(); struckAt = time; nextStrike = time + 1.2 + Math.random() * 4 / chaos; }
      const flash = Math.max(0, 1 - (time - struckAt) / 0.22);
      bolt.material.opacity = flash; bolt.visible = flash > 0;
      crystal.color.copy(VIOLET).lerp(ICE, clear).multiplyScalar(1 + (1 - clear) * (.1 + chaos * .4) * (.75 + .25 * Math.sin(time * 2.2)) + flash * 1.5);
      // The beam fires when the Triad loses the citadel, burns bright, then settles to a faint thread.
      const isHeld = held();
      if (wasHeld && !isHeld) firedAt = time;
      if (isHeld) firedAt = null;
      wasHeld = isHeld;
      beam.visible = firedAt !== null;
      if (beam.visible) {
        const t = time - firedAt, grow = Math.min(1, t / 1.2), fade = t < 7 ? 1 : Math.max(0.22, 1 - (t - 7) / 3);
        beamMat.opacity = grow * fade * (0.85 + 0.15 * Math.sin(time * 9));
        beam.scale.x = beam.scale.z = (t < 7 ? 1.2 : 0.5) * (1 + 0.15 * Math.sin(time * 6));
      }
    },
  };
}
