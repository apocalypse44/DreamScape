// Draws the Tower's wind magic (models/wildMagic.js): the gale, the leaf pile, the wind vent, the chimes, the quiet
// cairn and the lost pages. All shapes are built in code, so there is nothing to download.
import { Burst, sfx } from './fx.js';
import { CHIMES, VENT } from '../models/wildMagic.js';

const paint = hex => new THREE.Color(hex).convertSRGBToLinear(); // the renderer outputs sRGB
const LEAVES = 150, STREAKS = 70, DRAFT = 60;
const FAR = 140; // past this the whole set is hidden

function pageTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 96; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f3e3b4'; ctx.fillRect(0, 0, 96, 128);
  ctx.strokeStyle = '#8a6a2c'; ctx.lineWidth = 4; ctx.strokeRect(6, 6, 84, 116);
  ctx.fillStyle = '#2f7d78'; ctx.font = 'bold 44px serif'; ctx.textAlign = 'center'; ctx.fillText('ᛉ', 48, 58);
  ctx.fillStyle = '#6b5836'; for (let y = 76; y < 112; y += 9) ctx.fillRect(18, y, 60 - (y % 2) * 14, 3);
  const texture = new THREE.CanvasTexture(canvas); texture.encoding = THREE.sRGBEncoding;
  return texture;
}
const points = (count, color, size) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const mesh = new THREE.Points(geometry, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  mesh.frustumCulled = false;
  return mesh;
};

