// Tidewell, Heart's town of stopped mills, and the palace on the garden avenue (layout: models/heartTown.js).
// Dry while the current is stolen: an empty canal, still mill wheels, dry fountains and pools, dark
// lanterns, boats beached in the mud. Once the Tide Sigil is earned the town comes alive over
// a few seconds: water fills the canal, spring, fountains and pools, the wheels turn, lanterns light,
// flowers bloom along the banks and the boats float.
import { fallWater, lakeWater } from './skyWater.js';
import { PAINT, masonryMaterial } from './masonry.js';
import { repaint } from './repaint.js';
import * as lay from './heartMasonry.js';
import { TOWN_Y, CANAL, WALL, HALL, PALACE } from '../models/heartTown.js';

const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export function buildHeartTown({ scene, model, onReady }) {
  const layout = model.layout, town = layout.town, { at, local } = layout;
  const root = new THREE.Group();
  root.name = 'Heart · Tidewell';
  scene.add(root);
  const colliders = [], platforms = [];
  // What the camera boom collides with (city walls, the throne hall): it never passes through them.
  const obstacles = new THREE.Group();
  obstacles.name = 'Heart · Tidewell camera blockers';
  root.add(obstacles);
  // World yaw that turns a building's front (+z) toward a point.
  const facing = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
  const axisYaw = facing(at(0, 0), at(1, 0)); // along the canal
  const stone = new THREE.MeshLambertMaterial(), darkStone = new THREE.MeshLambertMaterial(), cobble = new THREE.MeshLambertMaterial(); // names for repaint()
  const solid = masonryMaterial(), lit = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), interior = new THREE.MeshBasicMaterial({ vertexColors: true });
  const lamp = lit.clone(), crowns = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const lampOff = new THREE.Color(0.07, 0.06, 0.06), lampOn = new THREE.Color(1, 1, 1), withered = new THREE.Color(0.2, 0.3, 0.17), blooming = new THREE.Color(1, 1, 1);
  const still = lakeWater(town.spring.x, town.spring.z, 1e4), spills = [];
  // Everything that never moves is gathered here and laid as one mesh per material and 34 m block (layStill).
  const blocks = new Map(), turn = new THREE.Object3D();
  function gather(geometry, material, matrix, shadow) {
    const key = [material.uuid, shadow, Math.floor(matrix.elements[12] / 34), Math.floor(matrix.elements[14] / 34)].join();
    if (!blocks.has(key)) blocks.set(key, { material, shadow, list: [] }); blocks.get(key).list.push([geometry, matrix]);
  }
  const parts = (made, glow) => (made.isBufferGeometry ? [[made, solid]] : [[made.solid, solid], [made.light, glow], [made.crown, crowns]]).filter(([geometry]) => geometry);
  /** Many of one thing. spots: { x, z, yaw, s }. */
  function scatter(made, spots, y, glow = lit, shadow = true) {
    for (const s of spots) { turn.position.set(s.x, y, s.z); turn.rotation.y = s.yaw || 0; turn.scale.setScalar(s.s || 1); turn.updateMatrix(); for (const [geometry, material] of parts(made, glow)) gather(geometry, material, turn.matrix.clone(), shadow && material !== glow); }
  }
  const put = (made, p, y, yaw = 0) => scatter(made, [{ x: p.x, z: p.z, yaw }], y);
  /** One thing that moves (or is shown and hidden), as its own group. */
  const loose = (made, p, y, yaw = 0, parent = root) => {
    const group = new THREE.Group(); group.position.set(p.x, y, p.z); group.rotation.y = yaw; parent.add(group);
    for (const [geometry, material] of parts(made, lit)) { const m = new THREE.Mesh(geometry, material); m.castShadow = m.receiveShadow = material === solid; m.raycast = () => {}; group.add(m); }
    return group;
  };
  function layStill() {
    const v = new THREE.Vector3();
    for (const { material, shadow, list } of blocks.values()) {
      let n = 0, c = 0; for (const [g] of list) { n += g.attributes.position.count; c += g.index.count; }
      const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), color = new Float32Array(n * 3), index = new Uint32Array(c), spin = new THREE.Matrix3(); n = c = 0;
      for (const [g, matrix] of list) {
        const p = g.attributes.position, q = g.attributes.normal; spin.getNormalMatrix(matrix); color.set(g.attributes.color.array, n * 3);
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(matrix).toArray(position, (n + i) * 3); v.fromBufferAttribute(q, i).applyMatrix3(spin).normalize().toArray(normal, (n + i) * 3); }
        for (const i of g.index.array) index[c++] = i + n; n += p.count;
      }
      const geometry = new THREE.BufferGeometry(); geometry.setIndex(new THREE.BufferAttribute(index, 1));
      for (const [name, array] of Object.entries({ position, normal, color })) geometry.setAttribute(name, new THREE.BufferAttribute(array, 3));
      const m = new THREE.Mesh(geometry, material); m.castShadow = shadow; m.receiveShadow = material === solid || material === crowns; m.raycast = () => {}; root.add(m);
    }
    blocks.clear();
  }
  const blocker = new THREE.MeshBasicMaterial({ visible: false }); // what the camera bumps into
  const block = (w, h, d, p, y, yaw) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), blocker); m.position.set(p.x, y, p.z); m.rotation.y = yaw; obstacles.add(m); };
  const mesh = (geometry, material, x, y, z, yaw = 0, parent = root) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true;
    parent.add(m); return m;
  };
  const waters = []; // { object, fill(k) } brought in as the town comes alive

  // --- The canal: stone kerbs along both banks; water fills it once restored. ---
  const length = CANAL.to - CANAL.from;
  { const p = at((CANAL.from + CANAL.to) / 2, 0); put(lay.quays(length, CANAL.half, CANAL.bank, CANAL.depth), p, TOWN_Y, axisYaw); }
  const canalMid = at((CANAL.from + CANAL.to) / 2 + 1, 0);
  const canalWater = mesh(new THREE.PlaneGeometry(CANAL.half * 2 + 1.6, length + 4), still, canalMid.x, town.canalBottom, canalMid.z);
  canalWater.rotation.set(-Math.PI / 2, 0, axisYaw, 'YXZ');
  canalWater.castShadow = false;
  waters.push({ object: canalWater, fill: k => { canalWater.position.y = town.canalBottom + 0.2 + (CANAL.depth - 0.9) * k; } });

  // --- Fountains: the Listening Spring (the canal's source) and the two garden fountains. ---
  function fountain(p, radius, height) {
    put(lay.heartFountain(radius, height), p, TOWN_Y);
    colliders.push({ x: p.x, z: p.z, radius: radius + 0.3 });
    const pool = mesh(new THREE.CircleGeometry(radius - 0.1, 28), still, p.x, TOWN_Y - 0.2, p.z);
    pool.rotation.x = -Math.PI / 2; pool.castShadow = false;
    const water = fallWater(height * 2, 0x9fe4ee, { round: true }); spills.push(water);
    const sheet = new THREE.CylinderGeometry(radius * 0.44, radius * 0.62, height, 20, 4, true); sheet.translate(0, -height / 2, 0); // hangs from the bowl's lip
    const spill = mesh(sheet, water, p.x, TOWN_Y + height + 0.1, p.z);
    spill.castShadow = false;
    waters.push({ object: pool, fill: k => { pool.position.y = TOWN_Y - 0.6 + 0.75 * k; } }, { object: spill, fill: k => { spill.scale.y = Math.max(0.01, k); } });
  }
  fountain(town.spring, town.spring.radius, 2.6);
  town.gardenFountains.forEach(p => fountain(p, 2.2, 1.8));

  // --- Mirror pools before the palace stair: stone rims, filled once restored. ---
  for (const p of town.mirrorPools) {
    const across = facing(at(0, 0), at(0, 1));
    for (const [da, ds, w, d] of [[-1.7, 0, 0.4, 8.4], [1.7, 0, 0.4, 8.4], [0, -4.2, 3.8, 0.4], [0, 4.2, 3.8, 0.4]]) {
      const q = local(p), r = at(q.along + da, q.side + ds);
      mesh(new THREE.BoxGeometry(w, 0.5, d), stone, r.x, TOWN_Y + 0.2, r.z, across);
    }
    mesh(new THREE.BoxGeometry(3, 0.1, 8), darkStone, p.x, TOWN_Y + 0.02, p.z, across);
    colliders.push({ x: p.x, z: p.z, radius: 2.2 });
    const water = mesh(new THREE.PlaneGeometry(3, 8), still, p.x, TOWN_Y, p.z);
    water.rotation.set(-Math.PI / 2, 0, across, 'YXZ'); water.castShadow = false;
    waters.push({ object: water, fill: k => { water.position.y = TOWN_Y + 0.05 + 0.3 * k; } });
  }

  // --- Bridges over the canal: a stone deck with parapets, walkable at street level. ---
  for (const b of town.bridges) {
    const across = facing(at(b.along, 0), at(b.along, 1));
    put(lay.canalBridge(CANAL.half * 2 + CANAL.bank * 2 + 1.5, CANAL.half + 0.6), b, TOWN_Y, across);
    platforms.push({ name: 'tidewell-bridge', x: b.x, z: b.z, width: 3, top: TOWN_Y + 0.5, bottom: TOWN_Y - 0.4, solid: true,
      contains: (x, z, pad = 0) => { const q = local({ x, z }); return Math.abs(q.along - b.along) <= 1.5 + pad && Math.abs(q.side) <= CANAL.half + CANAL.bank + 0.75 + pad; } });
  }

  // --- Lanterns along the banks and the avenue: dark until the current returns. ---
  const lanternSpots = [...town.lanterns, ...[-24, -32, -40].flatMap(side => [at(45, side), at(55, side)])];
  scatter(lay.townLamp(), lanternSpots.map(p => ({ ...p, yaw: axisYaw })), TOWN_Y, lamp);
  for (const p of lanternSpots) colliders.push({ x: p.x, z: p.z, radius: 0.25 });

  // --- Paved streets and plazas: a warm rose cobble, a hair above the ground. ---
  for (const r of town.streets) {
    const c = at((r.a0 + r.a1) / 2, (r.s0 + r.s1) / 2);
    mesh(new THREE.BoxGeometry(r.s1 - r.s0, 0.08, r.a1 - r.a0), cobble, c.x, TOWN_Y + 0.02, c.z, axisYaw).castShadow = false;
  }

  // --- City walls: rose stone with battlements; solid to walk into. ---
  for (const w of town.walls) {
    const a = at(w.a0, w.s0), b = at(w.a1, w.s1), length = Math.hypot(b.x - a.x, b.z - a.z), yaw = facing(a, b);
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    put(lay.cityWall(length, WALL.height, WALL.thickness), mid, TOWN_Y - 0.5, yaw); block(WALL.thickness, WALL.height, length, mid, TOWN_Y + WALL.height / 2 - 0.5, yaw);
    const lo = { a: Math.min(w.a0, w.a1) - WALL.thickness / 2, A: Math.max(w.a0, w.a1) + WALL.thickness / 2,
      s: Math.min(w.s0, w.s1) - WALL.thickness / 2, S: Math.max(w.s0, w.s1) + WALL.thickness / 2 };
    platforms.push({ name: 'tidewell-wall', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, width: WALL.thickness, top: TOWN_Y + WALL.height - 0.5, bottom: TOWN_Y - 1, solid: true,
      contains: (x, z, pad = 0) => { const q = local({ x, z }); return q.along > lo.a - pad && q.along < lo.A + pad && q.side > lo.s - pad && q.side < lo.S + pad; } });
  }
  // --- Boats beached in the dry canal; they float once it fills. ---
  const boats = town.boats.map(b => {
    const boat = loose(lay.boat(), b, town.canalBottom, axisYaw + b.yaw);
    return { boat, b };
  });

  // --- The palace: a stone plinth with a stair toward town, the red castle on top, flags at the corners. ---
  const P = town.palace, plinthTop = TOWN_Y + P.rise;
  const toTown = facing(P, at(P.along, 0));
  const hall = { x0: HALL.a0 - PALACE.along, x1: HALL.a1 - PALACE.along, z0: HALL.s0 - PALACE.side, z1: HALL.s1 - PALACE.side, height: HALL.height, wall: HALL.wall, door: HALL.door, doorHeight: HALL.doorHeight };
  const palace = lay.palace({ plinth: P.plinth, rise: P.rise, hall });
  put(palace.outside, P, TOWN_Y, toTown);
  { const inside = loose(palace.inside, P, TOWN_Y, toTown); inside.children[0].material = interior; inside.children[0].castShadow = inside.children[0].receiveShadow = false; }
  const inPlinth = (x, z, pad = 0) => { const q = local({ x, z }); return Math.abs(q.along - P.along) <= P.plinth + pad && Math.abs(q.side - P.side) <= P.plinth + pad; };
  platforms.push({ name: 'palace-plinth', x: P.x, z: P.z, width: P.plinth * 2, top: plinthTop, bottom: TOWN_Y - 1, solid: true, contains: inPlinth });
  // The stair climbs from the avenue (side -52) to the plinth's edge (side -60).
  const stairFoot = P.side + P.plinth + 8, stairHead = P.side + P.plinth;
  platforms.push({ name: 'palace-stair', x: P.stair.x, z: P.stair.z, width: 6, top: plinthTop, bottom: TOWN_Y - 1, solid: true, ramp: true,
    topAt: (x, z) => TOWN_Y + P.rise * Math.max(0, Math.min(1, (stairFoot - local({ x, z }).side) / 8)),
    contains: (x, z, pad = 0) => { const q = local({ x, z }); return Math.abs(q.along - P.along) <= 3 + pad && q.side <= stairFoot + pad && q.side >= stairHead - pad; } });

  buildHall(plinthTop);
  // The plain boxes left (streets, pool rims) become laid stone; the water is left alone.
  repaint(root, new Map([[stone, { rgb: PAINT.roseTrim, paved: true }], [darkStone, { rgb: PAINT.roseDark, paved: true }], [cobble, { rgb: PAINT.cobble, paved: true }]]), { moving: new Set([obstacles, ...waters.map(w => w.object)]) });

  // Colliders are known up front (the game copies the list at startup, before models finish loading).
  for (const b of town.buildings) colliders.push({ x: b.x, z: b.z, radius: b.radius });
  colliders.push({ x: town.well.x, z: town.well.z, radius: town.well.radius });
  for (const mill of town.mills) { const body = at(mill.along, mill.side * 6.5); colliders.push({ x: body.x, z: body.z, radius: 2.6 }); }
  for (const p of town.towers) colliders.push({ x: p.x, z: p.z, radius: 3.2 });
  for (const p of town.windmills) colliders.push({ x: p.x, z: p.z, radius: 3.5 });
  for (const p of town.stalls) colliders.push({ x: p.x, z: p.z, radius: 1.2 });
  for (const p of town.trees) colliders.push({ x: p.x, z: p.z, radius: 0.45 });

  // --- Homes and landmarks face the canal; the mills stand with their wheels in it. ---
  const homes = [[], [], []];
  town.buildings.forEach((b, i) => {
    const yaw = facing(b, at(b.along, 0));
    if (b.model.startsWith('home')) homes[(b.model === 'home_A' ? 0 : 1) + (i % 3 === 0 ? 1 : 0)].push({ x: b.x, z: b.z, yaw, s: b.height / 7.4 });
    else put(lay.landmark(b.model), b, TOWN_Y, yaw);
  });
  homes.forEach((spots, kind) => { if (spots.length) scatter(lay.cottage(kind), spots, TOWN_Y); });
  const wheels = town.mills.map(mill => {
    const body = at(mill.along, mill.side * 6.5), yaw = facing(body, at(mill.along, 0)); put(lay.watermill(), body, TOWN_Y, yaw);
    return loose(lay.millWheel(), { x: body.x + Math.sin(yaw) * lay.MILL_WHEEL.z, z: body.z + Math.cos(yaw) * lay.MILL_WHEEL.z }, TOWN_Y + lay.MILL_WHEEL.y, yaw);
  });
  scatter(lay.wallTower(), town.towers.map((p, i) => ({ ...p, yaw: i })), TOWN_Y - 0.4);
  const fans = town.windmills.map((p, i) => {
    const yaw = i * 1.7 + 0.6; put(lay.windmill(), p, TOWN_Y - 0.1, yaw);
    return loose(lay.sails(), { x: p.x + Math.sin(yaw) * lay.SAILS.z, z: p.z + Math.cos(yaw) * lay.SAILS.z }, TOWN_Y - 0.1 + lay.SAILS.y, yaw);
  });
  scatter(lay.wheat(), town.fields.map((p, i) => ({ ...p, yaw: i * 1.3 })), TOWN_Y);
  for (const kind of [0, 1]) scatter(lay.stall(kind), town.stalls.filter((_, i) => i % 2 === kind).map(p => ({ ...p, yaw: facing(p, town.well) })), TOWN_Y);
  put(lay.well(), town.well, TOWN_Y, facing(town.well, at(town.well.along, 0)));
  for (const kind of [0, 1]) scatter({ ...lay.blossomTree(kind) }, town.trees.filter((_, i) => i % 2 === kind).map((p, i) => ({ ...p, yaw: i * 2.1, s: 0.85 + (i * 0.37 % 1) * 0.35 })), TOWN_Y);
  // Grass and fallen petals on the open earth, off the streets, the canal and the palace.
  const cover = [];
  for (let along = 9; along < 90; along += 5.5) for (let side = -114; side < 60; side += 5.5) {
    const a = along + Math.sin(side * 3.1) * 1.6, s = side + Math.cos(along * 2.3) * 1.6;
    if (Math.abs(s) < 5 || (Math.abs(a - P.along) < P.plinth + 3 && Math.abs(s - P.side) < P.plinth + 3) || town.streets.some(r => a > r.a0 - 2.4 && a < r.a1 + 2.4 && s > r.s0 - 2.4 && s < r.s1 + 2.4) || town.buildings.some(b => Math.hypot(b.along - a, b.side - s) < b.radius)) continue;
    cover.push({ ...at(a, s), yaw: a * 7 + s });
  }
  scatter(lay.groundCover(), cover, TOWN_Y, lit, false);
  const bed = lay.flowerBed(), beds = town.flowers.map((p, i) => { const g = loose(bed, p, TOWN_Y, i * 1.3); g.visible = false; return g; });
  layStill();
  Promise.resolve().then(() => onReady?.(root));

  // --- The throne hall's collision: its walls (camera blockers too), turrets, dais, throne and columns. ---
  function buildHall(floor) {
    const { a0, a1, s0, s1, height: H, wall: T, door, doorHeight } = HALL, ac = (a0 + a1) / 2, sc = (s0 + s1) / 2, doorLo = ac - door / 2, doorHi = ac + door / 2;
    const guard = (along, side, y, dA, h, dS) => block(dS, h, dA, at(along, side), y, axisYaw);
    for (const [along, side, dA, dS] of [[ac, s0, a1 - a0 + T, T], [a0, sc, T, s1 - s0 + T], [a1, sc, T, s1 - s0 + T], [(a0 + doorLo) / 2, s1, doorLo - a0, T], [(doorHi + a1) / 2, s1, a1 - doorHi, T]]) {
      guard(along, side, floor + H / 2, dA, H, dS);
      platforms.push({ name: 'palace-hall-wall', ...at(along, side), top: floor + H, bottom: floor - 1, solid: true,
        contains: (x, z, pad = 0) => { const q = local({ x, z }); return Math.abs(q.along - along) < dA / 2 + pad && Math.abs(q.side - side) < dS / 2 + pad; } });
    }
    guard(ac, s1, floor + (doorHeight + H) / 2, door, H - doorHeight, T); guard(ac, sc, floor + H + 0.15, a1 - a0 + T, 0.3, s1 - s0 + T);
    for (const along of [a0, a1]) for (const side of [s0, s1]) { guard(along, side, floor + 6.5, 3.6, 13, 3.6); colliders.push({ ...at(along, side), radius: 2.3 }); }
    const daisSide = s0 + T / 2 + 2.4;
    platforms.push({ name: 'palace-dais', ...at(ac, daisSide), top: floor + 0.4, bottom: floor - 0.5, solid: false,
      contains: (x, z, pad = 0) => { const q = local({ x, z }); return Math.abs(q.along - ac) < 4.5 + pad && Math.abs(q.side - daisSide) < 2.4 + pad; } });
    colliders.push({ ...at(ac, s0 + T / 2 + 1.2), radius: 1.1 });
    for (const side of [s1 - 5, sc, s0 + 7]) for (const k of [-1, 1]) colliders.push({ ...at(ac + k * 5.5, side), radius: 0.75 });
  }

  // 0 = dry, 1 = fully alive. Starts when the sigil is earned; a load into a restored state is simply alive.
  let started = -1, time = 0, first = true, memory = null;
  return {
    root, colliders, platforms, obstacles,
    // A flashback's town: life 0..1 overrides the present while it plays; null hands it back.
    setMemory(life) { memory = life; },
    update(dt, view) { // view: where terrain streams (the player, or a cutscene's destination)
      time += dt;
      root.visible = Math.hypot(view.x - layout.gate.x, view.z - layout.gate.z) < 360;
      still.uniforms.uTime.value = time; for (const s of spills) s.uniforms.uTime.value = time;
      if (model.sigil && started < 0) started = first ? -100 : time;
      if (!model.sigil) started = -1;
      first = false;
      const life = memory ?? (started < 0 ? 0 : smooth((time - started) / 5));
      for (const w of waters) { w.object.visible = life > 0; if (life > 0) w.fill(life); }
      for (const wheel of wheels) wheel.rotation.z -= dt * 0.9 * life;
      for (const fan of fans) fan.rotation.z += dt * (0.15 + 0.6 * life); // the wind never stopped; the mills grind again
      lamp.color.copy(lampOff).lerp(lampOn, life); crowns.color.copy(withered).lerp(blooming, life);
      for (const f of beds) { f.visible = life > 0.3; f.scale.setScalar(Math.max(0.01, smooth((life - 0.3) / 0.7))); }
      for (const { boat, b } of boats) {
        boat.position.y = town.canalBottom + (CANAL.depth - 0.9) * life + 0.05 * life * Math.sin(time * 1.3 + b.x);
        boat.rotation.z = (1 - life) * 0.28 * Math.sign(b.yaw || 1); // beached on its side, then upright
      }
    },
  };
}
