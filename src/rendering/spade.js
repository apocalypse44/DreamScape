import { SPADE_HOUSES, SPADE_WALLS, SPADE_TOWERS, SPADE_WINGS, SPADE_FIXTURES, SPADE_MOUNTAINS, SPADE_CURTAIN_MODULES, SPADE_RETAINING, spadePosition, spadeHeight, spadeVolumes, spadeColliders, spadeOutline } from '../models/spade.js';
import { masonryMaterial } from './masonry.js';
import { spadeHouse, spadeTower, spadeWall, spadeWing, spadeHallFront, spadeAvenue, spadeLamp, spadePeak, spadePine } from './spadeMasonry.js';
import { spadeClimateAt } from '../models/climate.js';
import { createInterior } from './spadeInterior.js';
import { buildCastleInterior } from './spadeCastle.js';
import { isInsideSpadeCastle } from '../models/spadeCastle.js';
import { createFrameQueue } from '../models/streaming.js';
import { buildSpadeStory } from './spadeStory.js';
import { buildCastleEcho } from './castleEcho.js';
import { buildSpadeCampaign } from './spadeCampaign.js';
import { loadModelAsset } from './models.js';
import { createChestReveal } from './chestReveal.js';
import { createSigil } from './sigil.js';
import { CASTLE_PROPS } from '../models/spadeCastle.js';
import { signMaterial, signLines, pennant } from './signs.js';

