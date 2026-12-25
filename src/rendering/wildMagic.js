// Draws the open world's wind magic (models/wildMagic.js): the gale, each place it acts on (piles, vents, bells, fire urns,
// dandelion clock, prism vane, quiet cairns) and the lost pages. All shapes are built in code: nothing to download.
import { Burst, sfx } from './fx.js';
import { SITES, VANE, VENT } from '../models/wildMagic.js';

const paint = hex => new THREE.Color(hex).convertSRGBToLinear(); // the renderer outputs sRGB
const LEAVES = 150, STREAKS = 70, DRAFT = 60, SEED_COUNT = 90, TRAIL = 40;
const FAR = 120; // past this a place is hidden and not updated
const PILE = {
  leaves: [0xc9682a, 0xd99a35, 0xa8442a, 0x8c7a35], petals: [0xc8324a, 0xe0607a, 0xf2a0ae, 0x9c1f3a],
  sand: [0xd9b26a, 0xc79a50, 0xe8cb8c, 0xb3863f], ash: [0x6d7280, 0x8e95a6, 0x4d5260, 0xb9c0d0],
};
const TRAILS = { hub: 0xc9fff4, clover: 0xa8f07a, heart: 0xff9db0, diamond: 0xffe08a, spade: 0xc3b4ff };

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
const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

