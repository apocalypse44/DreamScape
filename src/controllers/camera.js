const SHOULDER = 0.85; // metres right of the head
// Only solid meshes stop the camera. A ray "hits" a Points cloud anywhere within 1 m of a particle (the Sky Garden's
// motes pulled it into the traveller's head over the Clover summit), and lines and sprites are never walls.
const solid = hits => hits.find(hit => hit.object.isMesh && !hit.object.isSprite);

export function createCameraController({ camera, state, player, chunks, terrainHeight, staticObstacles = [] }) {
  const target = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const candidate = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  raycaster.camera = camera; // a Sprite in an obstacle root throws on a ray without one (then solid() skips it)
  const obstacles = [], hits = [];
  let boomDistance = null;
  function gather() {
    obstacles.length = 0;
    // A 64 m chunk cannot intersect the ~5 m boom from the other side
    // of the world. Keep a generous margin for decorations past its edge.
    for (const chunk of chunks.values()) {
      if (Math.abs(chunk.position.x - player.position.x) <= 80 &&
          Math.abs(chunk.position.z - player.position.z) <= 80) obstacles.push(chunk);
    }
    obstacles.push(...staticObstacles);
    obstacles.forEach(chunk => chunk.updateMatrixWorld(true));
  }
  return {
    /** Metres of open space from `from` along unit `dir` (up to `far`), against the walls the camera avoids. */
    clearance(from, dir, far) {
      gather(); raycaster.set(from, dir); raycaster.near = 0; raycaster.far = far; hits.length = 0;
      return solid(raycaster.intersectObjects(obstacles, true, hits))?.distance ?? far;
    },
    update(dt = 1 / 60) {
      camera.rotation.order = 'YXZ';
      camera.rotation.set(state.pitch, state.yaw, 0);
      // Over-the-shoulder: the boom pivots right of the head, so the character sits left of
      // centre and screen centre points at the world ahead, not the player.
      direction.set(1, 0, 0).applyEuler(camera.rotation);
      gather();
      raycaster.set(player.position, direction);
      raycaster.near = 0;
      raycaster.far = SHOULDER + 0.3;
      hits.length = 0;
      const wall = solid(raycaster.intersectObjects(obstacles, true, hits));
      const shoulder = wall ? Math.max(0, wall.distance - 0.3) : SHOULDER;
      target.copy(player.position).addScaledVector(direction, shoulder);
      target.y += 0.1;
      direction.set(0, 0, 1).applyEuler(camera.rotation);
      let distance = 3.8;
      raycaster.set(target, direction);
      raycaster.near = 0;
      raycaster.far = distance + 0.25;
      hits.length = 0;
      const hit = solid(raycaster.intersectObjects(obstacles, true, hits));
      if (hit) distance = Math.max(0.1, hit.distance - 0.3);
      // Keep the camera boom above the ground even on back-facing slopes.
      for (let step = 0.15; step <= distance; step += 0.15) {
        candidate.copy(target).addScaledVector(direction, step);
        if (candidate.y < terrainHeight(candidate.x, candidate.z) + 0.25) {
          distance = Math.max(0.1, step - 0.15);
          break;
        }
      }
      // Pull in immediately to avoid walls; ease back out once clear so
      // passing a post or doorway does not make the camera pop backward.
      boomDistance = boomDistance === null || distance < boomDistance ? distance
        : boomDistance + (distance - boomDistance) * (1 - Math.exp(-8 * dt));
      camera.position.copy(target).addScaledVector(direction, boomDistance);
      return boomDistance;
    }
  };
}