// Large forms are procedural and available immediately. Ten curated modules stream
// on approach, then render in batches (one draw per source mesh, not per building).
// onChapterComplete: Neris's quest is done (the game plays the castle doors' cutscene).
// chapterReady(): whether Neris's chapter may begin (the Ember Hound is cured).
// keys: held key codes. hasSigil/onSigil: the Lantern Sigil in the satchel, taken from the castle's archive chest.
export function createSpade({ scene, world, onReady, notify, onChapterComplete, chapterReady, keys = new Set(), hasSigil = () => false, onSigil }) {
  const root = new THREE.Group(); root.name = 'Spade · The Swarm Remembers'; scene.add(root);
  const details = new THREE.Group(); root.add(details);
  const obstacles = new THREE.Group(); root.add(obstacles);
  const platforms = spadeVolumes();
  const colliders = spadeColliders(platforms);
  const batches = new Map(), modules = new Map();
  const box = new THREE.BoxGeometry(1, 1, 1), cone = new THREE.ConeGeometry(1, 1, 5);
  const gableShape = new THREE.Shape(); gableShape.moveTo(-0.5, -0.5); gableShape.lineTo(0, 0.5); gableShape.lineTo(0.5, -0.5); gableShape.closePath();
  const gable = new THREE.ExtrudeGeometry(gableShape, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  // spade: the crest outline as a unit-sized slab (1 wide, 1 tall, 1 deep, centred), facing +z.
  const spadeSlab = new THREE.ExtrudeGeometry(spadeOutline(), { depth: 1, bevelEnabled: false, curveSegments: 8 })
    .translate(0, -0.05, -0.5).scale(1 / 7.2, 1 / 7.5, 1);
  const geometries = { box, cone, gable, spade: spadeSlab, orb:new THREE.IcosahedronGeometry(1,1),disc:new THREE.CylinderGeometry(1,1,1,20), mountain: new THREE.CylinderGeometry(0.48, 1, 1, 7), snowcap: new THREE.ConeGeometry(1, 1, 7) };
  const materials = Object.fromEntries(Object.entries({ stone: 0x44475d, roof: 0x202942, snow: 0xc4d1e2,
    trim: 0x747b9b, house: 0x717687, road: 0x58647e, mountain: 0x343b58,wood:0x685346,cloth:0x846958 }).map(([key, color]) =>
    [key, new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true })]));
  materials.light = new THREE.MeshBasicMaterial({ color: 0xffd39a });
  materials.wisp = new THREE.MeshBasicMaterial({ color: 0xc4acff });
  for(const [key,color]of Object.entries({root:0x72a87f,tide:0x59a9c3,prism:0xcea361}))materials[key]=new THREE.MeshBasicMaterial({color});
  // Dark Triad palette for the castle interior: black stone, blood-crimson cloth, tarnished gold.
  materials.obsidian = new THREE.MeshStandardMaterial({ color: 0x1a1524, roughness: 0.6, metalness: 0.2, flatShading: true });
  materials.velvet = new THREE.MeshStandardMaterial({ color: 0x5a1226, roughness: 0.9 });
  materials.gold = new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.4, metalness: 0.6, emissive: 0x2a1a05 });
  materials.cloak = new THREE.MeshStandardMaterial({ color: 0x2a1650, roughness: 0.95 });
  materials.crest = new THREE.MeshBasicMaterial({ color: 0x9b6bff });
  const matrix = new THREE.Matrix4(), dummy = new THREE.Object3D();
  function add(kind, u, y, v, w, h, d, material = 'stone', rotation = 0) {
    const key = `${kind}:${material}`;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push({ u, y, v, w, h, d, rotation });
  }
  function module(name, u, y, v, w, h, d, rotation = 0) {
    if (!modules.has(name)) modules.set(name, []);
    modules.get(name).push({ u, y, v, w, h, d, rotation });
  }
  function transform(p) {
    const at = spadePosition(p.u, p.v);
    dummy.position.set(at.x, p.y, at.z); dummy.rotation.set(0, p.rotation, 0);
    dummy.scale.set(p.w, p.h, p.d); dummy.updateMatrix(); return dummy.matrix;
  }
  // Code-built stonework (spadeMasonry.js): copies of one building share its geometry. yaw 0 faces +z, PI / 2 the gate.
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  let oneOff = [[], []]; const crowds = [];
  function joinOneOffs() { // one mesh per group of neighbours, skipped as a whole when out of view
    oneOff.forEach((parts, k) => {
      if (!parts.length) return;
      const joined = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3]]) {
        const all = new Float32Array(parts.reduce((n, g) => n + g.attributes.position.count, 0) * size); let at = 0;
        for (const g of parts) { if (g.attributes[name]) all.set(g.attributes[name].array, at); at += g.attributes.position.count * size; }
        joined.setAttribute(name, new THREE.BufferAttribute(all, size));
      }
      const index = []; let base = 0;
      for (const g of parts) { for (const i of g.index.array) index.push(i + base); base += g.attributes.position.count; }
      joined.setIndex(index);
      const mesh = new THREE.Mesh(joined, k ? lit : masonryMaterial()); mesh.receiveShadow = !k; root.add(mesh);
    });
    oneOff = [[], []];
  }
  // Copies behind the camera are left out of each instanced draw.
  const view = new THREE.Frustum(), viewMatrix = new THREE.Matrix4(), ball = new THREE.Sphere(), facing = new THREE.Vector3();
  let lastView = '';
  function cullCrowds(camera) {
    camera.updateMatrixWorld(); camera.getWorldDirection(facing);
    const key = [camera.position.x, camera.position.y, camera.position.z, facing.x * 40, facing.y * 40, facing.z * 40, camera.aspect, camera.fov].map(v => v.toFixed(1)).join();
    if (key === lastView) return; lastView = key;
    view.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const { mesh, all } of crowds) {
      const s = mesh.geometry.boundingSphere; let n = 0;
      for (const m of all) { ball.copy(s).applyMatrix4(m); ball.radius += 1; if (view.intersectsSphere(ball)) mesh.setMatrixAt(n++, m); }
      mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true;
    }
  }
  function build({ solid, light }, spots) {
    for (const [geometry, material] of [[solid, masonryMaterial()], [light, lit]]) {
      if (!geometry) continue;
      const seat = (o, [u, y, v, yaw = 0]) => { const at = spadePosition(u, v); o.position.set(at.x, y, at.z); o.rotation.set(0, yaw, 0); };
      if (spots.length <= 2) { // one-off buildings: joined into a single mesh below
        for (const p of spots) { dummy.scale.setScalar(1); seat(dummy, p); dummy.updateMatrix(); oneOff[material === lit ? 1 : 0].push(geometry.clone().applyMatrix4(dummy.matrix)); }
        continue;
      }
      const mesh = new THREE.InstancedMesh(geometry, material, spots.length); dummy.scale.setScalar(1);
      const all = spots.map((p, i) => { seat(dummy, p); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); return dummy.matrix.clone(); });
      geometry.computeBoundingSphere(); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); crowds.push({ mesh, all });
      mesh.frustumCulled = false; mesh.receiveShadow = material !== lit; root.add(mesh);
    }
  }
  // material null: only the camera blocker, for boxes the stonework now covers.
  function block(u, v, w, d, height, y = spadeHeight(-344 - u), material = 'stone', solid = false) {
    if (material) add('box', u, y + height / 2, v, w, height, d, material);
    if (solid) {
      const at = spadePosition(u, v);
      const mesh = new THREE.Mesh(box, materials[material || 'stone']);
      mesh.position.set(at.x, y + height / 2, at.z); mesh.scale.set(w, height, d);
      // A separate low-poly camera obstacle avoids raycasting every decoration.
      mesh.visible = false; obstacles.add(mesh);
    }
  }
  // Thirty houses in a few sizes, a clear 30m-wide avenue for wisps.
  const homes = new Map();
  for (const h of SPADE_HOUSES) {
    const y = spadeHeight(-344 - h.u), key = [h.depth, h.width, h.height, !h.refuge].join();
    // The stone plinth reaches below the levelled pad, hiding coarse terrain edges.
    block(h.u, h.v, h.depth + 0.2, h.width + 0.2, 3.1, y - 3, 'stone');
    if (!h.refuge) block(h.u, h.v, h.depth, h.width, h.height, y, null, true);
    else add('gable', h.u, y + h.height + 1.8, h.v, h.depth, 3.6, h.width - .3, 'house'); // the refuge's ceiling
    if (!homes.has(key)) homes.set(key, { h, spots: [] });
    homes.get(key).spots.push([h.u, y, h.v, h.v > 0 ? Math.PI : 0]);
  }
  let homeSeed = 3;
  for (const { h, spots } of homes.values()) build(spadeHouse(h.depth, h.width, h.height, { walls: !h.refuge, seed: homeSeed += 4 }), spots);
  // One connected avenue follows the grade; its final section meets the castle foundation.
  build(spadeAvenue(124, 7, u => Math.max(spadeHeight(-344 - u), u >= 110 ? 16.12 : -Infinity) + 0.02), [[0, 0, 0]]);
  joinOneOffs();
  const lampSpots = [], pines = [];
  for (let u = 10; u <= 114; u += 20) for (const side of [-1, 1]) {
    lampSpots.push([u, spadeHeight(-344 - u), side * 10]);
  }
  // Border gate: open arch, twin snowy bastions, static ornate suit insignia.
  build(spadeLamp(), lampSpots);
  // A belt of snowy pines behind the houses.
  for (let i = 0; i < 46; i++) {
    const u = 6 + world.hash(i, 611) * 96, v = (i % 2 ? 1 : -1) * (79 + world.hash(613, i) * 16);
    pines.push([u, spadeHeight(-344 - u) - .3, v, i]); colliders.push({ ...spadePosition(u, v), radius: .5 });
  }
  build(spadePine(), pines);
  for (let i = 0; i < SPADE_TOWERS.length; i++) block(SPADE_TOWERS[i].u, SPADE_TOWERS[i].v, SPADE_TOWERS[i].width, SPADE_TOWERS[i].width, SPADE_TOWERS[i].height, undefined, null, true);
  const towersOf = size => {
    const group = SPADE_TOWERS.filter(t => t.width === size);
    build(spadeTower(size, group[0].height, { block: size > 9 ? 2.1 : 1.5, plain: size > 9, windows: 3, spots: size > 9 ? undefined : [13], seed: size }), group.map(t => [t.u, spadeHeight(-344 - t.u), t.v, Math.PI / 2]));
  };
  towersOf(9);
  // Kingdom colours on the gate towers and either side of the hall's doorway.
  for (const [u, y, v, width] of [[-4.8, 11.35, -13, 3.1], [-4.8, 11.35, 13, 3.1], [121.45, 31.3, -11.6, 3.2], [121.45, 31.3, 11.6, 3.2]]) {
    const cloth = pennant('spade', 'SPADE', width), at = spadePosition(u, v); cloth.position.set(at.x, y, at.z); cloth.rotation.y = Math.PI / 2; root.add(cloth);
    if (u < 0) block(u, v, .16, width + .4, .22, y - .05, 'gold');
  }
  build(spadeWall(17, 3, 3, { block: 1.3 }), [[0, 14, 0, Math.PI / 2]]);
  joinOneOffs(); // the gate
  towersOf(12); towersOf(14);
  // Retaining walls leave the main ramp clear; they frame the elevated castle.
  for(const p of SPADE_RETAINING)block(p.u,p.v,p.width-.1,p.depth-.1,p.height,p.bottom,'stone');
  build(spadeWall(66,15,5,{block:2.6,crown:false,faces:[0],plain:true}),SPADE_RETAINING.map(p=>[p.u,p.bottom,p.v,Math.PI/2]));
  build(spadeWall(12,5,4,{block:1.7}),SPADE_CURTAIN_MODULES.map(p=>[p.u,p.bottom,p.v,Math.PI/2]));
  // Wings overlap the hall walls and tower bases. Continuous slabs close the
  // old open strips between the centre hall and the side buildings.
  for (const wing of SPADE_WINGS) {
    block(wing.u, wing.v, wing.width, wing.depth, wing.height, wing.bottom, 'stone', true);
    block(wing.u, wing.v, wing.width + 0.4, wing.depth + 0.4, 0.5, wing.bottom + wing.height, 'snow');
  }
  // Stone skins over the wings, the two short links beside the hall front, and the front itself.
  build(spadeWing(32, 20, 54), SPADE_WINGS.filter(w => w.width === 54).map(w => [w.u, w.bottom, w.v, Math.PI / 2]));
  build(spadeWing(10, 20, 12, [0]), SPADE_WINGS.filter(w => w.width === 12).map(w => [w.u, w.bottom, w.v, Math.PI / 2]));
  build(spadeHallFront(), [[121.95, 16.1, 0, Math.PI / 2]]);
  block(149, 0, 78, 102, 1.62, 14.5, 'stone');
  // A real hollow hall. No collision volume spans the doorway or room interior.
  for (const w of SPADE_WALLS) block(w.u, w.v, w.width, w.depth, w.height, 16, 'stone', true);
  block(123, 0, 2, 12, 9, 27, 'stone', true); // doorway lintel
  block(150, 0, 56, 35, 0.5, 36, 'snow', true);
  // Raised central crown sits over the back of the hall, leaving its interior open.
  block(165, 0, 19, 20, 14, 36.5);
  build(spadeTower(20.2, 14, { depth: 19.2, block: 2.4, plain: true, windows: 1, spireHeight: 24, base: false, seed: 19 }), [[165, 36.5, 0, Math.PI / 2]]);
  joinOneOffs();
  const interior = createInterior();
  for (const fixture of SPADE_FIXTURES) {
    const y = fixture.bottom ?? spadeHeight(-344 - fixture.u);
    if (fixture.name === 'lantern') continue; // already rendered beside the avenue
    if (fixture.name === 'pedestal') {
      block(fixture.u, fixture.v, fixture.width, fixture.depth, fixture.height, y, null, true); interior.pedestal(fixture.u, fixture.v, fixture.width, fixture.height, y);
      add('spade', fixture.u, 20.0, fixture.v, 1.1, 1.2, 0.12, 'crest', Math.PI / 2); // glowing crest faces the hall
    } else if (fixture.name !== 'pillar') module(fixture.name, fixture.u, y, fixture.v, fixture.width, fixture.height, fixture.depth);
  }
  const peaks = new THREE.InstancedMesh(spadePeak().solid, masonryMaterial(), SPADE_MOUNTAINS.length);
  SPADE_MOUNTAINS.forEach((m, i) => peaks.setMatrixAt(i, transform({ ...m, y: m.bottom, w: m.radiusX, h: m.height, d: m.radiusZ })));
  peaks.frustumCulled = false; root.add(peaks);
  for (const m of SPADE_MOUNTAINS) {
    const proxy = new THREE.Mesh(geometries.snowcap, materials.mountain), at = spadePosition(m.u, m.v);
    proxy.position.set(at.x, m.bottom + m.height / 2, at.z); proxy.scale.set(m.radiusX, m.height, m.radiusZ);
    proxy.rotation.y = m.rotation; proxy.visible = false; obstacles.add(proxy);
  }
  // Ground obstacles for terrain A*: doorway and avenue remain clear.
  for (const p of platforms) {
    // Camera and movement see the same rigid fixtures even before assets load.
    if (!p.topAt) {
      const proxy = new THREE.Mesh(box, materials.stone);
      proxy.position.set(p.x, (p.bottom + p.top) / 2, p.z); proxy.scale.set(p.width, p.top - p.bottom, p.depth);
      proxy.visible = false; obstacles.add(proxy);
    }
  }
  function label(text, u, y, v, width, rotation = Math.PI / 2) {
    // Two front-facing copies back to back, so the text reads correctly from both sides (never mirrored).
    const sign = new THREE.Group(), face = signMaterial('spade', signLines(text), width, width / 4.5);
    for (const turn of [0, Math.PI]) { const side = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4.5), face); side.rotation.y = turn; sign.add(side); }
    const at = spadePosition(u, v); sign.position.set(at.x, y, at.z); sign.rotation.y = rotation; root.add(sign);
  }
  label('SPADE KINGDOM · THE SWARM REMEMBERS', -1.95, 13.8, 0, 16);
  label('LANTERN REFUGE', 22,5.9,-17.45,8,0);
  label('LANTERN ATRIUM · ARCHIVE ABOVE', 121.9, 25, 0, 10);
  const echo = buildCastleEcho({root,obstacles,notify});
  platforms.push(...echo.model.platforms);
  const castle = buildCastleInterior({root,add,lay:interior.lay,interior,label,notify,echo:echo.model});
  const story=buildSpadeStory({root,add,block,lay:interior.lay,label,height:spadeHeight,ground:world.surfaceHeight});
  const campaign=buildSpadeCampaign({root,notify,platforms,onChapterComplete,ready:chapterReady,crownKnown:()=>castle.discovery.complete});
  // One stone mesh, one of glass and stars, one of flames. All their light is in the colours (spadeInterior.js).
  const inside = new THREE.Group(), flames = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); inside.position.x = -344; root.add(inside);
  const parts = interior.finish();
  for (const [geometry, material] of [[parts.solid, new THREE.MeshBasicMaterial({ vertexColors: true })], [parts.light, lit], [parts.flames, flames]]) { const mesh = new THREE.Mesh(geometry, material); mesh.renderOrder = -1; inside.add(mesh); } // first: its walls hide the town behind them
  // Flush after interior construction so its repeated steps, shelves and rails
  // join the same batches instead of adding a draw call for every object.
  for (const [key, placements] of batches) {
    const [kind, material] = key.split(':');
    const mesh = new THREE.InstancedMesh(geometries[kind], materials[material], placements.length);
    placements.forEach((p, i) => mesh.setMatrixAt(i, transform(p)));
    mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false;
    mesh.receiveShadow = true; root.add(mesh);
  }
  // Neris's Lantern Sigil waits in the archive chest upstairs: E opens it once her chapter is done.
  const chestProp = CASTLE_PROPS.find(p => p.name === 'archive-chest'), chestAt = { x: -344 - chestProp.u, y: chestProp.bottom, z: chestProp.v };
  const archiveChest = createChestReveal({ parent: root, at: chestAt, height: 1.2, item: createSigil('lantern', .6) });
  const chestPrompt = document.createElement('aside'); chestPrompt.className = 'clover-action'; chestPrompt.hidden = true; chestPrompt.setAttribute('role', 'status'); document.body.append(chestPrompt);
  let chestPressed = false;
  function updateChest(dt, player, state) {
    // The chest follows the satchel: emptied for a later test start, closed again after a reset.
    if (!archiveChest.opening && hasSigil() !== archiveChest.taken) archiveChest.reset(hasSigil());
    const feet = player.position.y - 2.05, near = Math.abs(feet - chestAt.y) < 1 && Math.hypot(player.position.x - chestAt.x, player.position.z - chestAt.z) < 2.6;
    const down = keys.has('KeyE'), tapped = down && !chestPressed; chestPressed = down;
    const free = state.locked && !state.mapOpen && !state.cinematic;
    const hint = !near || archiveChest.taken || archiveChest.opening ? '' : !campaign.model.sigil ? 'LOCKED CHEST · NERIS HOLDS ITS KEY · FINISH HER TASKS FIRST' : 'E · OPEN THE CHEST · TAKE THE LANTERN SIGIL';
    chestPrompt.hidden = !free || !hint; if (hint && chestPrompt.textContent !== hint) chestPrompt.textContent = hint;
    if (free && near && tapped && campaign.model.sigil && !archiveChest.taken) archiveChest.open();
    if (archiveChest.update(dt, player.position) === 'taken') {
      onSigil?.(); notify?.('LANTERN SIGIL · Neris’s light, the first of the Accord’s four sigils. Read the records here, then climb to the observatory.', 8000);
    }
  }
  const emblem = createSpadeEmblem(); emblem.position.set(-342.2, 21.6, 0); emblem.rotation.y = Math.PI / 2; root.add(emblem);
  // One local fill light, no extra shadow map; enough to read the hall at night.
  // Cold violet, flickering like torchlight (see update) for the castle's gloom.
  const hallLight = new THREE.PointLight(0xffc79a, 1.6, 30, 1);
  hallLight.position.set(-494, 25, 0); root.add(hallLight);
  // Local snowfall is one draw, bounded to the player's surroundings.
  const snowCount = 560;
  const snowGeo = new THREE.BufferGeometry(), snowData = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) { snowData[i * 3] = world.hash(i, 91) * 100 - 50; snowData[i * 3 + 1] = world.hash(i, 92) * 38; snowData[i * 3 + 2] = world.hash(i, 93) * 100 - 50; }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowData, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xe1e9ff, size: 0.13, transparent: true, opacity: 0.7, depthWrite: false }));
  snow.frustumCulled = false; scene.add(snow);
  onReady?.(root);
  let loading = false, status = 'waiting';
  const preparation=createFrameQueue();
  const errors = [], memories = new Set();
  async function loadDetails() {
    loading = true; status = 'loading';
    // One download at a time; each mesh is installed on a separate game frame.
    const entries = [...modules.entries()];
    async function worker() {
      while (entries.length) {
        const [name, placements] = entries.shift();
        try {
          const gltf = await loadModelAsset(`assets/spade/${name}.glb`);
          const source = gltf.scene; source.updateMatrixWorld(true);
          const bounds = new THREE.Box3().setFromObject(source), size = bounds.getSize(new THREE.Vector3());
          const normal = new THREE.Matrix4().makeScale(1 / Math.max(size.x, 0.001), 1 / Math.max(size.y, 0.001), 1 / Math.max(size.z, 0.001));
          normal.multiply(new THREE.Matrix4().makeTranslation(-(bounds.min.x + bounds.max.x) / 2, -bounds.min.y, -(bounds.min.z + bounds.max.z) / 2));
          const pieces=[];source.traverse(child=>{if(child.isMesh)pieces.push(child);});
          for(const child of pieces)await new Promise((resolve,reject)=>preparation.push(()=>{
            try{
              const mesh = new THREE.InstancedMesh(child.geometry, child.material, placements.length);
              const local = new THREE.Matrix4().multiplyMatrices(normal, child.matrixWorld);
              placements.forEach((p, i) => mesh.setMatrixAt(i, matrix.multiplyMatrices(transform(p), local)));
              mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false; mesh.receiveShadow = true;
              onReady?.(mesh);details.add(mesh);resolve();
            }catch(error){reject(error);}
          }));
        } catch (error) { errors.push(name); console.warn(`Spade detail ${name} unavailable`, error); }
      }
    }
    await worker(); status = errors.length ? 'partial' : 'ready';
  }
  return {
    root, obstacles, platforms, colliders, castle, story, echo:echo.model, campaign:campaign.model,
    openGate: () => campaign.openGate(),
    // While the archive chest's sigil hovers: where the player's hands reach.
    get atChest() { return !chestPrompt.hidden; }, // E opens it, so E must not call the wisps too
    get reachAt() { return archiveChest.reachAt; },
    get streaming(){return {pending:preparation.pending,prepared:preparation.completed};},
    isInsideCastle: isInsideSpadeCastle,
    get status() { return status; }, get errors() { return [...errors]; },
    // swarm: the DreamSwarm, read for the chapter's lantern and ward checks.
    update(dt, player, state, swarm, camera) {
      const distance = Math.hypot(player.position.x + 460, player.position.z);
      root.visible = distance < 520; details.visible = root.visible;
      if(!loading&&distance<380){
        loading=true;status='queued';
        if(globalThis.requestIdleCallback)requestIdleCallback(()=>loadDetails(),{timeout:1200});
        else setTimeout(()=>loadDetails(),0);
      }
      if (root.visible && camera) cullCrowds(camera);
      // Out in the town the walls hide the hall, unless the doors stand open.
      inside.visible = distance < 75 || campaign.model.gateOpen && Math.abs(player.position.z) < 30;
      preparation.run();
      const climate = spadeClimateAt(player.position.x, player.position.z);
      const inHall = player.position.x < -467 && player.position.x > -521 && Math.abs(player.position.z) < 15;
      emblem.rotation.y += dt * .35; emblem.position.y = 21.6 + Math.sin(performance.now() / 1000) * .15; // the crest turns like Clover's
      echo.update(dt,player,state);
      castle.update(dt,player,state,inHall);
      updateChest(dt,player,state);
      story.update(dt,player,state,notify);
      campaign.update(dt,player,state,swarm);
      // Keep the light count constant. Toggling visibility changes shader
      // variants for every lit material as the player approaches the castle.
      const t = performance.now() / 1000;
      // Dim on purpose: at full strength this one light washed every wall lavender.
      const flicker = Math.sin(t * 7.3) * 0.08 + Math.sin(t * 13.1) * 0.05;
      flames.color.setScalar(1 + flicker * 2);
      hallLight.intensity = distance < 90 ? 1.3 + flicker : 0; // lights the people; the hall's own light is baked
      if (inHall) hallLight.position.set(player.position.x + 2, player.position.y + 2.6, player.position.z + 1.5);
      snow.visible = climate > 0.01 && !inHall&&!story.insideRefuge(player.position);
      snow.material.opacity = 0.7 * climate;
      if (snow.visible) {
        snow.position.copy(player.position); snow.position.y -= 8;
        for (let i = 0; i < snowCount; i++) {
          snowData[i * 3] = ((snowData[i * 3] + dt * (1.2 + state.chaos * 4) + 50) % 100) - 50;
          snowData[i * 3 + 1] = (snowData[i * 3 + 1] - dt * (2 + state.chaos * 5) + 38) % 38;
        }
        snowGeo.attributes.position.needsUpdate = true;
      }
      if (!state.locked || state.chaos > 0.4) return;
      const visit = (key, condition, text) => { if (condition && !memories.has(key)) { memories.add(key); notify?.(text, 6500); } };
      visit('hall', inHall && player.position.x > -490,
        'MEMORY HALL · Clover reveals the true binding. Heart restores the stolen current. Diamond turns the chains.');
    },
    reset() { memories.clear(); archiveChest.reset(false); chestPrompt.hidden = true; castle.reset(); echo.reset(); story.reset(); campaign.reset(); },
  };
}

