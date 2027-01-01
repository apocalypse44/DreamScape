import { createGrimoireTower, TOWER_TOP } from './grimoireTower.js';
import { SHRINE } from '../models/quest.js';
import { createGrimoireBook } from '../views/grimoireReveal.js';

const CALM_COLOR = new THREE.Color(0x7fe8ff);
const PAGE_LIGHT = new THREE.Color(0xffd9a0);
const CHAOS_COLOR = new THREE.Color(0xff5a2a);

function createBeam(height, radius, color, opacity) {
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false // stays visible through fog from any biome
    })
  );
  beam.position.y = height / 2;
  return beam;
}

// The shrine tower, and the open grimoire that floats over its spire in the beam.
export function createShrine({ scene, terrainHeight, quest }) {
  const root = new THREE.Group();
  const floating = new THREE.Group();
  const light = new THREE.PointLight(CALM_COLOR, 2, 35);
  const beam = createBeam(160, 0.35, CALM_COLOR, 0.22);
  const color = CALM_COLOR.clone();
  const colliders = [];
  root.position.set(SHRINE.x, terrainHeight(SHRINE.x, SHRINE.z) - 0.2, SHRINE.z);
  light.position.y = -8; // the glow still pools on the plaza, not up at the spire
  floating.add(light, beam);
  root.add(floating);
  scene.add(root);

  const tower = createGrimoireTower(); root.add(tower.root);
  colliders.push({ x: SHRINE.x, z: SHRINE.z, radius: 2.8 });

  // The same book the traveller opens (views/grimoireReveal.js), as tall as a person and lit from within.
  const book = createGrimoireBook(), glowing = []; book.setOpen(1, .3); book.paint(0); book.group.scale.setScalar(4); book.group.rotation.x = .2; floating.add(book.group);
  book.coverArt.parent.remove(book.coverArt); // only the pages glow, never the leather
  book.group.traverse(o => { if (o.isMesh && o.material.emissive && o.material.color.r > .5 && o.material.color.b > .4 && !glowing.includes(o.material)) { o.material.emissiveMap = o.material.map; glowing.push(o.material); } });
  book.left.add(book.coverArt);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.7, .045, 6, 64), new THREE.MeshBasicMaterial({ color: 0xd98a1e, fog: false })); halo.rotation.x = Math.PI / 2 - .2; floating.add(halo);

  return {
    root,
    colliders,
    get bookWorldPosition() {
      root.updateMatrixWorld(true);
      return floating.getWorldPosition(new THREE.Vector3());
    },
    update(dt, elapsed, daylight = 1) {
      tower.update(elapsed, daylight);
      root.position.set(SHRINE.x, terrainHeight(SHRINE.x, SHRINE.z) - 0.2, SHRINE.z);
      color.lerp(quest.wantsChaos() ? CHAOS_COLOR : CALM_COLOR, 1 - Math.exp(-3 * dt));
      // The book pulses while the shrine is speaking, and dims when it is drowned out.
      const glow = !quest.nearShrine ? 0.8 : quest.drowned ? 0.3 : 1.4 + Math.sin(elapsed * 5) * 0.5;
      floating.position.y = TOWER_TOP + 2.2 + Math.sin(elapsed * 1.2) * 0.3;
      floating.rotation.y = elapsed * 0.25;
      light.color.copy(color);
      light.intensity = glow * 2;
      beam.material.color.copy(color);
      for (const material of glowing) {
        material.emissive.copy(PAGE_LIGHT);
        material.emissiveIntensity = glow * .35;
      }
    }
  };
}
