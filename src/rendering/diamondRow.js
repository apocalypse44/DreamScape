// Diamond · Artificers' Row (Phase 3). Four open-front workshops on a paved street west of the
// quarry, each hiding a conduit fragment on its bench, and Orin's Artificers' Hall at the street's
// end: sandstone walls with crystal windows, a tiled floor, a teal roof, a forge, benches, all laid by diamondMasonry.js,
// shelves and the Connector Study Wall (E turns its pages). One warm light inside the hall, like the
// Rootkeeper Archive. Layout and the study pages: src/models/diamondRow.js. Kit models: Fantasy Props
// (Quaternius, CC0); missing models only log a warning.
import { masonryMaterial } from './masonry.js';
import { gem, gemMaterial, matteModel, paint } from './gems.js';
import { artificersHall, workshop } from './diamondMasonry.js';
import { loadModel } from './models.js';
import { createRow, SHOPS, SHOP, HALL, STREET, STUDY, studyPage } from '../models/diamondRow.js';
import { DIAMOND_BASE } from '../models/diamond.js';
import { hasSide, DIRS } from '../models/diamondWfc.js';
import { signMaterial, signLines } from './signs.js';

const PROPS = 'assets/Fantasy Props MegaKit[Standard]/Exports/glTF/';
const BRASS = 0xb08d57;
// Yaw that turns a kit model (front +z = +u) to face +u, -u, +v, -v.
const FACE = { '+u': 0, '-u': Math.PI, '+v': -Math.PI / 2, '-v': Math.PI / 2 };
const TRADES = {
  forge: { sign: 'FORGE', props: [['Anvil_Log', -2.4, 1.9, 1], ['Bucket_Metal', 2.6, 1, 0.5], ['Whetstone', 2.8, 2.6, 0.7]], hearth: true },
  cutting: { sign: 'CRYSTAL CUTTER', props: [['Workbench_Drawers', -2.5, 0.8, 1.1], ['Whetstone', 2.6, 1.2, 0.7]], offcuts: true },
  storage: { sign: 'STORES', props: [['Crate_Metal', -2.7, 0.9, 0.9], ['Crate_Metal', -2.6, 2.1, 0.9], ['Barrel', 2.7, 1, 1.1], ['Shelf_Simple', 2.8, 2.6, 1.6]] },
  armoury: { sign: 'ARMOURY', props: [['WeaponStand', -2.5, 1, 1.6], ['Shield_Wooden', 2.7, 0.6, 0.9], ['Sword_Bronze', 2.4, 2.2, 1]] },
};
// Hall interior: [model, u, v, height, facing, collider radius]
const HALL_PROPS = [
  ['Anvil', 92.6, 50.8, 0.9, '-u', 0.6], ['Bucket_Metal', 96.6, 51.4, 0.5, '-u', 0.4],
  ['Workbench', 86, 62.7, 1, '-v', 0.9], ['Workbench_Drawers', 90.2, 62.7, 1.1, '-v', 0.9], ['Peg_Rack', 88, 63.5, 1.1, '-v', 0],
  ['Shelf_Simple', 85.5, 46.6, 2, '+v', 0.6], ['Shelf_Simple', 88.5, 46.6, 2, '+v', 0.6],
  ['Table_Large', 89.5, 55, 0.9, '+u', 1.3], ['Scroll_1', 89.2, 54.6, 0.12, '+u', 0], ['Book_Stack_2', 90.2, 55.6, 0.3, '+u', 0],
  ['Crate_Metal', 83.6, 47.6, 0.9, '+u', 0.6], ['Crate_Metal', 83.6, 62.4, 0.9, '+u', 0.6],
  ['Lantern_Wall', 82.9, 51, 1.1, '+u', 0], ['Lantern_Wall', 82.9, 59, 1.1, '+u', 0],
];

function label(text, { width = 4, height = 0.7 } = {}) {
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), signMaterial('diamond', signLines(text), width, height));
}

