// The Grimoire Tower: a stone tower with an arched door, a gallery on corbels, a glowing library under a tiled spire,
// a side turret, ivy, and loose pages circling it. Built by masonry.js, so it costs no download and three draw calls
// (stone, window light, pages); the watchtower model it replaced needed ten with its shadows.
import { createMason, masonryMaterial, PAINT } from './masonry.js';

export const TOWER_TOP = 18.2; // tip of the spire above the footing; the grimoire floats over it
const PAGES = 16;
const wall = y => 2.62 - y * .062;          // the shaft leans in as it rises
const GALLERY = 9, LIBRARY = 9.5, EAVE = 12.6, DRUM = 1.95;
const DOOR = { w: 1.5, h: 2.7 }, near = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const WINDOWS = [[0, 5.6], [Math.PI / 2, 3.6], [Math.PI, 5.6], [-Math.PI / 2, 6.6]]; // [angle, sill height]
const TURRET = { angle: .95, radius: .85, y0: 5.4, y1: 10.8, out: 2.55 };

export function towerGeometry() {
  // Damp and moss at the foot, soot and shade under the gallery and the eaves.
  const tint = (x, y, z, c) => {
    const r = Math.hypot(x, z), wet = Math.max(0, 1 - y / 2.4) * (.5 + .5 * Math.sin(x * 3.1 + z * 2.3)), under = r < 2.75 && y > 7.6 && y < GALLERY ? (y - 7.6) / 1.4 : r < 2.3 && y > 11.6 && y < EAVE ? y - 11.6 : 0;
    const k = (.78 + Math.min(1, y / 3) * .22) * (1 - under * .45);
    for (let i = 0; i < 3; i++) c[i] = (c[i] + (PAINT.moss[i] * .9 - c[i]) * wet * .45) * k;
  };
  const m = createMason({ seed: 11, tint }), glow = createMason({ seed: 3 });
  const { box, at, onWall } = m;

  // Steps and shaft
  for (const [y, r] of [[0, 3.15], [.28, 2.95]]) { m.roundWall({ y0: y, y1: y + .28, courses: 1, around: 18, radius: () => r, rgb: PAINT.stoneDark, relief: .04 }); m.disc(y + .28, 2.3, r + .02, 18, PAINT.stoneDark, true, 1); }
  m.band(.5, GALLERY, wall(0) - .14, wall(GALLERY) - .14, 14, PAINT.mortar, .7, .7); // closes the joints
  const opening = (a, lo, hi) => (near(a, 0) < .31 && lo < DOOR.h + .75) || WINDOWS.some(([w, sill]) => near(a, w) < .17 && hi > sill && lo < sill + 1.5);
  m.roundWall({ y0: .5, y1: GALLERY - .45, courses: 16, around: 15, radius: wall, skip: opening });
  m.band(4.55, 4.85, wall(4.6) + .16, wall(4.8) + .1, 20, PAINT.trim); m.disc(4.85, 2.1, wall(4.8) + .1, 20, PAINT.trim); m.disc(4.55, 2.1, wall(4.6) + .16, 20, PAINT.trim, false, .5);

  // Buttresses on the diagonals
  for (let i = 0; i < 4; i++) onWall(Math.PI / 4 + i * Math.PI / 2, wall(2) + .15, 0, () => {
    for (let k = 0; k < 6; k++) box(0, .1 + k * .62, .1 - k * .06, .82 - (k % 2) * .08, .6, .95 - k * .1, k % 2 ? PAINT.stone : PAINT.stoneDark, .96);
    box(0, 3.82, -.22, .8, .55, .62, PAINT.trim, .35);
  });

  // Door: planks, iron straps, a lit fanlight, a step, two lanterns and the open grimoire carved above it
  onWall(0, wall(1), .56, () => {
    m.archFrame(DOOR.w, DOOR.h, .34, .3, .3); m.archFill(DOOR.w, DOOR.h, -.12, PAINT.woodDark, () => .8);
    for (let i = 0; i < 6; i++) box(-.62 + i * .248, 0, -.06, .225, 1.95, .1, PAINT.wood, 1);
    for (const y of [.35, 1.45]) box(0, y, .01, 1.42, .12, .08, PAINT.iron);
    box(.45, .92, .05, .1, .16, .1, PAINT.gold); box(0, 1.95, -.02, DOOR.w, .14, .16, PAINT.trim);
    glow.onWall(0, wall(1), .56, () => { for (const x of [-.36, .36]) glow.quad([x - .28, 2.12, -.09], [x + .28, 2.12, -.09], [x + .2 - x * .35, 2.52, -.09], [x - .2 - x * .35, 2.52, -.09], [1, .47, .12], [.8, .8, 1.3, 1.3]); });
    for (const x of [-1.28, 1.28]) { box(x, 1.9, .32, .08, .08, .5, PAINT.iron); box(x, 1.42, .52, .26, .06, .26, PAINT.iron); box(x, 1.86, .52, .3, .16, .3, PAINT.iron, .3);
      glow.onWall(0, wall(1), .56, () => glow.box(x, 1.48, .52, .19, .38, .19, [1, .5, .12], 1.1, 1.3)); }
  });
  onWall(0, wall(7.6) + .12, 7.35, () => { // the open book, high enough to read over the plaza's arch
    for (const s of [-1, 1]) at(s * .42, 0, .1, s * -.32, () => { box(0, -.06, -.02, .92, 1.12, .1, PAINT.cover, 1, 1); box(0, .02, .07, .8, .96, .1, PAINT.page, 1, 1); for (let k = 0; k < 4; k++) box(0, .2 + k * .18, .125, .56, .035, .01, PAINT.woodDark, 1, 1.4); });
    box(0, -.12, .02, .12, 1.24, .16, PAINT.gold);
  });

  // Windows
  for (const [a, y] of WINDOWS) {
    onWall(a, wall(y), y, () => { m.archFrame(.5, 1.35, .17, .14, .22); box(0, -.14, .06, .92, .14, .34, PAINT.trim); box(0, 0, -.12, .05, 1.3, .05, PAINT.iron); box(0, .62, -.12, .5, .05, .05, PAINT.iron); });
    glow.onWall(a, wall(y), y, () => glow.archFill(.5, 1.35, -.16, [1, .47, .12], (u, v) => .7 + v * .7));
  }

  // Gallery: corbels, floor, a parapet with gaps
  for (let i = 0; i < 18; i++) onWall(i / 18 * Math.PI * 2, wall(8.5) - .05, 8.3, () => { box(0, 0, .16, .3, .3, .36, PAINT.stoneDark); box(0, .3, .3, .32, .38, .7, PAINT.trim); });
  const rim = wall(8.5) + .68;
  m.disc(GALLERY - .02, 1.8, rim, 24, PAINT.stoneDark, false, .55); m.band(GALLERY - .02, GALLERY + .26, rim, rim + .04, 24, PAINT.trim); m.disc(GALLERY + .26, 1.6, rim + .04, 24, PAINT.stone);
  for (let i = 0; i < 18; i++) onWall(i / 18 * Math.PI * 2 + .09, rim - .12, GALLERY + .26, () => { box(0, 0, 0, .62, .42, .24, PAINT.stone); if (i % 2) box(0, .42, 0, .6, .34, .26, PAINT.trim, .92); });

  // Library: eight tall lit windows between timber posts
  m.band(LIBRARY - .3, LIBRARY + .55, DRUM + .02, DRUM, 16, PAINT.stone);
  m.band(LIBRARY + .5, EAVE, DRUM - .2, DRUM - .2, 16, PAINT.dark);
  glow.band(LIBRARY + .55, EAVE - .35, DRUM - .13, DRUM - .13, 16, [1, .47, .12], .75, 1.35);
  for (let i = 0; i < 8; i++) {
    onWall((i + .5) / 8 * Math.PI * 2, DRUM - .02, LIBRARY, () => { box(0, 0, 0, .34, EAVE - LIBRARY, .34, PAINT.woodDark); box(0, .5, .1, .44, .14, .3, PAINT.wood); box(0, 2.45, .16, .3, .5, .5, PAINT.wood, 1.25); });
    onWall(i / 8 * Math.PI * 2, DRUM - .16, LIBRARY, () => { box(0, .5, .05, 1.35, .12, .24, PAINT.wood); box(0, EAVE - LIBRARY - .4, .05, 1.35, .4, .2, PAINT.wood); for (const x of [-.25, .25]) box(x, .6, .06, .05, 2.2, .06, PAINT.iron); box(0, 1.6, .06, 1.2, .05, .06, PAINT.iron); });
  }

  // Spire, with gold trims and a finial
  const flare = t => 2.85 * Math.pow(1 - t, 1.25) + .16 * (1 - t);
  m.disc(EAVE - .02, DRUM - .3, 2.95, 20, PAINT.woodDark, false, .6);
  m.tiles({ y0: EAVE, y1: 17.7, rows: 17, around: 22, radius: flare });
  m.band(EAVE - .06, EAVE + .04, 3.0, 3.03, 20, PAINT.gold);
  m.band(17.2, 17.5, .2, .24, 8, PAINT.gold); m.band(17.5, TOWER_TOP, .13, .01, 6, PAINT.gold); m.band(17.72, 17.86, .13, .26, 8, PAINT.gold); m.band(17.86, 18, .26, .06, 8, PAINT.gold);
  for (const a of [0, Math.PI * 2 / 3, -Math.PI * 2 / 3]) onWall(a, 1.62, 13.5, () => { // dormers
    box(0, 0, .1, .8, .75, .9, PAINT.woodDark); m.archFrame(.4, .62, .08, .58, 0, PAINT.wood);
    m.quad([-.55, .62, .72], [0, 1.25, .72], [0, 1.25, -.9], [-.55, .62, -.6], PAINT.slate, [1, 1.3, .9, .7]); m.quad([0, 1.25, .72], [.55, .62, .72], [.55, .62, -.6], [0, 1.25, -.9], PAINT.slate, [1.3, 1, .7, .9]); m.tri([-.5, .66, .6], [.5, .66, .6], [0, 1.2, .6], PAINT.wood);
    glow.onWall(a, 1.62, 13.5, () => glow.archFill(.4, .62, .565, [1, .47, .12], () => 1.15));
  });

  // Side turret growing out of the shaft
  at(Math.sin(TURRET.angle) * TURRET.out, 0, Math.cos(TURRET.angle) * TURRET.out, TURRET.angle, () => {
    const { radius: r, y0, y1 } = TURRET;
    m.band(y0 - 1.3, y0, .08, r + .1, 10, PAINT.stoneDark, .5, .95); m.band(y0, y0 + .2, r + .14, r + .14, 10, PAINT.trim);
    m.band(y0, y1, r - .06, r - .06, 10, PAINT.mortar, .7, .7);
    m.roundWall({ y0: y0 + .2, y1, courses: 10, around: 8, radius: () => r, rgb: PAINT.stone, relief: .05, skip: (a, lo, hi) => near(a, 0) < .4 && hi > 7.6 && lo < 8.7 });
    onWall(0, r - .02, 7.65, () => m.archFrame(.36, 1, .13, .12, .15));
    glow.at(Math.sin(TURRET.angle) * TURRET.out, 0, Math.cos(TURRET.angle) * TURRET.out, TURRET.angle, () => glow.onWall(0, r - .02, 7.65, () => glow.archFill(.36, 1, -.02, [1, .47, .12], (u, v) => .8 + v * .6)));
    m.band(y1 - .05, y1 + .15, r + .1, r + .2, 10, PAINT.trim); m.disc(y1, .3, r + .38, 12, PAINT.woodDark, false, .6);
    m.tiles({ y0: y1 + .1, y1: 13.6, rows: 9, around: 12, radius: t => (r + .42) * Math.pow(1 - t, 1.15) }); m.band(13.45, 14.05, .08, .01, 6, PAINT.gold);
  });

  // Ivy up the front left and round the back
  for (const [a0, a1, top, n] of [[-.62, -1.05, 7.4, 150], [-.95, -.7, 5.2, 110], [-1.3, -1.5, 8.2, 130], [2.5, 2.9, 6.5, 90], [.62, .7, 3.2, 60]])
    m.ivy(s => [a0 + (a1 - a0) * s + Math.sin(s * 9) * .1, .4 + s * (top - .4), wall(.4 + s * top) + (s < .5 ? .1 : .04)], n, .75, .19);
  return { stone: m.geometry(), light: glow.geometry(), triangles: m.triangles + glow.triangles };
}

