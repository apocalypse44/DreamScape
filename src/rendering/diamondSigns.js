// Diamond fingerposts (Phase 6): timber posts at the gate, the quarry's south junction and the Row,
// each with one pointed board per destination, turned to point at it. The name reads from both sides.
// Layout: FINGERPOSTS in src/models/diamondStory.js.
import { goldPaint, paint } from './gems.js';
import { fingerposts } from '../models/diamondStory.js';
import { signTexture } from './signs.js';

// kingdom: world.diamond. surfaceHeight(x, z): drawn ground.
export function buildDiamondSigns({ scene, kingdom, surfaceHeight }) {
  const root = new THREE.Group(); root.name = 'diamond-signs'; scene.add(root);
  const colliders = [];
  const wood = paint(0x6a4a2c);
  const brass = goldPaint();
  for (const post of fingerposts(kingdom)) {
    const y = surfaceHeight(post.x, post.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 3.6, 8), wood);
    pole.position.set(post.x, y + 1.8, post.z); pole.castShadow = true;
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), brass); cap.scale.y = 1.4; cap.position.set(post.x, y + 3.8, post.z);
    root.add(pole, cap);
    colliders.push({ x: post.x, z: post.z, radius: 0.3 });
    post.boards.forEach((b, i) => {
      const arm = new THREE.Group();
      arm.position.set(post.x, y + 3.25 - i * 0.52, post.z);
      arm.rotation.y = b.yaw - Math.PI / 2;            // local +x points at the destination
      const face = new THREE.MeshLambertMaterial({ map: signTexture('diamond', [b.label], 2.5, .42, { solid: true, crests: false }) });
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.42, 0.07), wood);
      board.position.x = 1.35;
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0, 0.3, 0.42, 3), wood);   // the pointed end
      tip.rotation.set(0, 0, -Math.PI / 2); tip.scale.z = 0.25; tip.position.x = 2.75;
      board.castShadow = true;
      for (const s of [1, -1]) { const side = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.42), face); side.position.set(1.35, 0, s * 0.037); side.rotation.y = s > 0 ? 0 : Math.PI; arm.add(side); }
      arm.add(board, tip); root.add(arm);
    });
  }
  return { root, colliders };
}