export function createWildMagicView({ scene, model, groundAt }) {
  const { sites } = model;
  const root = new THREE.Group(); root.name = 'Wild magic'; scene.add(root);
  const colliders = [];
  const stone = new THREE.MeshStandardMaterial({ color: paint(0x8a8f86), roughness: .9, flatShading: true });
  const wood = new THREE.MeshStandardMaterial({ color: paint(0x5b4630), roughness: .95 });
  const brass = new THREE.MeshStandardMaterial({ color: paint(0xd8b45a), roughness: .35, metalness: .6, emissive: 0x2a1c04 });
  const clay = new THREE.MeshStandardMaterial({ color: paint(0x9a4a34), roughness: .85, flatShading: true });
  const dummy = new THREE.Object3D();
  const views = []; // one per place: { id, site, group, seats: [[object, x, z]], update(dt, time), struck?(hit, yaw) }

  // A place's parts sit on the ground under them, re-seated when the terrain changes.
  function place(id, build) {
    const group = new THREE.Group(), seats = []; root.add(group);
    const seat = (object, x, z) => { object.position.set(x, groundAt(x, z), z); seats.push([object, x, z]); group.add(object); return object; };
    views.push({ id, site: sites[id], group, seats, version: null, ...build(seat, model, () => model.place(id), sites[id]) });
  }

  // Pile: one instanced draw; a gale throws every leaf along its own arc, then they fade by shrinking.
  const leafShape = new THREE.Shape(); leafShape.moveTo(0, -.2); leafShape.quadraticCurveTo(.17, 0, 0, .24); leafShape.quadraticCurveTo(-.17, 0, 0, -.2);
  const leafGeometry = new THREE.ShapeGeometry(leafShape, 4).rotateX(-Math.PI / 2);
  const leafSeed = Array.from({ length: LEAVES }, () => { const r = Math.sqrt(Math.random()) * 1.7, a = Math.random() * Math.PI * 2;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: .05 + (1 - r / 1.7) * .75 * Math.random(), turn: Math.random() * 6.3, tilt: Math.random() * 1.6 - .8, speed: 5 + Math.random() * 7, up: 2 + Math.random() * 4, spread: Math.random() * 1.4 - .7 }; });
  const pile = (seat, _, state, site) => {
    const id = Object.keys(sites).find(key => sites[key] === site);
    const leaves = new THREE.InstancedMesh(leafGeometry, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), LEAVES);
    leafSeed.forEach((_, i) => leaves.setColorAt(i, paint(PILE[id][i % 4])));
    leaves.frustumCulled = false; seat(leaves, site.x, site.z);
    let blow = -1, yaw = 0, drawn = null;
    return {
      struck(_, from) { blow = 0; yaw = from; },
      reset() { blow = -1; },
      update(dt) {
        if (blow >= 0) blow += dt;
        if (!state().open) blow = -1; else if (blow < 0) blow = 9; // cleared in a save: already gone
        leaves.visible = blow < 2.4;
        if (!leaves.visible || drawn === blow) return; // at rest the matrices are already right
        drawn = blow;
        leafSeed.forEach((s, i) => {
          const t = Math.max(0, blow), a = yaw + s.spread;
          dummy.position.set(s.x - Math.sin(a) * s.speed * t, Math.max(.05, s.y + s.up * t - 3 * t * t), s.z - Math.cos(a) * s.speed * t);
          dummy.rotation.set(s.tilt + t * 7, s.turn + t * 5, 0); dummy.scale.setScalar(Math.max(.001, 1 - t / 2.4)); dummy.updateMatrix();
          leaves.setMatrixAt(i, dummy.matrix);
        });
        leaves.instanceMatrix.needsUpdate = true;
      },
    };
  };

  // Vent: a ring of low stones round a carved disc, with air rising out of it (a wisp asleep, a column awake).
  const draftSeed = Array.from({ length: DRAFT }, () => [Math.random() * 6.3, .3 + Math.random() * 1.4, Math.random(), .6 + Math.random() * .8]);
  const vent = (seat, _, state, site) => {
    const group = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, rock = new THREE.Mesh(new THREE.DodecahedronGeometry(.34 + (i % 3) * .07), stone);
      rock.position.set(Math.cos(a) * 2.5, .12, Math.sin(a) * 2.5); rock.rotation.set(i, i * 2, 0); group.add(rock);
    }
    const disc = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.8, 40), glow(0x9ff5e6, .3));
    disc.rotation.x = -Math.PI / 2; disc.position.y = .08; group.add(disc);
    const draft = points(DRAFT, 0xc9fff4, .16), rise = Array.from(draftSeed, s => s[2]); group.add(draft);
    seat(group, site.x, site.z);
    return { update(dt, time) {
      const awake = Math.min(1, state().awake), wild = state().wild, height = awake ? (wild ? VENT.chaosLift : VENT.calmLift) + 1 : 1.4;
      const g = draft.geometry.attributes.position.array;
      draftSeed.forEach(([phase, radius, , speed], i) => {
        rise[i] = (rise[i] + dt * speed * (awake ? 1.3 : .25)) % 1;
        const a = phase + time * (awake ? 3 : .6) + rise[i] * 4;
        g[i * 3] = Math.cos(a) * radius; g[i * 3 + 1] = rise[i] * height; g[i * 3 + 2] = Math.sin(a) * radius;
      });
      draft.geometry.attributes.position.needsUpdate = true;
      draft.material.opacity = .3 + awake * .6; disc.material.opacity = .22 + awake * .5 + Math.sin(time * 2) * .06;
      const tint = awake && wild ? 0xff9a88 : 0xc9fff4; draft.material.color.set(tint); disc.material.color.set(tint);
    } };
  };

  // Bells on crooked posts, facing each other; each swings when rung and glows until the breath runs out. Ordered bells
  // (Spade) stand short, middle and tall, so the order can be seen.
  const bells = (seat, _, state, site) => {
    const { ordered } = SITES[Object.keys(sites).find(key => sites[key] === site)];
    const parts = site.posts.map((post, i) => {
      const group = new THREE.Group(), tall = ordered ? 1.9 + i * 1.1 : 2.9;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .11, tall, 7), wood); pole.position.y = tall / 2; group.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, 1), wood); arm.position.set(0, tall - .1, .42); group.add(arm);
      const bell = new THREE.Group(); bell.position.set(0, tall - .14, .8); group.add(bell);
      const metal = brass.clone();
      if (ordered) {
        const size = .2 + i * .07, dome = new THREE.Mesh(new THREE.CylinderGeometry(size * .45, size, size * 1.8, 12, 1, true), metal);
        metal.side = THREE.DoubleSide; dome.position.y = -size; bell.add(dome);
      } else for (let k = 0; k < 4; k++) {
        const length = .5 + k * .12 + i * .1, tube = new THREE.Mesh(new THREE.CylinderGeometry(.032, .032, length, 7), metal);
        tube.position.set((k - 1.5) * .13, -.1 - length / 2, 0); bell.add(tube);
      }
      group.rotation.y = Math.atan2(site.x - post.x, site.z - post.z);
      seat(group, post.x, post.z); colliders.push({ x: post.x, z: post.z, radius: .2 });
      return { bell, metal, swing: 0 };
    });
    return {
      struck({ post }) { parts[post].swing = 1; sfx.chime(ordered ? 2 - post : post); },
      reset() { for (const c of parts) c.swing = 0; },
      update(dt, time) { parts.forEach((c, i) => {
        c.swing = Math.max(0, c.swing - dt / 3);
        c.bell.rotation.x = Math.sin(time * 9 + i) * c.swing * .6 + Math.sin(time * 1.3 + i) * .04;
        c.metal.emissive.setHex(state().rung.has(i) ? 0x8a6418 : 0x2a1c04);
      }); },
    };
  };

  // Fire urns: embers sulk in the bowl until a calm gale feeds them.
  const flameGeometry = new THREE.ConeGeometry(.3, 1, 7, 1, true).translate(0, .5, 0);
  const urns = (seat, _, state, site) => {
    const parts = site.posts.map(post => {
      const group = new THREE.Group();
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.5, .28, .55, 9), clay); bowl.position.y = .85; group.add(bowl);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(.16, .34, .6, 9), clay); foot.position.y = .3; group.add(foot);
      const coals = new THREE.Mesh(new THREE.CircleGeometry(.42, 12), new THREE.MeshBasicMaterial({ color: paint(0xe8481a), transparent: true, toneMapped: false })); coals.rotation.x = -Math.PI / 2; coals.position.y = 1.14; group.add(coals);
      const flames = [0, 1, 2].map(k => { const f = new THREE.Mesh(flameGeometry, new THREE.MeshBasicMaterial({ color: paint(k ? 0xff6a1a : 0xffb43a), transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); f.position.set(Math.cos(k * 2.1) * .12, 1.1, Math.sin(k * 2.1) * .12); group.add(f); return f; });
      seat(group, post.x, post.z); colliders.push({ x: post.x, z: post.z, radius: .5 });
      return { coals, flames, fire: 0 };
    });
    return {
      struck({ snuffed }) { snuffed ? sfx.whoosh() : sfx.gale(false); },
      update(dt, time) { parts.forEach((u, i) => {
        u.fire += ((state().rung.has(i) ? 1 : 0) - u.fire) * Math.min(1, dt * 5);
        u.coals.material.opacity = .35 + u.fire * .4 + Math.sin(time * 2 + i) * .1;
        u.flames.forEach((f, k) => { f.visible = u.fire > .03; f.scale.set(u.fire, u.fire * (1 + .25 * Math.sin(time * (9 + k * 2) + i + k)), u.fire); });
      }); },
    };
  };

  // Dandelion clock, taller than the traveller: its seeds fly off in a drifting ribbon and settle where the page is.
  const seedAt = Array.from({ length: SEED_COUNT }, (_, i) => { const y = 1 - 2 * (i + .5) / SEED_COUNT, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r * .75, y * .75, Math.sin(a) * r * .75, Math.random()]; });
  const seeds = (seat, _, state, site) => {
    const group = new THREE.Group(), stem = new THREE.Mesh(new THREE.CylinderGeometry(.05, .08, 2.6, 7), new THREE.MeshStandardMaterial({ color: paint(0x6f9a4a), roughness: .9 }));
    stem.position.y = 1.3; group.add(stem);
    const heart = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), wood); heart.position.y = 2.65; group.add(heart);
    for (let i = 0; i < 6; i++) { const leaf = new THREE.Mesh(leafGeometry, stem.material); leaf.scale.set(2, 1, 4); leaf.rotation.y = i * 1.05; leaf.position.set(Math.sin(i * 1.05) * .7, .06, Math.cos(i * 1.05) * .7); group.add(leaf); }
    const fluff = points(SEED_COUNT, 0xffffff, .2); fluff.material.opacity = .85; fluff.material.blending = THREE.NormalBlending; group.add(fluff);
    seat(group, site.x, site.z); colliders.push({ x: site.x, z: site.z, radius: .25 });
    return { update(dt, time) {
      const t = Math.max(0, state().t), g = fluff.geometry.attributes.position.array, drop = groundAt(site.land.x, site.land.z) - group.position.y;
      seedAt.forEach(([x, y, z, late], i) => {
        const k = Math.min(1, Math.max(0, t * 1.35 - late * .35)), e = k * k * (3 - 2 * k), sway = Math.sin(time * 1.6 + i) * .7 * Math.sin(Math.PI * k);
        g[i * 3] = x + (site.land.x - site.x) * e + sway; g[i * 3 + 1] = 2.65 + y + Math.sin(Math.PI * e) * 3 + (drop - 2.2) * e; g[i * 3 + 2] = z + (site.land.z - site.z) * e + sway * .6;
      });
      fluff.geometry.attributes.position.needsUpdate = true;
    } };
  };

  // Prism vane: a pinwheel whose light turns a sixth of a circle for each calm gale, two for a wild one.
  const vane = (seat, _, state, site) => {
    const group = new THREE.Group(), head = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .14, 1.9, 8), stone); pole.position.y = .95; group.add(pole);
    const glass = new THREE.MeshStandardMaterial({ color: paint(0xcfe9ff), emissive: 0x2a4f70, roughness: .15, metalness: .1, flatShading: true });
    const prism = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .8, 3), glass); prism.position.y = 2.1; head.add(prism);
    for (let i = 0; i < 4; i++) { const sail = new THREE.Mesh(new THREE.BoxGeometry(.5, .32, .03), brass); sail.position.set(Math.cos(i * Math.PI / 2) * .62, 2.1, Math.sin(i * Math.PI / 2) * .62); sail.rotation.y = -i * Math.PI / 2 + .5; head.add(sail); }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.05, .12, 6.6, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 3.3), new THREE.MeshBasicMaterial({ color: paint(0xffc23a), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); beam.position.y = 1.75; head.add(beam);
    group.add(head); seat(group, site.x, site.z); colliders.push({ x: site.x, z: site.z, radius: .3 });
    const crystal = new THREE.Group(), lit = glass.clone();
    for (const [x, h, tilt] of [[0, 2.2, 0], [.5, 1.3, -.35], [-.5, 1.1, .4]]) { const shard = new THREE.Mesh(new THREE.CylinderGeometry(0, .3, h, 6), lit); shard.position.set(x, h / 2, 0); shard.rotation.z = tilt; crystal.add(shard); }
    crystal.rotation.y = site.angle; // just behind the page, so the page itself can be walked into
    seat(crystal, site.x + Math.sin(site.angle) * 7.4, site.z + Math.cos(site.angle) * 7.4);
    let turn = null;
    return {
      reset() { turn = null; },
      struck() { sfx.whoosh(); },
      update(dt, time) {
        const { step, open } = state(), full = Math.PI * 2;
        const goal = site.angle + step / VANE.steps * full;
        if (turn === null) turn = goal;
        turn += ((goal - turn) % full + full) % full * Math.min(1, dt * 4); // always onward, the way the wind pushes it
        head.rotation.y = turn; lit.emissive.setHex(open ? 0xc09a40 : 0x2a4f70); beam.material.opacity = open ? .8 : .4 + Math.sin(time * 3) * .08;
      },
    };
  };

  // Quiet cairn: the only sign of its page until the traveller stands still.
  const still = (seat, _, state, site) => {
    const cairn = new THREE.Group(); let y = 0;
    for (const [r, h] of [[.55, .36], [.42, .3], [.3, .24], [.18, .18]]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r), stone); rock.scale.y = h / r / 1.4; rock.position.set(0, y + h / 2, 0); rock.rotation.y = r * 9; cairn.add(rock); y += h * .8;
    }
    const at = { x: site.x + 1.6, z: site.z }; // beside the page, so the page itself can be walked into
    seat(cairn, at.x, at.z); colliders.push({ ...at, radius: .5 });
    return { update() {} };
  };
  const BUILD = { pile, vent, bells, urns, seeds, vane, still };
  for (const id of Object.keys(sites)) place(id, BUILD[SITES[id].kind]);

  // Lost pages: a slowly turning sheet with a soft beam. Meshes are made once per page id.
  const sheet = new THREE.PlaneGeometry(.55, .74), beamShape = new THREE.CylinderGeometry(.04, .2, 5, 8, 1, true), texture = pageTexture();
  const pages = new Map(model.pages.map(({ id }) => {
    const group = new THREE.Group();
    const paper = new THREE.Mesh(sheet, new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, transparent: true }));
    const beam = new THREE.Mesh(beamShape, glow(0xffe9a0, .16));
    group.add(paper, beam); root.add(group);
    return [id, { group, paper, beam }];
  }));
  const pickup = new Burst(scene, { color: 0xffe9a0, count: 70, speed: [1, 4], up: [2, 6], life: 1.1, systems: 2 });

  // The gale: streaks that spiral out along the throw. A soft, silent one shows which way the wind leans (lean below).
  const streaks = () => ({ mesh: points(STREAKS, 0xd6fff6, .2), t: 1, seconds: .55, x: 0, y: 0, z: 0, yaw: 0, range: 13, spread: .6, strength: 1 });
  const thrown = streaks(), leaning = streaks(); root.add(thrown.mesh, leaning.mesh);
  leaning.mesh.material.size = .13; leaning.seconds = 2.4; leaning.strength = .55;
  const galeSeed = Array.from({ length: STREAKS }, () => [Math.random() * 2 - 1, Math.random() * 6.3, .4 + Math.random() * .6]);
  function blow(gale, dt) {
    gale.t = Math.min(1, gale.t + dt / gale.seconds); gale.mesh.visible = gale.t < 1;
    if (!gale.mesh.visible) return;
    const g = gale.mesh.geometry.attributes.position.array;
    galeSeed.forEach(([side, phase, speed], i) => {
      const d = gale.range * gale.t * speed, a = gale.yaw + side * gale.spread, swirl = .25 + d * .05;
      g[i * 3] = gale.x - Math.sin(a) * d + Math.cos(phase + d) * swirl;
      g[i * 3 + 1] = gale.y + Math.sin(phase + d) * swirl;
      g[i * 3 + 2] = gale.z - Math.cos(a) * d + Math.sin(phase + d * .7) * swirl;
    });
    gale.mesh.geometry.attributes.position.needsUpdate = true; gale.mesh.material.opacity = (1 - gale.t) * gale.strength;
  }
  // A region with every page found: the wind follows a sprint there, in that kingdom's colour (the Tower's, everywhere).
  const trail = points(TRAIL, 0xc9fff4, .14); scene.add(trail);
  const trailAge = new Float32Array(TRAIL).fill(1); let trailNext = 0, trailClock = 0;

  let time = 0;
  return {
    root, colliders,
    /** What a gale touched (model.cast's result): the throw, the leaves, the bells. */
    cast(from, yaw, result) {
      Object.assign(thrown, { t: 0, x: from.x, y: from.y - .7, z: from.z, yaw, range: result.range, spread: result.strong ? 1.1 : .5 });
      thrown.mesh.material.color.set(result.strong ? 0xffb3a0 : 0xd6fff6);
      sfx.gale(result.strong);
      for (const hit of result.hit) views.find(v => v.id === hit.site).struck?.(hit, yaw);
    },
    /** A breath of wind from the traveller toward `to`: silent, slow, and only a hint. */
    lean(from, to) { Object.assign(leaning, { t: 0, x: from.x, y: from.y - 1, z: from.z, yaw: Math.atan2(-(to.x - from.x), -(to.z - from.z)), range: 16, spread: .22 }); },
    taken(at) { pickup.fire(at); sfx.pickup(); },
    update(dt, player, terrainVersion, sprinting, region) {
      time += dt; pickup.update(dt);
      const p = trail.geometry.attributes.position.array, own = model.region(region).complete; let live = false;
      if ((own || model.region('hub').complete) && sprinting && (trailClock += dt) > .04) {
        trailClock = 0; trailAge[trailNext] = 0; trail.material.color.set(TRAILS[own ? region : 'hub']);
        p.set([player.position.x + (Math.random() - .5) * .8, player.position.y - 1.9 + Math.random() * 1.5, player.position.z + (Math.random() - .5) * .8], trailNext * 3);
        trailNext = (trailNext + 1) % TRAIL;
      }
      for (let i = 0; i < TRAIL; i++) { trailAge[i] += dt; if (trailAge[i] < 1) { p[i * 3 + 1] += dt * .6; live = true; } else p[i * 3 + 1] = -999; }
      trail.visible = live; trail.material.opacity = .7; if (live) trail.geometry.attributes.position.needsUpdate = true;

      blow(thrown, dt); blow(leaning, dt);
      for (const v of views) {
        v.group.visible = Math.hypot(player.position.x - v.site.x, player.position.z - v.site.z) < FAR;
        if (!v.group.visible) continue;
        if (v.version !== terrainVersion) { v.version = terrainVersion; for (const [o, x, z] of v.seats) o.position.y = groundAt(x, z); }
        v.update(dt, time);
      }
      const open = new Map(model.pages.map(page => [page.id, page]));
      for (const [id, { group, paper, beam }] of pages) {
        const page = open.get(id);
        group.visible = Boolean(page && page.show > 0) && Math.hypot(page.x - player.position.x, page.z - player.position.z) < FAR;
        if (!group.visible) continue;
        group.position.set(page.x, page.y + Math.sin(time * 1.8 + page.x) * .1, page.z); paper.rotation.y = time * .9;
        paper.material.opacity = page.show; beam.material.opacity = .16 * page.show;
      }
    },
    reset() { thrown.t = leaning.t = 1; for (const v of views) { v.version = null; v.reset?.(); } },
  };
}