export function createGrimoireTower() {
  const { stone, light } = towerGeometry(), root = new THREE.Group(); root.name = 'Grimoire Tower';
  const tower = new THREE.Mesh(stone, masonryMaterial()); tower.castShadow = tower.receiveShadow = true;
  // The camera tests walls by raycast every frame: test a plain drum instead of thousands of stones.
  const proxy = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.9, 13, 10).translate(0, 6.5, 0));
  tower.raycast = (ray, hits) => { proxy.matrixWorld = tower.matrixWorld; proxy.raycast(ray, hits); };
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), windows = new THREE.Mesh(light, lit); windows.raycast = () => {};
  // Loose pages, each folded along its middle, drifting round the library.
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute([-.22, -.3, .1, 0, -.3, 0, 0, .3, 0, -.22, .3, .1, .22, -.3, .1, .22, .3, .1], 3)); sheet.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2]); sheet.computeVertexNormals();
  const pages = new THREE.InstancedMesh(sheet, new THREE.MeshBasicMaterial({ color: 0xffedc0, side: THREE.DoubleSide }), PAGES);
  pages.frustumCulled = false; pages.raycast = () => {};
  root.add(tower, windows, pages);
  const page = new THREE.Object3D();
  return {
    root,
    /** daylight 0..1: the windows burn brighter at night. */
    update(elapsed, daylight) {
      lit.color.setScalar(1 - daylight * .12); pages.material.color.setRGB(1, .86, .56).multiplyScalar(.45 + daylight * .35);
      for (let i = 0; i < PAGES; i++) {
        const k = i / PAGES, a = k * Math.PI * 2 * 3 + elapsed * (.16 + (i % 3) * .05), rise = (k * 5 + elapsed * .025) % 1, r = 3.7 + Math.sin(elapsed * .5 + i * 2.1) * .45 - rise * .5;
        page.position.set(Math.sin(a) * r, 6.2 + rise * 8 + Math.sin(elapsed * 1.1 + i) * .25, Math.cos(a) * r);
        page.rotation.set(Math.sin(elapsed * .9 + i) * .5, a + elapsed * .3, Math.cos(elapsed * .7 + i * 1.7) * .6);
        page.scale.setScalar(Math.min(1, rise * 8, (1 - rise) * 8)); page.updateMatrix(); pages.setMatrixAt(i, page.matrix);
      }
      pages.instanceMatrix.needsUpdate = true;
    },
  };
}
