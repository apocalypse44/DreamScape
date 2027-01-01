// The Ember Hound chase in the game itself: between the curse's cutscene and the offering at the shrine, the hound's fire
// tears its path of stones round the real Grimoire Tower. The rules are models/houndChase.js and models/parkour.js, the
// drawing views/houndChaseArena.js (the movement lab plays the same chase on a copy of the plaza).
import { createParkour } from '../models/parkour.js';
import { createHoundChaseArena } from '../views/houndChaseArena.js';
import { createClimbPrompt } from '../views/climbPrompt.js';
import { FIGHT_PACE } from './bossFights.js';

const START_RANGE = 26; // metres from the tower at which the chase begins, once the curse has woken
const RANGE = 36;       // inside it the traveller moves at the chase's pace, and a fall returns to the last stone
const STEP = 1 / 60;
const FLOOR = .45;      // the curse keeps the world from calming while the hound runs; the shards still ask for more

/** tower: { x, z, floor }. quest: models/quest.js. encounters(): controllers/encounters.js, made later. */
export function createEmberChase({ scene, camera, renderer, sun, state, keys, player, quest, encounters, notify, tower, groundAt }) {
  const obstacles = new THREE.Group(); scene.add(obstacles);
  const prompt = createClimbPrompt(); let parkour = null, turning = false;
  const view = createHoundChaseArena({ scene, camera, renderer, obstacles, tower, sun, lab: false, groundAt, notify: text => notify(text, 2600),
    onEvent(event) { if (event.kind === 'ember') { encounters()?.setEmberPosition(event.count - 1, player.position); quest.collect(event.count); } } });
  const chase = view.chase, distance = () => Math.hypot(player.position.x - tower.x, player.position.z - tower.z);
  const playing = () => chase.active && distance() < RANGE;
  const look = () => ({ x: -Math.sin(state.yaw), z: -Math.cos(state.yaw) });
  function input() {
    const live = state.locked && !state.cinematic && !state.mapOpen, on = (...codes) => live && codes.some(c => keys.has(c)) ? 1 : 0;
    const up = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), right = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), n = Math.hypot(up, right) || 1, l = look();
    return { up, right, moveX: (l.x * up - l.z * right) / n, moveZ: (l.z * up + l.x * right) / n, look: l, fast: Boolean(on('ShiftLeft', 'ShiftRight')), grab: Boolean(on('KeyE')) };
  }
  function faceWall(dt) { // after a leap, look at the wall you leapt to
    const onWall = parkour.wall?.mode === 'wall'; if (!onWall && !(turning && parkour.edge)) { turning = false; return; }
    const to = parkour.facing + Math.PI, off = Math.atan2(Math.sin(to - state.yaw), Math.cos(to - state.yaw));
    if (onWall && Math.abs(off) > 1.2) turning = true;
    if (turning) { state.yaw += off * (1 - Math.exp(-11 * dt)); if (Math.abs(off) < .15) turning = false; }
  }
  // The plaza's obstacles have no height of their own (nobody was ever above them): up on the stones, pots and signs pass underneath.
  const tall = view.colliders, heightOf = c => { const same = tall.find(t => Math.hypot(t.x - c.x, t.z - c.z) < .6); return same ? same.maxY : tower.floor + 3; };
  function leave() { view.exit(); parkour?.reset(); turning = false; quest.chaseGoal = null; encounters()?.setEmberPosition(-1, null); }
  return {
    view, chase, obstacles, platforms: chase.platforms, get parkour() { return parkour; },
    get active() { return chase.active; }, get playing() { return playing(); },
    /** Locomotion for the player controller: the pace the jumps are built for, and the moves that carry the body. */
    get pace() { return playing() ? FIGHT_PACE : null; }, get drive() { return playing() ? parkour.drive : null; },
    /** For the character: the dash's pose, and the walls and ledges the hands hold. */
    get shown() { return playing() && parkour.phase === 'dash' ? { clip: 'dash', time: .12 + parkour.dashTime * 1.3, facing: parkour.facing, drawn: false } : null; },
    get hold() { return playing() ? { wall: parkour.wall, climb: parkour.edge ? { edge: parkour.edge, progress: parkour.progress, facing: parkour.facing } : null } : null; },
    /** Once the world's floors are known. */
    link(surfaceAt) { parkour = createParkour({ ledges: chase.platforms, surfaceAt, walls: chase.walls }); view.prepare(); },
    /** ready: no scene, map, page or fight owns play. Starts the chase when the cursed hound has led the traveller to the plaza. */
    observe(ready, companion) {
      if (chase.active || !ready || quest.stage !== 'cursed' || distance() > START_RANGE) return;
      parkour.reset(); view.join(quest.embers.filter(e => e.taken).length, companion.position);
    },
    /** G in the chase: the curse pays for it, not the mana bar, and it works however wild the world already is. True if it took. */
    surge: () => chase.surge(),
    /** Replaces the game's movement step. */
    move(dt, movement) {
      if (!playing()) { movement.update(dt); return; }
      const n = Math.max(1, Math.ceil(dt / STEP - .01)), step = dt / n;
      for (let i = 0; i < n && dt > 0; i++) {
        const climb = state.locked ? parkour.update(step, input(), player) : { owns: false, event: null };
        if (climb.event === 'dash') view.dashed(player.position, parkour.facing);
        faceWall(step); if (!climb.owns) movement.update(step);
        if (!state.locked || state.cinematic) continue;
        if (chase.cursed) state.chaos = Math.max(state.chaos, FLOOR);
        const held = chase.step(step, { player: player.position, velocity: player.velocity, grounded: player.grounded, chaos: state.chaos });
        if (held) state.chaos = Math.max(state.chaos, held);
      }
    },
    recovery(p) { const to = playing() ? chase.recovery(p.position, p.grounded) : null; if (to) { parkour.reset(); state.yaw = to.yaw ?? state.yaw; } return to; },
    /** False when the feet are well above this obstacle. */
    blocks(collider) { return !playing() || collider.minY !== undefined || player.position.y - 2.05 < heightOf(collider) - 1.6 * (heightOf(collider) === tower.floor + 3); },
    /** After the follow camera. */
    shot(dt) { if (playing()) view.shot(camera, dt, player); },
    update(dt, now, companion) {
      prompt.update(dt, playing() && !chase.sinking && state.locked && !state.cinematic && !state.mapOpen ? parkour.hint : null);
      if (!chase.active) { view.render(dt, now, { player, parkour, chaos: state.chaos }); return; } // a last gust may still be fading
      view.render(dt, now, { player, parkour, chaos: state.chaos });
      const ember = chase.ember; encounters()?.setEmberPosition(ember ? chase.embers : -1, ember);
      quest.chaseGoal = !playing() ? null : chase.phase === 'done' && !chase.sinking ? 'IT KNOWS YOU · THE STONES LET GO' : chase.phase === 'home' ? null : chase.goal;
      companion.away(dt, chase.hound);
      if (chase.phase === 'home' && chase.settled) leave(); // it walks at your side to the shrine from here
    },
    leave,
  };
}
