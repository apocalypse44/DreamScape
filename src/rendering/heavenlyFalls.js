import { SKY_LAKE, HEAVENLY_RIM, SKY_RIVERS } from '../models/skyIsland.js';
import { fallWater, lakeWater, linear, waterMood } from './skyWater.js';
import { heavenlyFountain, FOUNTAIN } from './skyMasonry.js';
import { masonryMaterial } from './masonry.js';
import { gem, paint } from './gems.js';
import { createSoftDot } from './fx.js';
import { loadModel } from './models.js';
import { signMaterial } from './signs.js';

// Heavenly Falls: the ground-level landmark where the Sky Garden's four falls land.
// A walkable rim round a turquoise lake, a paved plaza, a great tiered fountain that grows with every river woken in the
// garden above, and an entrance arch you can read, so ground explorers find it without climbing Clover.
const C = SKY_LAKE;
const PLAZA = 1.6;

export function createHeavenlyFalls({ scene, world, onReady }) {
  const root = new THREE.Group(); root.name = 'Heavenly Falls'; scene.add(root);
  const colliders = [];
  const wood = paint(0x6a4527), couch = paint(0xc8662a);
  const at = (r, a) => [C.x + Math.cos(a) * r, C.z + Math.sin(a) * r];
  function add(geometry, material, x, y, z, ry = 0) {
    const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.rotation.y = ry;
    m.castShadow = m.receiveShadow = true; root.add(m); return m;
  }
  // Faces the fountain centre from (x, z): local +z points inward.
  const facing = (x, z) => Math.atan2(C.x - x, C.z - z);

  // Visitors sit and walk on the rim, but the basin itself is off limits.
  colliders.push({ x: C.x, z: C.z, radius: HEAVENLY_RIM.inner - 0.2 });
  const entrance = Math.atan2(-C.z, -C.x); // world angle pointing back toward the centre of the map
  const shores = SKY_RIVERS.map(r => Math.atan2(r.shore.z - C.z, r.shore.x - C.x)), clear = a => shores.every(s => Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))) > .11);
  const benches = Array.from({ length: 10 }, (_, i) => entrance + .45 + i * Math.PI / 5).filter(clear), lamps = Array.from({ length: 16 }, (_, i) => entrance + i * Math.PI / 8 + .2);
  const built = heavenlyFountain({ rim: HEAVENLY_RIM, plaza: PLAZA, outer: 37.5, lamps, benches, shores, arch: { a: entrance, r: 36.5 }, plaque: { a: entrance + .12, r: 34.2 } });
  for (const [g, m] of [[built.solid, masonryMaterial()], [built.light, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })]]) { const o = new THREE.Mesh(g, m); o.position.set(C.x, 0, C.z); o.castShadow = o.receiveShadow = g === built.solid; root.add(o); }
  // Water in the three bowls and the curtains between them.
  const waters = [], moving = [], wet = (geometry, material, y) => { const o = new THREE.Mesh(geometry, material); o.position.set(C.x, y, C.z); o.renderOrder = 2; root.add(o); waters.push(material); moving.push(o); return material; };
  FOUNTAIN.tiers.forEach(({ r, y }, i) => {
    const below = i ? FOUNTAIN.tiers[i - 1].y : 1; wet(new THREE.CircleGeometry(r - .12, 32).rotateX(-Math.PI / 2), lakeWater(C.x, C.z, r), y + .12);
    wet(new THREE.CylinderGeometry(r + .2, r + .75, y + .16 - below, 40, 6, true), fallWater(y - below, 0x7fe3ee, { round: true }), (y + .16 + below) / 2);
  });
  // Four great gems, one for each river, lit as it wakes.
  const gems = SKY_RIVERS.map((r, i) => { const o = new THREE.Mesh(gem(new THREE.OctahedronGeometry(.95), { spectrum: .1 }), new THREE.MeshBasicMaterial({ vertexColors: true })); o.position.set(C.x + Math.cos(shores[i]) * FOUNTAIN.gem, FOUNTAIN.gemHeight + .2, C.z + Math.sin(shores[i]) * FOUNTAIN.gem); o.scale.y = 1.6; root.add(o); moving.push(o); return { o, tone: linear(r.color) }; });
  // The rainbow that stands over the lake once all four rivers run.
  const bow = new THREE.RingGeometry(20, 24, 64, 7, 0, Math.PI), hues = new Float32Array(bow.attributes.position.count * 4), hue = new THREE.Color();
  for (let i = 0; i < hues.length / 4; i++) { const k = (Math.hypot(bow.attributes.position.getX(i), bow.attributes.position.getY(i)) - 20) / 4; hue.setHSL(.78 - k * .78, .95, .5).convertSRGBToLinear().toArray(hues, i * 4); hues[i * 4 + 3] = Math.sin(Math.PI * Math.min(1, Math.max(0, k))); }
  bow.setAttribute('color', new THREE.BufferAttribute(hues, 4));
  const rainbow = new THREE.Mesh(bow, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  rainbow.position.set(C.x, 1, C.z); rainbow.rotation.y = facing(...at(1, entrance)); rainbow.visible = false; root.add(rainbow); moving.push(rainbow);
  const jetCount = 260, jetPositions = new Float32Array(jetCount * 3);
  const jetGeo = new THREE.BufferGeometry(); jetGeo.setAttribute('position', new THREE.BufferAttribute(jetPositions, 3));
  const jet = new THREE.Points(jetGeo, new THREE.PointsMaterial({ color: 0xe8f7f4, map: createSoftDot(), size: 0.55, transparent: true, opacity: 0.85, depthWrite: false }));
  jet.frustumCulled = false; scene.add(jet);

  // Entrance arch facing the way ground explorers arrive (from Grimoire Tower)
  const [ax, az] = at(36.5, entrance), archYaw = facing(ax, az);
  for (const s of [-1, 1]) colliders.push({ x: ax + Math.cos(archYaw) * 3.5 * s, z: az - Math.sin(archYaw) * 3.5 * s, radius: 0.95 });
  sign(['HEAVENLY FALLS', 'Where the Sky Garden pours into the earth'], ax, PLAZA + 7.55, az, archYaw, 6.4, false, .5);
  // A reading plaque just inside the arch.
  const [lx, lz] = at(34.2, entrance + 0.12);
  sign(['THE FOUR RIVERS', 'Four springs sleep in the garden above.',
    'Carry each its own light and the rivers run;', 'wake all four and they will carry you.'], lx, PLAZA + 1.7, lz, facing(lx, lz) + Math.PI, 2.4, true);
  colliders.push({ x: lx, z: lz, radius: 0.5 });

  // Benches, lamps, flowers and the orange couch
  for (const a of benches) { const [x, z] = at(34.3, a); colliders.push({ x, z, radius: 0.9 }); }
  for (const a of lamps) { const [x, z] = at(37, a); colliders.push({ x, z, radius: 0.25 }); }
  {
    const [x, z] = at(33.6, entrance - 0.32), ry = facing(x, z);
    const back = [-Math.sin(ry), -Math.cos(ry)], right = [Math.cos(ry), -Math.sin(ry)];
    add(new THREE.BoxGeometry(2.6, 0.45, 1), couch, x, PLAZA + 0.32, z, ry);
    add(new THREE.BoxGeometry(2.6, 0.75, 0.3), couch, x + back[0] * 0.5, PLAZA + 0.85, z + back[1] * 0.5, ry);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.3, 0.6, 1), couch, x + right[0] * 1.3 * s, PLAZA + 0.6, z + right[1] * 1.3 * s, ry);
    colliders.push({ x, z, radius: 1.3 });
  }
  const flowers = [];
  for (let i = 0; i < 24; i++) {
    const a = entrance + i * Math.PI * 2 / 24;
    flowers.push(at(32.3, a));
  }
  loadModel(encodeURI('assets/Stylized Nature MegaKit[Standard]/glTF/Flower_3_Group.gltf'), 0.55).then(({ object }) => {
    for (const [x, z] of flowers) { const f = object.clone(true); f.position.set(x, PLAZA, z); f.rotation.y = x; root.add(f); }
    onReady?.(root);
  }).catch(error => console.warn('Heavenly Falls flowers unavailable.', error));

  // A signpost where the north road meets Clover points ground explorers east.
  const postX = 9, postZ = -320, postY = world.terrainHeight(postX, postZ);
  // The post stops just inside the board's lower edge (board 2.3 ± 0.33 m): it is thicker than the
  // gap between the two faces, so any higher would show through the lettering.
  add(new THREE.CylinderGeometry(0.08, 0.1, 2.05, 8), wood, postX, postY + 1.025, postZ);
  // Faces south toward walkers on the north road; text avoids arrows so both faces read true.
  sign(['HEAVENLY FALLS', 'East of the Clover cliffs, under the Sky Garden'], postX, postY + 2.3, postZ, 0, 2.6);
  colliders.push({ x: postX, z: postZ, radius: 0.3 });

  function sign(lines, x, y, z, ry, width, small = false, gap = .03) {
    const height = width / (small ? 2 : 4), material = signMaterial('sky', lines, width, height);
    // Two front faces so the lettering reads correctly from both sides.
    for (const flip of [0, Math.PI]) {
      const m = add(new THREE.PlaneGeometry(width, height), material, x, y, z, ry + flip);
      m.position.x += Math.sin(ry + flip) * gap; m.position.z += Math.cos(ry + flip) * gap; m.castShadow = false;
    }
  }

  const hint = document.createElement('small'); document.querySelector('.compass').appendChild(hint);
  let time = 0;
  onReady?.(root);
  return {
    root, jet, colliders, moving: () => moving, platforms: [HEAVENLY_RIM],
    update(dt, player, flow) {
      time += dt; const power = (flow[0] + flow[1] + flow[2] + flow[3]) / 4, all = Math.max(0, power * 5 - 4);
      for (const m of waters) { m.uniforms.uTime.value = time; m.uniforms.uFlow.value = .35 + power * .65; }
      gems.forEach(({ o, tone }, i) => { o.material.color.copy(tone).multiplyScalar(.3 + flow[i] * 1.1); o.rotation.y = time * .5 + i; o.position.y = FOUNTAIN.gemHeight + .2 + Math.sin(time + i) * .12 * flow[i]; });
      rainbow.visible = all > .01; rainbow.material.opacity = all * .55 * waterMood.value.g; // no sun, no rainbow
      const high = 3 + power * 15, spread = 1 + power * 1.8;
      for (let i = 0; i < jetCount; i++) {
        const t = (time * 0.55 + world.hash(i, 3301)) % 1, a = world.hash(i, 3302) * Math.PI * 2, out = 0.4 + world.hash(i, 3303) * 0.5;
        jetPositions.set([C.x + Math.cos(a) * out * t * 2 * spread, 9.6 + (4 * t * (1 - t)) * high - t * 3, C.z + Math.sin(a) * out * t * 2 * spread], i * 3);
      }
      jetGeo.attributes.position.needsUpdate = true;
      const d = Math.round(Math.hypot(player.x - C.x, player.z - C.z));
      const label = d < 40 ? 'HEAVENLY FALLS · ' + (flow.every(f => f > .5) ? 'ALL FOUR RIVERS RUN' : `${flow.filter(f => f > .5).length} OF 4 RIVERS AWAKE`) : d < 260 ? `HEAVENLY FALLS · ${d} m` : '';
      if (hint.textContent !== label) hint.textContent = label;
    }
  };
}