// One study page: the centre tile, the good neighbour on each side and a crossed-out bad one.
function drawStudy(g, w, h, page, number) {
  g.fillStyle = '#1d222b'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#b08d57'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = '#ffd36b'; g.font = 'bold 44px "DM Mono", monospace'; g.textAlign = 'left'; g.textBaseline = 'top';
  g.fillText('CONNECTOR STUDY', 34, 26);
  g.fillStyle = '#cfe9ff'; g.font = 'bold 34px "DM Mono", monospace'; g.fillText(page.title, 34, 80);
  g.fillStyle = '#8a93a3'; g.font = '24px "DM Mono", monospace'; g.textAlign = 'right'; g.fillText(`${number}`, w - 34, 30);
  const tile = (t, x, y, s, colour) => {
    g.fillStyle = '#323a47'; g.fillRect(x - s / 2, y - s / 2, s, s);
    g.strokeStyle = '#59606f'; g.lineWidth = 3; g.strokeRect(x - s / 2, y - s / 2, s, s);
    g.fillStyle = colour;
    for (let d = 0; d < 4; d++) if (hasSide(t, d)) {
      const [dx, dy] = DIRS[d], aw = s * 0.2;
      g.fillRect(dx ? (dx > 0 ? x : x - s / 2) : x - aw / 2, dy ? (dy > 0 ? y : y - s / 2) : y - aw / 2, dx ? s / 2 : aw, dy ? s / 2 : aw);
    }
    if (t) { g.beginPath(); g.arc(x, y, s * 0.16, 0, Math.PI * 2); g.fill(); }
  };
  g.textAlign = 'left'; g.textBaseline = 'top'; g.font = '26px "DM Mono", monospace';
  if (page.sides) {
    // Centre tile, a fitting neighbour on each side, and a crossed-out misfit beside each neighbour:
    // E/W misfits further out on their row, N/S misfits in the corners next to their neighbour.
    const cx = w * 0.3, cy = h * 0.6, S = 96;
    const misfitAt = [[cx + S, cy - S], [cx + 2 * S, cy], [cx - S, cy + S], [cx - 2 * S, cy]];
    tile(page.centre, cx, cy, S, '#ffd36b');
    for (const { dir, good, bad } of page.sides) {
      const [dx, dy] = DIRS[dir], [ex, ey] = misfitAt[dir], r = S * 0.28;
      tile(good, cx + dx * S, cy + dy * S, S, '#5fc9dc');
      tile(bad, ex, ey, S * 0.55, '#7b6f6f');
      g.strokeStyle = '#e05a5a'; g.lineWidth = 6; g.beginPath(); g.moveTo(ex - r, ey - r); g.lineTo(ex + r, ey + r); g.moveTo(ex + r, ey - r); g.lineTo(ex - r, ey + r); g.stroke();
    }
    g.fillStyle = '#e8edf3';
    page.lines.forEach((line, i) => g.fillText(line, w * 0.6, h * 0.36 + i * 44, w * 0.37));
    g.fillStyle = '#5fc9dc'; g.fillText('blue: may sit here', w * 0.6, h * 0.62);
    g.fillStyle = '#e05a5a'; g.fillText('crossed: may not', w * 0.6, h * 0.62 + 40);
  } else {
    g.fillStyle = '#e8edf3'; g.font = '30px "DM Mono", monospace';
    page.lines.forEach((line, i) => g.fillText(line, 34, 170 + i * 70, w - 68));
    g.fillStyle = '#8a93a3'; g.fillText('Press E to start again.', 34, 170 + page.lines.length * 70 + 20);
  }
}

