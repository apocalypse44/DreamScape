// The Ember Hound chase, drawn: the tower plaza as the game draws it, the stones the hound's fire tears out of it, the
// companion, and the small HUD. Nobody is taken to another place: the day darkens over the same ground, and clears again.
// The rules are models/houndChase.js; movement is models/parkour.js and the normal player controller.
import { createHoundChase, CHASE, COURSE, WALLS, START } from '../models/houndChase.js';
import { tornStone, climbHolds, sweepWall, scar, chaosShard, plazaLand } from '../rendering/chaseMasonry.js';
import { arenaSky, raise } from '../rendering/arenaMasonry.js';
import { createGrimoireTower } from '../rendering/grimoireTower.js';
import { createTowerPlaza } from '../rendering/towerPlaza.js';
import { masonryMaterial } from '../rendering/masonry.js';
import { createPerson } from '../rendering/person.js';
import { createDogBody, playDog } from '../rendering/dogCharacter.js';
import { createHoundFire } from '../rendering/houndFire.js';
import { tearGrass } from '../rendering/meadow.js';
import { createGust } from '../rendering/gust.js';
import { createPuffs, createSparks } from '../rendering/sparks.js';
import { addShake, applyCameraShake, sfx, unlockAudio } from '../rendering/fx.js';

const BEST = 'dreamscape-chase-best-2';
const DAY = 0xcfe0dc, DUSK = 0x8a5c78, WILD = 0x8c3a4c;
const BOWL = 70; // the plaza's land, from the tower's axis: level, then hills that close the view
/** Height of the lab's copy of the plaza, x and z from the tower's axis; null beyond it. */
export function plazaField(x, z) { const r = Math.hypot(x, z); return r > BOWL ? null : Math.max(0, r - 36) ** 2 * .022; }
const LINES = { // text only for now: no recorded voices in this slice
  calm: ['YOU', 'Quiet today. Come on, boy. Race you round the tower.'], wake: ['YOU', 'Easy, boy. What is it? What is wrong?'],
  bolt: ['YOU', 'Wait! Come back!'], drop1: ['YOU', 'It is shedding fire. Every ember it loses, it slows a little.'], drop2: ['YOU', 'It keeps looking back. Part of it still wants to be found.'],
  stand: ['YOU', 'There is nowhere left to run. Easy. Easy, now.'], shy: ['YOU', 'I scared it. No running. Just… stay.'], known: ['YOU', 'It is me. I am right here.'], cured: ['YOU', 'There you are. Good dog.'], sink: ['YOU', 'The stones are letting go. Hold on to me.'], home: ['YOU', 'Solid ground. Come on. The Keeper will know what did this.'],
};
const GAME_LINES = { drop1: 'IT SHEDS AN EMBER · IT SLOWS A LITTLE', stand: 'NOWHERE LEFT TO RUN · LET IT COME TO YOU', shy: 'IT TOOK FRIGHT · NO RUNNING · STAND STILL', known: 'IT KNOWS YOU' };
const lin = hex => new THREE.Color(hex).convertSRGBToLinear();
const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
function loadBest() { try { return Number(localStorage.getItem(BEST)) || null; } catch { return null; } }
function saveBest(t) { try { localStorage.setItem(BEST, String(t)); } catch { /* private browsing: no best time */ } }

/** tower: { x, z, floor }, the tower's axis; lab: false in the game itself, which already has the plaza, the sky, the
 *  HUD and the fire: only the stones and the hound are drawn. lights: the page's [light, ...] to dim under the dusk; sun: the one that casts shadows. */