export function createWildMagicView({ scene, model, groundAt }) {
  const { sites } = model;
  const root = new THREE.Group(); root.name = 'Grimoire Tower wild magic'; scene.add(root);
  const colliders = [], grounded = []; // grounded: [object, x, z], re-seated when the terrain changes
  const seat = (object, x, z) => { object.position.set(x, groundAt(x, z), z); grounded.push([object, x, z]); root.add(object); return object; };
  const stone = new THREE.MeshStandardMaterial({ color: paint(0x8a8f86), roughness: .9, flatShading: true });
  const wood = new THREE.MeshStandardMaterial({ color: paint(0x5b4630), roughness: .95 });
  const brass = new THREE.MeshStandardMaterial({ color: paint(0xd8b45a), roughness: .35, metalness: .6, emissive: 0x2a1c04 });
  const dummy = new THREE.Object3D();

  // Leaf pile: one instanced draw; a gale throws every leaf along its own arc, then they fade by shrinking.
  let leaves = null, blow = -1, blowYaw = 0;
  const leafSeed = Array.from({ length: LEAVES }, () => { const r = Math.sqrt(Math.random()) * 1.7, a = Math.random() * Math.PI * 2;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: .05 + (1 - r / 1.7) * .75 * Math.random(), turn: Math.random() * 6.3, tilt: Math.random() * 1.6 - .8, speed: 5 + Math.random() * 7, up: 2 + Math.random() * 4, spread: Math.random() * 1.4 - .7 }; });
  if (sites.leaves) {
    const shape = new THREE.Shape(); shape.moveTo(0, -.2); shape.quadraticCurveTo(.17, 0, 0, .24); shape.quadraticCurveTo(-.17, 0, 0, -.2);
    leaves = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape, 4).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), LEAVES);
    leafSeed.forEach((_, i) => leaves.setColorAt(i, paint([0xc9682a, 0xd99a35, 0xa8442a, 0x8c7a35][i % 4])));
    leaves.frustumCulled = false;
    seat(leaves, sites.leaves.x, sites.leaves.z);
  }
  function drawLeaves() {
    if (!leaves) return;
    leaves.visible = blow < 2.4;
    if (!leaves.visible) return;
    leafSeed.forEach((s, i) => {
      const t = Math.max(0, blow), a = blowYaw + s.spread;
      dummy.position.set(s.x - Math.sin(a) * s.speed * t, Math.max(.05, s.y + s.up * t - 3 * t * t), s.z - Math.cos(a) * s.speed * t);
      dummy.rotation.set(s.tilt + t * 7, s.turn + t * 5, 0); dummy.scale.setScalar(Math.max(.001, 1 - t / 2.4)); dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
    });
    leaves.instanceMatrix.needsUpdate = true;
  }

  // Wind vent: a ring of low stones round a carved disc, with air rising out of it (a wisp asleep, a column awake).
  let draft = null, disc = null;
  if (sites.vent) {
    const vent = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, rock = new THREE.Mesh(new THREE.DodecahedronGeometry(.34 + (i % 3) * .07), stone);
      rock.position.set(Math.cos(a) * 2.5, .12, Math.sin(a) * 2.5); rock.rotation.set(i, i * 2, 0); vent.add(rock);
    }
    disc = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.8, 40), new THREE.MeshBasicMaterial({ color: 0x9ff5e6, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = .08; vent.add(disc);
    draft = points(DRAFT, 0xc9fff4, .16); vent.add(draft);
    seat(vent, sites.vent.x, sites.vent.z);
  }
  const draftSeed = Array.from({ length: DRAFT }, () => [Math.random() * 6.3, .3 + Math.random() * 1.4, Math.random(), .6 + Math.random() * .8]);

  // Three chimes on crooked posts, facing each other; each swings when rung and glows until the breath runs out.
  const chimes = (sites.chimes?.posts ?? []).map((post, i) => {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .11, 2.9, 7), wood); pole.position.y = 1.45; group.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, 1), wood); arm.position.set(0, 2.8, .42); group.add(arm);
    const bell = new THREE.Group(); bell.position.set(0, 2.76, .8); group.add(bell);
    const metal = brass.clone();
    for (let k = 0; k < 4; k++) {
      const length = .5 + k * .12 + i * .1, tube = new THREE.Mesh(new THREE.CylinderGeometry(.032, .032, length, 7), metal);
      tube.position.set((k - 1.5) * .13, -.1 - length / 2, 0); bell.add(tube);
    }
    group.rotation.y = Math.atan2(sites.chimes.x - post.x, sites.chimes.z - post.z);
    seat(group, post.x, post.z); colliders.push({ x: post.x, z: post.z, radius: .2 });
    return { bell, metal, swing: 0 };
  });

  // The quiet page's cairn: the only sign of it until the traveller stands still.
  if (sites.still) {
    const cairn = new THREE.Group(); let y = 0;
    for (const [r, h] of [[.55, .36], [.42, .3], [.3, .24], [.18, .18]]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r), stone); rock.scale.y = h / r / 1.4; rock.position.set(0, y + h / 2, 0); rock.rotation.y = r * 9; cairn.add(rock); y += h * .8;
    }
    const at = { x: sites.still.x + 1.6, z: sites.still.z }; // beside the page, so the page itself can be walked into
    seat(cairn, at.x, at.z); colliders.push({ ...at, radius: .5 });
  }

  // Lost pages: a slowly turning sheet with a soft beam. Meshes are made once per page id.
  const sheet = new THREE.PlaneGeometry(.55, .74), beamShape = new THREE.CylinderGeometry(.04, .2, 5, 8, 1, true), texture = pageTexture();
  const pages = new Map(model.pages.map(({ id }) => {
    const group = new THREE.Group();
    const paper = new THREE.Mesh(sheet, new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, transparent: true }));
    const beam = new THREE.Mesh(beamShape, new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    group.add(paper, beam); root.add(group);
    return [id, { group, paper, beam }];
  }));
  const pickup = new Burst(scene, { color: 0xffe9a0, count: 70, speed: [1, 4], up: [2, 6], life: 1.1, systems: 2 });

  // The gale itself: streaks that spiral out along the throw. After all five pages it also follows a sprint.
  const gale = points(STREAKS, 0xd6fff6, .2); root.add(gale);
  const galeSeed = Array.from({ length: STREAKS }, () => [Math.random() * 2 - 1, Math.random() * 6.3, .4 + Math.random() * .6]);
  const thrown = { t: 1, x: 0, y: 0, z: 0, yaw: 0, range: 13, spread: .6 };
  const trail = points(40, 0xc9fff4, .14); scene.add(trail); // follows the traveller anywhere, so it is not under root
  const trailAge = new Float32Array(40).fill(1); let trailNext = 0, trailClock = 0;

  let time = 0, version = null;
  return {
    root, colliders,
    /** What a gale touched (model.cast's result): the throw, the leaves, the bells. */
    cast(from, yaw, result) {
      Object.assign(thrown, { t: 0, x: from.x, y: from.y - .7, z: from.z, yaw, range: result.range, spread: result.strong ? 1.1 : .5 });
      gale.material.color.set(result.strong ? 0xffb3a0 : 0xd6fff6);
      sfx.gale(result.strong);
      for (const hit of result.hit) {
        if (hit === 'leaves') { blow = 0; blowYaw = yaw; }
        if (hit.startsWith('chime-')) { const i = Number(hit.slice(6)); chimes[i].swing = 1; sfx.chime(i); }
      }
    },
    taken(at) { pickup.fire(at); sfx.pickup(); },
    update(dt, player, terrainVersion, sprinting) {
      time += dt; pickup.update(dt);
      const p = trail.geometry.attributes.position.array; let live = false;
      if (model.complete && sprinting && (trailClock += dt) > .04) {
        trailClock = 0; trailAge[trailNext] = 0;
        p.set([player.position.x + (Math.random() - .5) * .8, player.position.y - 1.9 + Math.random() * 1.5, player.position.z + (Math.random() - .5) * .8], trailNext * 3);
        trailNext = (trailNext + 1) % 40;
      }
      for (let i = 0; i < 40; i++) { trailAge[i] += dt; if (trailAge[i] < 1) { p[i * 3 + 1] += dt * .6; live = true; } else p[i * 3 + 1] = -999; }
      trail.visible = live; trail.material.opacity = .7; if (live) trail.geometry.attributes.position.needsUpdate = true;

      // A gale can be thrown anywhere; the rest of the set only draws near the Tower.
      const close = Math.hypot(player.position.x, player.position.z) < FAR;
      root.visible = close || thrown.t < 1;
      if (!root.visible) return;
      if (version !== terrainVersion) { version = terrainVersion; for (const [o, x, z] of grounded) o.position.y = groundAt(x, z); }

      thrown.t = Math.min(1, thrown.t + dt / .55); gale.visible = thrown.t < 1;
      if (gale.visible) {
        const g = gale.geometry.attributes.position.array;
        galeSeed.forEach(([side, phase, speed], i) => {
          const d = thrown.range * thrown.t * speed, a = thrown.yaw + side * thrown.spread, swirl = .25 + d * .05;
          g[i * 3] = thrown.x - Math.sin(a) * d + Math.cos(phase + d) * swirl;
          g[i * 3 + 1] = thrown.y + Math.sin(phase + d) * swirl;
          g[i * 3 + 2] = thrown.z - Math.cos(a) * d + Math.sin(phase + d * .7) * swirl;
        });
        gale.geometry.attributes.position.needsUpdate = true; gale.material.opacity = 1 - thrown.t;
      }
      if (blow >= 0) blow += dt;
      if (!model.cleared) blow = -1; else if (blow < 0) blow = 9; // cleared in a save: already gone
      drawLeaves();
      if (draft) {
        const awake = Math.min(1, model.ventAwake), height = awake ? (model.ventWild ? VENT.chaosLift : VENT.calmLift) + 1 : 1.4;
        const g = draft.geometry.attributes.position.array;
        draftSeed.forEach((s, i) => {
          s[2] = (s[2] + dt * s[3] * (awake ? 1.3 : .25)) % 1;
          const a = s[0] + time * (awake ? 3 : .6) + s[2] * 4;
          g[i * 3] = Math.cos(a) * s[1]; g[i * 3 + 1] = s[2] * height; g[i * 3 + 2] = Math.sin(a) * s[1];
        });
        draft.geometry.attributes.position.needsUpdate = true;
        draft.material.opacity = .3 + awake * .6; disc.material.opacity = .22 + awake * .5 + Math.sin(time * 2) * .06;
        const tint = awake && model.ventWild ? 0xff9a88 : 0xc9fff4; draft.material.color.set(tint); disc.material.color.set(tint);
      }
      chimes.forEach((c, i) => {
        c.swing = Math.max(0, c.swing - dt / 3);
        c.bell.rotation.x = Math.sin(time * 9 + i) * c.swing * .6 + Math.sin(time * 1.3 + i) * .04;
        c.metal.emissive.setHex(model.isRung(i) ? 0x8a6418 : 0x2a1c04);
      });
      const open = new Map(model.pages.map(page => [page.id, page]));
      for (const [id, { group, paper, beam }] of pages) {
        const page = open.get(id); group.visible = Boolean(page && page.show > 0);
        if (!group.visible) continue;
        group.position.set(page.x, page.y + Math.sin(time * 1.8 + page.x) * .1, page.z); paper.rotation.y = time * .9;
        paper.material.opacity = page.show; beam.material.opacity = .16 * page.show;
      }
    },
    reset() { blow = -1; thrown.t = 1; version = null; for (const c of chimes) c.swing = 0; },
  };
}