// kingdom: world.diamond. keys: held-key set. notify(text, ms): toast.
export function buildDiamondRow({ scene, kingdom, keys, notify }) {
  const row = createRow(kingdom);
  const root = new THREE.Group(); root.name = 'diamond-row'; scene.add(root);
  const obstacles = new THREE.Group(); root.add(obstacles);     // walls and ceiling: the camera stays inside
  const a = kingdom.at(0, 0), b = kingdom.at(1, 0);
  const frame = new THREE.Group();                              // local x = -v, z = u, y = 0 at the floor
  frame.position.set(a.x, DIAMOND_BASE, a.z); frame.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  root.add(frame);
  const obstacleFrame = frame.clone(false); obstacles.add(obstacleFrame);
  const colliders = [...row.colliders];
  const block = (u, v, radius) => radius && colliders.push({ ...kingdom.at(u, v), radius });
  const box = (material, u, v, y, du, h, dv, parent = frame) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(dv, h, du), material);
    mesh.position.set(-v, y, u); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const kit = (path, u, v, height, facing, y = 0) => loadModel(encodeURI(path), height).then(({ object }) => {
    matteModel(object); object.position.set(-v, y, u); object.rotation.y = FACE[facing]; frame.add(object); return object;
  }).catch(error => console.warn(`Artificers' Row: ${path} unavailable.`, error));

  const brass = paint(BRASS), crystal = gemMaterial(0xbfe6ff), brick = paint(0x5a3a2e), solid = masonryMaterial(), lit = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const stand = ({ solid: s, light: l }, x, z, yaw, material = solid) => { for (const [g, mat] of [[s, material], [l, lit]]) { const mesh = new THREE.Mesh(g, mat); mesh.position.set(x, 0, z); mesh.rotation.y = yaw; mesh.castShadow = mesh.receiveShadow = mat === solid; frame.add(mesh); } };

  // --- Workshops ---
  const house = workshop(SHOP.w, SHOP.d, SHOP.h);
  SHOPS.forEach(shop => {
    const { w, d, h } = SHOP, f = shop.face, back = shop.v - f * d / 2, front = shop.v + f * d / 2, trade = TRADES[shop.trade];
    const toward = f > 0 ? '+v' : '-v';
    stand(house, -shop.v, shop.u, FACE[toward]);
    const sign = label(trade.sign, { width: 3.4, height: 0.6 });
    sign.position.set(-(front + f * 0.08), h + 0.5, shop.u); sign.rotation.y = FACE[toward]; frame.add(sign);
    // Workbench against the back wall; the fragment floats in front of it (drawn by diamondCampaign.js).
    kit(`${PROPS}Workbench.gltf`, shop.u, back + f * 0.65, 1, toward);
    block(shop.u, back + f * 0.65, 0.7);
    for (const [model, du, dv, height] of trade.props) {
      kit(`${PROPS}${model}.gltf`, shop.u + du, back + f * dv, height, toward);
      block(shop.u + du, back + f * dv, 0.5);
    }
    if (trade.hearth) {                                  // a small brick hearth with live coals
      box(brick, shop.u + 2.6, back + f * 2.4, 0.5, 1.4, 1, 1.2);
      box(new THREE.MeshBasicMaterial({ color: 0xff7a2e }), shop.u + 2.6, back + f * 2.4, 1.02, 1, 0.04, 0.8);
    }
    if (trade.offcuts) for (let k = 0; k < 6; k++) {
      const c = new THREE.Mesh(gem(new THREE.OctahedronGeometry(0.16 + (k % 3) * 0.05, 0)), crystal);
      c.position.set(-(back + f * (1.1 + (k % 2) * 0.3)), 1.02, shop.u - 1.6 + k * 0.6); c.scale.y = 1.6; frame.add(c);
    }
  });

  // --- Orin's Artificers' Hall ---
  const { u0, u1, v0, v1, h: H, door } = HALL, uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, T = 0.6;
  const slate = paint(0x4a5568); // never drawn: these boxes only answer the camera
  const doorLo = STREET.v - door / 2, doorHi = STREET.v + door / 2;
  box(slate, u0, (v0 + doorLo) / 2, H / 2, T, H, doorLo - v0, obstacleFrame);
  box(slate, u0, (doorHi + v1) / 2, H / 2, T, H, v1 - doorHi, obstacleFrame);
  box(slate, u0, STREET.v, (4.2 + H) / 2, T, H - 4.2, door, obstacleFrame);           // over the door
  box(slate, u1, vc, H / 2, T, H, v1 - v0 + T, obstacleFrame);
  box(slate, uc, v0, H / 2, u1 - u0, H, T, obstacleFrame);
  box(slate, uc, v1, H / 2, u1 - u0, H, T, obstacleFrame);
  box(slate, uc, vc, H + 0.15, u1 - u0 + T, 0.3, v1 - v0 + T, obstacleFrame);         // ceiling
  obstacleFrame.children.forEach(o => { o.visible = false; });
  const hall = artificersHall({ w: v1 - v0, d: u1 - u0, h: H, door, thick: T, windows: [85.5, 90, 94.5].map(u => u - uc), hearth: { x: vc - 48.4, z: 96.2 - uc } });
  stand(hall.outside, -vc, uc, 0); stand(hall.inside, -vc, uc, 0, new THREE.MeshBasicMaterial({ vertexColors: true }));
  const hallSign = label('ARTIFICERS’ HALL', { width: 5, height: 0.8 });
  hallSign.position.set(-STREET.v, 5.6, u0 - 0.5); hallSign.rotation.y = FACE['-u']; frame.add(hallSign);
  block(96.2, 48.4, 1.6);
  for (const [model, u, v, height, facing, radius] of HALL_PROPS) {
    kit(`${PROPS}${model}.gltf`, u, v, height, facing, model === 'Lantern_Wall' ? 3.4 : model === 'Peg_Rack' ? 1.4 : ['Scroll_1', 'Book_Stack_2'].includes(model) ? 0.9 : 0);
    block(u, v, radius);
  }
  // The hall's one real light, for the people and props in it: the walls carry their own lamplight.
  const light = new THREE.PointLight(0xffd8a0, 1.3, 20, 1.6); light.position.set(-vc, H - 2.2, uc); frame.add(light);

  // --- The Connector Study Wall ---
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 512;
  const studyTex = new THREE.CanvasTexture(canvas);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(STUDY.width, STUDY.height), new THREE.MeshBasicMaterial({ map: studyTex }));
  panel.position.set(-STUDY.v, 1.1 + STUDY.height / 2, STUDY.u - 0.22); panel.rotation.y = FACE['-u']; frame.add(panel);
  for (const [dv, dy, sw, sh] of [[0, STUDY.height / 2 + 0.12, STUDY.width + 0.4, 0.2], [0, -STUDY.height / 2 - 0.12, STUDY.width + 0.4, 0.2],
    [STUDY.width / 2 + 0.12, 0, 0.2, STUDY.height], [-STUDY.width / 2 - 0.12, 0, 0.2, STUDY.height]])
    box(brass, STUDY.u - 0.2, STUDY.v + dv, 1.1 + STUDY.height / 2 + dy, 0.1, sh, sw);
  let pageIndex = 0;
  const showPage = () => { drawStudy(canvas.getContext('2d'), canvas.width, canvas.height, studyPage(pageIndex), `${pageIndex % 6 + 1} / 6`); studyTex.needsUpdate = true; };
  showPage();

  let held = false, hinted = false;
  return {
    root, obstacles, colliders, row,
    isInsideHall: p => row.insideHall(p.x, p.z) && p.y < DIAMOND_BASE + H + 2,
    update(dt, player) {
      const near = row.nearStudy(player.position.x, player.position.z) && row.insideHall(player.position.x, player.position.z);
      if (near && !hinted) { hinted = true; notify?.('CONNECTOR STUDY · How the relay’s conduits fit together. Press E to turn the page.', 6000); }
      if (!near) hinted = false;
      const down = keys.has('KeyE'), tapped = down && !held; held = down;
      if (near && tapped) { pageIndex++; showPage(); }
    },
  };
}