export function createHoundChaseArena({ scene, camera, renderer, obstacles, tower, sun, lights = [], lab = true, groundAt, onEvent = null, notify = null }) {
  const T = THREE, chase = createHoundChase({ tower, groundAt }), group = new T.Group(); group.name = 'Hound chase'; group.visible = false; scene.add(group);
  const solids = new T.Group(); solids.visible = false; obstacles.add(solids); // the camera keeps out of these
  const fog = { dusk: new T.Color(DUSK).convertSRGBToLinear(), wild: new T.Color(WILD).convertSRGBToLinear(), day: new T.Color(DAY).convertSRGBToLinear() };
  const tone = new T.Color(), eye = new T.Vector3(), aimAt = new T.Vector3(), turned = new T.Quaternion(); let reunion = 0, sinceCure = 0;
  let built = false, hound, pup, fire, gust, puffs, sparks, sky, keeper, spire, plaza, sweep, emberMesh, emberLight, saved = null, fov = null, lineTimer = 0, feetUp = false, lastHud = '';
  const views = [], hud = document.createElement('section'); hud.id = 'chaseHud'; hud.hidden = true; hud.setAttribute('aria-label', 'Hound chase');
  hud.innerHTML = '<div class="chase-top"><span>THE EMBER HOUND</span><div class="chase-pips" aria-label="Embers"><b></b><b></b><b></b></div><time>0:00.0</time></div><p class="chase-goal" role="status"></p><div class="chase-result" hidden></div>';
  if (lab) document.body.append(hud);
  const subtitle = document.querySelector('#subtitle'), pips = [...hud.querySelectorAll('b')], clockText = hud.querySelector('time'), goal = hud.querySelector('.chase-goal'), result = hud.querySelector('.chase-result');
  function say(key) { const line = (lab ? LINES : GAME_LINES)[key]; if (!lab) { if (line) notify?.(line); return; } if (!line || !subtitle) return; subtitle.querySelector('b').textContent = line[0]; subtitle.querySelector('span').textContent = line[1]; subtitle.hidden = false; lineTimer = 3.4; }

  /** The lab's copy of what the game already has here. */
  function buildPlaza() {
    const world = new T.Group(); world.position.set(tower.x, tower.floor, tower.z); group.add(world);
    const land = new T.Mesh(plazaLand((x, z) => plazaField(x, z) ?? 24, BOWL), masonryMaterial()); land.receiveShadow = true; world.add(land);
    spire = createGrimoireTower(); spire.root.position.y = -.2; world.add(spire.root); // as on the real plaza
    const square = new T.Group(); square.position.z = 11; world.add(square); // the plaza's middle is 11 m in front of the tower
    plaza = createTowerPlaza({ scene: square, ground: (x, z) => plazaField(x, z + 11) ?? 0, occupied: (x, z) => Math.hypot(x, z + 11) > 36 });
    keeper = createPerson({ name: 'shrineKeeper' }); keeper.root.position.set(1.5, .56, 3.6); world.add(keeper.root); keeper.play('Idle_Loop', 0, false); // at the tower door, as in the game
    sky = arenaSky({ glow: [2.2, 1, .9], from: 0, seed: 12 }); group.add(sky);
  }
  function build() {
    if (built) return; built = true;
    if (lab) buildPlaza();
    COURSE.forEach((p, i) => {
      const at = chase.platforms[i], view = raise(p.shard ? group : solids, p.shard ? chaosShard({ r: p.w / 2, seed: i }) : tornStone(p, i), at.x, at.top, at.z);
      for (const w of WALLS) if (w.lanes && w.id === `${p.id}-face`) raise(view, climbHolds(w, i), w.x - p.x, w.y - p.y, w.z - p.z).rotation.y = Math.atan2(w.nx, w.nz);
      const r = Math.min(4.5, Math.min(p.w, p.d) * .5), wound = p.shard || p.side ? null : raise(group, scar(r, i), at.x, tower.floor + .03 + i * .004, at.z);
      if (wound) wound.userData.r = r; views.push({ view, at, p, wound, up: 0, turn: (i % 2 ? 1 : -1) * (.5 + i % 3 * .2) });
    });
    for (const w of WALLS) if (w.run) { sweep = raise(solids, sweepWall(w), tower.x + w.x, tower.floor + w.y, tower.z + w.z); sweep.rotation.y = Math.atan2(w.nx, w.nz); sweep.userData = w; }
    // The camera tests walls by raycast every frame: a plain box stands in for each stone, and only while it is up.
    const box = (view, w, h, d, y, z = 0) => {
      const proxy = new T.Mesh(new T.BoxGeometry(w, h, d).translate(0, y, z)), test = proxy.raycast;
      view.traverse(o => { o.raycast = () => {}; }); proxy.visible = false; proxy.raycast = function (ray, hits) { if (group.visible && view.visible) test.call(this, ray, hits); }; view.add(proxy);
    };
    for (const { view, p } of views) if (!p.shard) box(view, p.w, p.deep, p.d, -p.deep / 2);
    box(sweep, sweep.userData.w, sweep.userData.h, .6, sweep.userData.h / 2, -.3);
    for (const o of [...views.map(v => v.view), sweep]) o.traverse(q => { if (q.isMesh) q.castShadow = q.receiveShadow = true; });
    hound = createDogBody({ scene: group, kind: 'hound', height: 1.5 }); if (lab) pup = createDogBody({ scene: group, kind: 'dog', height: .9 });
    fire = createHoundFire({ scene: group, camera, renderer }); puffs = createPuffs(group, 64); sparks = createSparks(group, 128);
    gust = createGust({ groundAt: () => 0, seconds: .55, strength: 1.7, dust: false }); scene.add(gust.root); // the dash is used outside the chase too
    emberMesh = new T.Mesh(new T.OctahedronGeometry(.16, 0), new T.MeshBasicMaterial({ color: new T.Color(0xffb050).convertSRGBToLinear(), toneMapped: false })); emberMesh.scale.y = 1.6; group.add(emberMesh);
    if (lab) { emberLight = new T.PointLight(0xff8a30, 0, 9, 2); group.add(emberLight); }
    for (const o of [group, solids, gust.root]) o.userData.noFogCull = true;
  }
  // 0: the plaza's own daylight; 1: the curse's dusk.
  let gloom = 0; const duskSky = lin(0xc0a4d8), duskSun = lin(0xffc09a), duskGround = lin(0x5a3f5c);
  function daylight(k) {
    saved.lights.forEach(([light, base], i) => { light.intensity = base * (1 - .2 * k); const [, color, ground] = saved.colors[i]; light.color.copy(color).lerp(light.groundColor ? duskSky : duskSun, k); if (ground) light.groundColor.copy(ground).lerp(duskGround, k); });
  }
  function play(name, fade = .18) { playDog(hound, name, fade); }
  function enter() {
    build(); unlockAudio(); group.visible = solids.visible = true; hud.hidden = false; result.hidden = true; lineTimer = 0; reunion = sinceCure = 0; fire.reset(); hound.root.visible = !lab; if (pup) pup.root.visible = true; feetUp = false; lastHud = '';
    document.body.classList.add('chasing');
    if (!lab) { hound.root.visible = true; return; }
    saved ||= { fog: scene.fog.color.clone(), near: scene.fog.near, far: scene.fog.far, background: scene.background.clone(), lights: lights.map(l => [l, l.intensity]), colors: lights.map(l => [l, l.color.clone(), l.groundColor?.clone()]), sun: sun.position.clone(), target: sun.target.position.clone() };
    scene.fog.color.copy(fog.day); scene.fog.near = 30; scene.fog.far = 125; gloom = 0;
    scene.add(sun.target);
  }
  function finish(event) {
    const before = loadBest(), best = event.time < (before ?? Infinity); if (best) saveBest(event.time);
    result.innerHTML = `<h3>The stones are home</h3><p><strong>${event.rank}</strong> ${clock(event.time)} · ${event.falls} ${event.falls === 1 ? 'fall' : 'falls'}</p><p>${best ? 'Your best run yet' : `Best ${clock(before)}`} · gold is ${CHASE.gold} s without a fall</p><p>Press <kbd>R</kbd> to run again · <kbd>ESC</kbd> for the lab</p>`;
    result.hidden = true;
  }
  return {
    chase, platforms: chase.platforms, walls: chase.walls,
    /** What stands on the plaza: the tower, the arch and the banner poles. */
    colliders: [[0, 0, 2.8, 15], [-1.9, 4.7, .5, 6], [1.9, 4.7, .5, 6], [-10.5, 13.5, .3, 6.6], [10.5, 13.5, .3, 6.6], [-6, 20.5, .3, 6.6], [6.5, 2, .3, 6.6]].map(([x, z, radius, h]) => ({ x: tower.x + x, z: tower.z + z, radius, maxY: tower.floor + h })),
    /** Ground height under the lab's plaza, or null away from it. */
    ground(x, z) { const h = plazaField(x - tower.x, z - tower.z); return h === null ? null : tower.floor + h; },
    get active() { return chase.active; },
    /** n: 1 from the calm plaza, 2 and 3 an act, 4 the last stand, 5 the twin walls. Returns where the traveller starts. */
    begin(n = 1) { enter(); if (n > 1) { gloom = 1; scene.fog.color.copy(fog.dusk); hound.root.visible = true; pup.root.visible = false; return chase.beginAt(n); } chase.begin(); say('calm'); return chase.entry; },
    /** Make everything ahead of time (the game draws it once behind its loading screen). */
    prepare() { build(); },
    /** In the game: go on from n embers, the hound running in from `from`. */
    join(n, from) { enter(); chase.beginFrom(n, from); },
    exit() {
      chase.exit(); if (!lab) tearGrass([]); hud.hidden = true; if (subtitle && lineTimer > 0) subtitle.hidden = true; lineTimer = 0; document.body.classList.remove('chasing');
      if (!built) return;
      group.visible = solids.visible = false; if (fov !== null) { camera.fov = fov; camera.updateProjectionMatrix(); fov = null; }
      if (!saved) return;
      scene.fog.color.copy(saved.fog); scene.fog.near = saved.near; scene.fog.far = saved.far; scene.background.copy(saved.background);
      for (const [light, base] of saved.lights) light.intensity = base; for (const [light, color, ground] of saved.colors) { light.color.copy(color); if (ground) light.groundColor.copy(ground); } sun.position.copy(saved.sun); sun.target.position.copy(saved.target); sun.target.updateMatrixWorld(); saved = null;
    },
    step(dt, io) { return chase.step(dt, io); },
    /** The ground's shaking, and the reunion seen from the side: call after the normal camera each frame. It eases in, and hands back after a few seconds. */
    shot(camera, dt, player) {
      if (!chase.active) return; if (lab) applyCameraShake(camera, dt);
      if (chase.phase === 'done') sinceCure += dt;
      const on = chase.stand === 'known' && sinceCure < 4.5; reunion += ((on ? 1 : 0) - reunion) * (1 - Math.exp(-(on ? 5 : 3) * dt)); if (reunion < .01) return;
      const h = chase.hound, dx = h.x - player.position.x, dz = h.z - player.position.z, d = Math.hypot(dx, dz) || 1;
      aimAt.set(player.position.x + dx * .5, h.y + 1, player.position.z + dz * .5); eye.set(aimAt.x - dz / d * 4.2, h.y + 1.35, aimAt.z + dx / d * 4.2);
      turned.copy(camera.quaternion); camera.position.lerp(eye, reunion); camera.lookAt(aimAt); camera.quaternion.copy(turned.slerp(camera.quaternion, reunion));
    },
    /** A Gale dash left from here. */
    dashed(position, facing) {
      build(); sfx.gale(true);
      gust.blow({ x: position.x - Math.sin(facing) * .4, y: position.y - .9, z: position.z - Math.cos(facing) * .4, yaw: facing, range: 5.5, spread: .42, color: new T.Color(0xdff6ee).convertSRGBToLinear() }); // its yaw runs down -z: behind the runner
      if (chase.active) puffs.puff({ x: position.x, y: position.y - 1.6, z: position.z }, { color: 0xbfd8d0, n: 7, spread: 1.4, rise: .3, size: .5, life: .5, strength: .4 });
    },
    render(dt, now, { player, parkour, chaos }) {
      if (built) gust.update(dt);
      if (!chase.active) return;
      const h = chase.hound, t = now / 1000;
      for (const e of chase.takeEvents()) {
        onEvent?.(e);
        if (e.kind === 'wake') { say('wake'); sfx.whoosh(); addShake(.5); }
        else if (e.kind === 'tear') { const v = views.find(v => v.p.id === e.id), low = { x: v.at.x, y: tower.floor + .2, z: v.at.z }; sfx.whoosh(); addShake(.22); puffs.puff(low, { color: 0x8a7460, n: 9, spread: 3, rise: 1.6, size: 1, life: 1 }); sparks.at({ ...low, y: low.y + .5 }, 0xff8a3a, 0, 14); }
        else if (e.kind === 'sink' || e.kind === 'home') { say(e.kind); addShake(.3); if (e.kind === 'home') puffs.puff({ x: player.position.x, y: player.position.y - 1.8, z: player.position.z }, { color: 0xb3a27a, n: 16, spread: 4, size: 1, life: 1 }); }
        else if (e.kind === 'bolt') { say('bolt'); puffs.puff(h, { color: 0x6d5a78, n: 10, spread: 2.4, size: .7 }); }
        else if (e.kind === 'drop') { say(`drop${e.act}`); sparks.at({ x: h.x, y: h.y + 1, z: h.z }, 0xffa040, 0, 26); sfx.whoosh(); }
        else if (e.kind === 'ember') { if (!lab) continue; sfx.pickup(); sparks.at({ x: player.position.x, y: player.position.y - .6, z: player.position.z }, 0xffb050, 0, 22); }
        else if (e.kind === 'stand' || e.kind === 'known') say(e.kind);
        else if (e.kind === 'shy') { if (e.times % 2) say('shy'); puffs.puff(h, { color: 0x6d5a78, n: 8, spread: 2 }); }
        else if (e.kind === 'shards') sfx.whoosh();
        else if (e.kind === 'cured' && !lab) { sparks.at({ x: h.x, y: h.y + .8, z: h.z }, 0xffb050, 0, 40); addShake(.2); }
        else if (e.kind === 'cured') { say('cured'); sfx.cure(); sparks.at({ x: h.x, y: h.y + .8, z: h.z }, 0xffe2a0, 0, 50); puffs.puff({ x: h.x, y: h.y + .4, z: h.z }, { color: 0xffe8c0, n: 16, spread: 2.2, rise: 1.2, size: .8, life: 1.1 }); hound.root.visible = false; pup.root.visible = true; finish(e); }
      }
      if (lineTimer > 0 && (lineTimer -= dt) <= 0 && subtitle) subtitle.hidden = true;
      // The stones come up out of their own wounds, turning as they climb, and go home the same way.
      for (const v of views) if (!v.p.shard) {
        const k = chase.risenOf(v.p.id), e = 1 - (1 - k) ** 3, low = tower.floor - .1; v.view.visible = k > .01; if (v.wound) { v.wound.visible = k > .01 && chase.phase !== 'home'; v.wound.scale.set(Math.max(.05, e), Math.max(.05, e), Math.max(.05, e)); }
        v.view.position.set(v.at.x, v.p.crown ? v.at.top - (1 - e) * (v.at.top - low) : low + (v.at.top - low) * e, v.at.z); v.view.rotation.set((1 - e) * .25, (1 - e) * v.turn, 0);
      }
      if (!lab) tearGrass(views.filter(v => v.wound?.visible).map(v => ({ x: v.at.x, z: v.at.z, r: v.wound.userData.r * v.wound.scale.x })));
      { const k = chase.risenOf('landing'), e = 1 - (1 - k) ** 3, w = sweep.userData; sweep.visible = k > .01; sweep.position.y = tower.floor - w.h + (w.y + w.h) * e; }
      if (lab) { keeper.update(dt); spire.update(t, 1 - gloom); } if (lab) plaza.update(dt, chase.cursed ? chaos : .1, 0, { x: 0, z: 0 }, 1 - gloom * .7);
      // The course: shards rise with chaos, shiver, and fall.
      for (const v of views) if (v.p.shard) {
        const c = chase.crumbleOf(v.p.id); v.up += ((chase.shardHeld(v.p.id) ? 1 : 0) - v.up) * (1 - Math.exp(-9 * dt));
        v.drop = c >= 2 ? (v.drop || 0) + dt : 0; const shake = c > 0 && c < 2 ? .05 * (.4 + c) : 0;
        v.view.visible = v.up > .03 && v.drop < CHASE.fall; v.view.scale.setScalar(Math.max(.05, v.up));
        v.view.position.set(v.at.x + Math.sin(t * 61) * shake, v.at.top - v.drop * v.drop * 14 - (1 - v.up) * 2, v.at.z + Math.cos(t * 53) * shake);
      }
      // The companion.
      const turned_ = lab && (chase.phase === 'calm' || (chase.phase === 'wake' && chase.wake < .62) || chase.phase === 'done' || chase.phase === 'home');
      if (turned_ === hound.root.visible) { hound.root.visible = !turned_; if (pup) pup.root.visible = turned_; if (!turned_) { puffs.puff(h, { color: 0x3a2030, n: 18, spread: 2.6, rise: 1.4, size: 1, life: .9 }); sparks.at({ x: h.x, y: h.y + .8, z: h.z }, 0xff5a2a, 0, 40); addShake(.35); } }
      const body = pup?.root.visible ? pup : hound; body.root.position.set(h.x, h.y, h.z); body.root.rotation.y = h.yaw;
      if (body === pup) { playDog(pup, chase.phase === 'wake' ? 'howl' : 'sit'); pup.tick(dt, { happy: chase.phase === 'wake' ? 0 : 1, scar: chase.phase === 'wake' ? 1 : 0, chaos: chase.phase === 'wake' ? 1 : 0, look: player.position }); }
      else {
        if (h.mood === 'run') play(h.air ? 'Gallop_Jump' : 'Gallop', .12); else if (h.mood === 'growl') play(chase.phase === 'stand' ? 'Idle_2_HeadLow' : 'howl'); else play(h.mood === 'still' ? 'Idle_2_HeadLow' : 'Idle_2');
        hound.tick(dt, { speed: h.speed, scar: h.fire, chaos: h.fire, look: h.mood === 'run' ? null : player.position });
        const pitch = h.air ? T.MathUtils.clamp((h.y - (h.lastY ?? h.y)) / Math.max(dt, .001) * -.05, -.5, .5) : 0; body.root.rotation.x += (pitch - body.root.rotation.x) * (1 - Math.exp(-10 * dt));
        if (feetUp && !h.air) puffs.puff(h, { color: 0x7a6888, n: 6, spread: 1.6, size: .5 }); feetUp = h.air;
      }
      h.lastY = h.y;
      fire.update(dt, { position: body.root.position, yaw: h.yaw, intensity: chase.phase === 'done' || chase.phase === 'home' ? (lab ? 0 : .3) : h.fire * (1 - chase.embers * .18), wolf: 1 });
      const ember = chase.ember; emberMesh.visible = lab && Boolean(ember); if (lab) emberLight.intensity = ember ? 1.6 : 0; if (lab && ember) { emberMesh.position.set(ember.x, ember.y, ember.z); emberMesh.rotation.y = t * 4; emberLight.position.copy(emberMesh.position); }
      puffs.update(dt); sparks.update(dt);
      if (lab) {
      // The same place under a cursed sky: it darkens as the curse wakes, reddens in chaos, and clears when the fire is out.
      gloom += ((chase.cursed ? chase.wake : 0) - gloom) * (1 - Math.exp(-1.6 * dt)); daylight(gloom);
      tone.copy(fog.day).lerp(chase.act === 2 && chase.cursed && chaos > CHASE.shardsAt ? fog.wild : fog.dusk, gloom); scene.fog.color.lerp(tone, 1 - Math.exp(-3 * dt)); scene.background.copy(scene.fog.color);
      sky.children[0].visible = gloom > .55; sky.userData.follow(camera, scene.fog.color, now, !chase.cursed);
      sun.target.position.copy(player.position); sun.position.copy(player.position).add(saved.sun); sun.target.updateMatrixWorld();
      }
      // Speed you can feel.
      fov ??= camera.fov; const speed = Math.hypot(player.velocity.x, player.velocity.z), wide = fov + (parkour.phase === 'dash' ? 11 : parkour.phase === 'run' ? 8 : speed > 6.5 ? 5 : 0);
      if (Math.abs(camera.fov - wide) > .05) { camera.fov += (wide - camera.fov) * (1 - Math.exp(-(wide > camera.fov ? 12 : 4) * dt)); camera.updateProjectionMatrix(); }
      if (!lab) return;
      clockText.textContent = clock(chase.time); pips.forEach((p, i) => p.classList.toggle('on', i < chase.embers));
      if (chase.goal !== lastHud) goal.textContent = lastHud = chase.goal;
      if (chase.phase === 'done' && chase.risenOf('foot') < 1) result.hidden = true; else if (chase.phase === 'home') result.hidden = false; // the card waits for the ground
    },
  };
}