// The gate's keystone crest, in the Clover gate's style: a bevelled, glowing violet spade over a darker
// obsidian plate, inside a silver ring. Solid all round, so it reads from both sides as it turns.
function createSpadeEmblem() {
  const group = new THREE.Group(), outline = spadeOutline();
  const solid = (depth, bevel) => new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 18 }).center();
  const plate = new THREE.MeshStandardMaterial({ color: 0x141026, roughness: .5, metalness: .4, emissive: 0x1c1238, emissiveIntensity: .6 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xb48cff, roughness: .35, metalness: .2, emissive: 0x7a45ff, emissiveIntensity: 1.1 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xd8dcef, roughness: .3, metalness: .7, emissive: 0x4a3d78, emissiveIntensity: .5 });
  const back = new THREE.Mesh(solid(.35, .12), plate); back.scale.setScalar(1.12); group.add(back);
  const front = new THREE.Mesh(solid(.7, .16), glow); front.scale.setScalar(.92); group.add(front);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.3, .26, 10, 48), silver); group.add(ring);
  for (let i = 0; i < 8; i++) { // small studs around the ring
    const a = i / 8 * Math.PI * 2, stud = new THREE.Mesh(new THREE.OctahedronGeometry(.32), glow);
    stud.position.set(Math.cos(a) * 5.3, Math.sin(a) * 5.3, 0); group.add(stud);
  }
  return group;
}
