// Clover's story shots: meeting Iven, reading the Stormleaf Scar and opening the Sky Garden chest.
// Each plays once per run (its story event only happens once), letterboxed like the castle door scene.
import { CLOVER_STORY } from '../models/cloverCampaign.js';
import { ROOT_LANDINGS } from '../models/cloverGrowth.js';
import { SKY, SKY_SECRET, SUMMIT_DOOR } from '../models/skyIsland.js';
import { createPace } from './scenePace.js';
import { voice } from '../views/voice.js';
import { MARK_PUP } from './emberFlashback.js';

const { iven, scar, chest } = CLOVER_STORY;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const [, first, second] = ROOT_LANDINGS;
// keys: [seconds, camera position, look target]. Catmull-Rom curves keep the flight smooth.
const SHOTS = {
  // Meeting Iven: you ask what happened to the road and he answers, leading into the Scar's memory.
  ask: {
    keys: [[0, v(-30.5, 14.6, -416.5), v(iven.x, 14, iven.z)], [12, v(-31.4, 14.5, -417.6), v(iven.x, 14, iven.z)]],
    lines: [
      [0.6, 'YOU', 'The bridges out there are all broken. What happened to the living road?'],
      [4.4, 'IVEN', 'The Dark Triad. They came one night and cut every crossing. By morning, Clover was split in two.'],
      [8.4, 'IVEN', 'The Stormleaf Scar saw it all. It never forgets. See for yourself.'],
    ],
  },
  // The Archive is enclosed: the camera stays inside at eye height, leaves through the west door
  // (z -422.5..-417.5, lintel at 16.5 m) along the root road's line, and only climbs over the ravine.
  meet: {
    keys: [
      [0, v(-30.5, 14.6, -416.5), v(iven.x, 14, iven.z)],
      [3, v(-37, 14.6, -420), v(first.x, 13, first.z)],
      [5.5, v(-48, 14.8, -420), v(first.x, 12, -437)],
      [8.5, v(-58, 26, -424), v(second.x, 12, second.z)],
      [12, v(-80, 26, -440), v(scar.x, 13, scar.z)],
    ],
    lines: [
      [0.6, 'IVEN', 'Now you know. Three gaps are left, and each one has a guide.'],
      [4, 'IVEN', 'While calm, turn the guide toward the gold leaf. Then stir chaos, and the roots will grow.'],
      [8.5, 'IVEN', 'At the end is the Stormleaf Scar. It still remembers which spells are real.'],
    ],
  },
  // "The Severing", the Scar's memory (staged by cloverFlashback.js): the road as it was, Veyr arriving,
  // his chains, the three crossings snapping, his decoys, Iven's seal through the Archive's west door, and
  // the snap back to the present at the Scar. Plays when you first meet Iven, between 'ask' and 'meet'.
  severing: {
    title: 'A MEMORY · THE SEVERING', flashback: 'severing',
    keys: [
      [0, v(-44, 24, -398), v(-68, 12, -432)],
      [6.5, v(-52, 21, -400), v(-70, 12, -436)],
      // Low on the Scar, then out through the middle of its arch (pillars at z -452.1 and -457.9) along the chains.
      [9.5, v(-97.5, 13.2, -453.2), v(-108, 24, -456)], // looking up at the Triad in the storm
      [11.8, v(-98.5, 13, -454), v(-108, 24.5, -456)],
      [14, v(-90, 13.6, -454.2), v(-75, 12.4, -455)],
      [16.8, v(-79, 14.2, -452.4), v(-68, 12.6, -449)],
      [19.2, v(-74, 17, -444), v(-85, 10, -455)],
      [21, v(-58, 18, -438), v(-68, 10, -437)],
      [23, v(-52, 8.5, -407), v(-52, 11.5, -420)],
      [25, v(-54, 10, -409), v(-60, 12, -422)],
      [26.3, v(-70, 26, -430), v(-100, 12.4, -452)], // up over Landing 1's pillars and arches
      [27.5, v(-96, 18, -446), v(-104, 12.4, -455)],
      [30, v(-98, 19, -447), v(-104, 12.4, -455)],
      [32.2, v(-47.5, 14.4, -418.2), v(-39, 14.1, -420.4)],
      [33.8, v(-49, 15.2, -423.5), v(-75, 13, -440)],
      [35.2, v(-92, 16.5, -448), v(-104, 13.5, -455)],
      [38, v(-99.5, 17, -450.5), v(-104, 12.5, -455)],
      [39.6, v(scar.x + 5, 17, scar.z + 5), v(scar.x, 12.5, scar.z)],
    ],
    lines: [
      [0.9, 'THE STORMLEAF SCAR REMEMBERS', 'Once, the living road carried all of Clover across the ravine.'],
      [4.6, 'IVEN · YEARS AGO', 'Grow true, little guide. They will cross you for a hundred years.'],
      [8.4, 'VEYR · THE DARK TRIAD', 'Clover’s magic runs through these roots. Cut them, and it’s ours.'],
      [10.6, 'SILE · THE DARK TRIAD', 'Ooh, there’s so much of it!'],
      [13.2, 'THE STORMLEAF SCAR REMEMBERS', 'His chains drained the roots dry, and the leaves turned to ash.'],
      [17.2, 'IVEN · YEARS AGO', 'Off the road! Everyone, to the Archive!'],
      [19.4, 'THE STORMLEAF SCAR REMEMBERS', 'One by one, the crossings fell.'],
      [26, 'VEYR · THE DARK TRIAD', 'Scatter fake spells among the real ones. Whoever comes after us will chase the wrong one.'],
      [31.3, 'IVEN · YEARS AGO', 'Then the Scar keeps the true pattern. Only a calm heart will read it.'],
      [35.4, 'THE STORMLEAF SCAR REMEMBERS', 'The road can grow again. The Scar still holds the true pattern.'],
    ],
  },
  sigil: {
    keys: [
      [0, v(scar.x + 5, 17, scar.z + 5), v(scar.x, 12.5, scar.z)], // between the shrine's pillars and arch
      [5, v(scar.x, 26, scar.z + 6), v(scar.x, 12, scar.z)],    // the Scar holds while Iven explains the pattern
      [10, v(scar.x + 14, 38, scar.z + 15), v(scar.x, 12, scar.z)],
      [14.5, v(-70, 52, -430), v(SUMMIT_DOOR.x, SUMMIT_DOOR.top, SUMMIT_DOOR.z)],
      [18.5, v(-20, 74, -470), v(SKY.x, SKY.top, SKY.z)],
      [22.5, v(chest.x - 4, chest.top + 6, chest.z + 9), v(chest.x, chest.top + 1, chest.z)],
    ],
    lines: [
      [0.6, 'IVEN', 'There. That’s the road as it was, before they cut it.'],
      [3.9, 'YOU', 'And the red marks?'],
      [6.4, 'IVEN', 'Veyr’s fakes. They’re gone now. What’s left are the real spells guarding the Hollow Crown. The Root Sigil will remember them for you.'],
      [13.3, 'IVEN', 'My chest is above the clouds. Climb Clover Terraces to the gateway at the top.'],
      [17.8, 'IVEN', 'In the Sky Garden, follow the Starlight Ledges up to the highest one.'],
    ],
    fx: (t, campaign) => campaign.scarReveal(Math.max(0, (t - .5) / 6)), // the renderer clamps; Infinity ends it
  },
};
// The chest shot: the chest opens and the Tide Hook rises, then the camera swoops to the Heart
// Kingdom gate, lingers there and swoops back. heart: the gate's {x, y (ground), z}. While the camera
// is away, terrain and props stream around the gate (focus), so its land is there when it arrives.
const HEART_AWAY = [5.5, 13.6]; // seconds during which streaming follows the camera to Heart
function hookShot(heart) {
  const h = heart ?? { x: chest.x + 500, y: 8, z: chest.z }, d = Math.hypot(h.x - chest.x, h.z - chest.z) || 1;
  const ux = (h.x - chest.x) / d, uz = (h.z - chest.z) / d, gate = v(h.x, h.y + 4, h.z);
  const nearGate = (back, side, up) => v(h.x - ux * back - uz * side, h.y + up, h.z - uz * back + ux * side);
  return {
    keys: [
      [0, v(chest.x, chest.top + 2.2, chest.z + 3.3), v(chest.x, chest.top + 1, chest.z)],
      [3, v(chest.x + 2, chest.top + 2.5, chest.z + 2.7), v(chest.x, chest.top + 1.8, chest.z)],
      // Rise over the perch's centre, clear of its diagonal pillars, turning toward Heart.
      [5.5, v(SKY_SECRET.x, chest.top + 6, SKY_SECRET.z), v(chest.x + ux * 60, chest.top - 4, chest.z + uz * 60)],
      [8.5, nearGate(34, 8, 16), gate],
      [11.5, nearGate(22, -10, 10), gate],
      [14.5, v(SKY_SECRET.x - ux * 3, chest.top + 8, SKY_SECRET.z - uz * 3), v(chest.x, chest.top + 1, chest.z)],
      [16, v(chest.x, chest.top + 3, chest.z + 4.2), v(chest.x, chest.top + 1, chest.z)],
    ],
    lines: [
      // Iven isn't here: his voice is a note left in the chest with the hook.
      [0.6, 'IVEN · A NOTE IN THE CHEST', 'If you’re reading this, the Scar trusted you. This hook came from Heart, long ago.'],
      [5.1, 'IVEN · A NOTE IN THE CHEST', 'It only bites into glowing crystal. Nothing else will hold it.'],
      [8.4, 'IVEN · A NOTE IN THE CHEST', 'Past the clouds is Heart. The Triad stole its water magic. Find Sera, she’s been fighting them alone.'],
      [13.8, 'YOU', 'Heart it is. Time to find Sera.'],
    ],
    fx: (t, campaign) => campaign.hookRise(t / 4),
    focus: t => t > HEART_AWAY[0] && t < HEART_AWAY[1] ? h : null,
  };
}
// "The Mark in the Flame", the Grimoire Tower's memory (staged by emberFlashback.js), played after
// the cure. g: the ground under the sleeping pup. The camera keeps 9 m or more from the tower.
function markShot(g) {
  const P = MARK_PUP, at = (x, y, z) => v(x, g + y, z);
  return {
    title: 'A MEMORY · THE MARK IN THE FLAME', chapter: 'PROLOGUE · THE GRIMOIRE TOWER', flashback: 'mark',
    keys: [
      [0, at(9, 5.5, 12), at(0, 5, -8)],
      [5.5, at(7, 3.5, 7), at(P.x - .5, 1, P.z)],
      [8.5, at(4.6, 1.1, 3.2), at(0, 17, -14)],           // low beside the pup, looking up at the Triad
      [11, at(4.2, 1.3, 3.6), at(0, 17, -14)],
      [13.5, at(8, 4.5, 3), at(P.x, 1.5, P.z)],           // the mark descends
      [16.5, at(6.2, 2.6, 1.5), at(P.x, .6, P.z)],
      [19, at(9, 4, 4), at(P.x - 1.5, 1.5, P.z + .5)],    // the Keeper's ward
      [22, at(8, 9, 8), at(0, 17, -14)],                  // the Triad leaves
      [25, at(5.6, 1.9, 1.6), at(P.x - .5, .6, P.z + .1)],
      [28.5, at(6.4, 3.4, 3.2), at(P.x - .4, .8, P.z + .1)],
      [30.5, at(9, 5, 9), at(0, 3, -4)],
    ],
    lines: [
      [0.9, 'THE SHRINE REMEMBERS', 'Years ago, a stray dog slept every night at the foot of the Grimoire Tower.'],
      [6.6, 'VEYR · THE DARK TRIAD', 'That dog goes everywhere. Curse it, and our curse goes everywhere too.'],
      [10.6, 'SILE · THE DARK TRIAD', 'Ooh, a warm little shrine. Mine now.'],
      [13, 'MORCANT · THE DARK TRIAD', 'Split it in three. When it wakes, the pieces scatter.'],
      [16.4, 'SHRINE KEEPER', 'Get away from that dog!'],
      [19, 'VEYR · THE DARK TRIAD', 'Too late, old woman. The first time someone runs wild beside it, it burns.'],
      [23.6, 'THE SHRINE REMEMBERS', 'The curse slept for years. Then you came along and ran wild.'],
      [27, 'THE SHRINE REMEMBERS', 'Three embers, one curse, and the Triad behind it all.'],
    ],
  };
}
// Back in the present after the memory: the keeper's lead to Spade, framed on the tower's foot.
function leadShot(g) {
  const at = (x, y, z) => v(x, g + y, z);
  return {
    title: 'THE GRIMOIRE TOWER', chapter: 'I · A BOND RESTORED',
    // The last keys turn to the pup by the tower's east side, where it stays with the Keeper (companion.js HOME).
    keys: [[0, at(9, 3.4, 10), at(0, 2.2, -9)], [10, at(7.5, 2.8, 8), at(0, 2, -10)], [20, at(6.5, 2.6, 6.5), at(0, 2, -10)],
      [26, at(9.5, 2.4, -3), at(4.5, 0.8, -9)], [33, at(10, 2.2, -4.5), at(5, 0.7, -9)]],
    lines: [
      [0.6, 'YOU', 'They did this to a dog. Who else have they hurt?'],
      [4, 'SHRINE KEEPER', 'Plenty. West of here is the Spade Kingdom. Veyr turned the people who stood up to him into wisps.'],
      [11, 'YOU', 'Is anyone helping them?'],
      [13.6, 'SHRINE KEEPER', 'A woman named Neris. Her house is the Lantern Refuge, the first one on your right past Spade’s gate.'],
      [21, 'YOU', 'And him?'],
      [23, 'SHRINE KEEPER', 'He stays with me. The curse is gone, but he needs rest. Spade is no place for him yet.'],
      [29, 'YOU', 'Look after him. I’ll come back when the Triad is finished.'],
    ],
  };
}
function prepare(shot) {
  shot.duration = shot.keys.at(-1)[0] + 1;
  shot.position = new THREE.CatmullRomCurve3(shot.keys.map(k => k[1]));
  shot.look = new THREE.CatmullRomCurve3(shot.keys.map(k => k[2]));
  return shot;
}
Object.values(SHOTS).forEach(prepare);
const ease = k => k * k * (3 - 2 * k);

// A flashback opens on a black title card: the kingdom's suit and the memory's name, then the scene.
const CARD = 3.4; // seconds; Space cuts it short
const CARD_SUIT = { // suit and colour as on the loading screen's grimoire seals; the prologue belongs to all four
  mark: [['♣', '#b8dc87'], ['♥', '#81d7d0'], ['♦', '#edc374'], ['♠', '#b39add']],
  severing: [['♣', '#b8dc87']], heartPast: [['♥', '#81d7d0']], chainOrder: [['♦', '#edc374']],
};
const KINGDOM_SUIT = { CLOVER: CARD_SUIT.severing[0], HEART: CARD_SUIT.heartPast[0], DIAMOND: CARD_SUIT.chainOrder[0], SPADE: CARD_SUIT.mark[3] };
// flashbacks: { severing: createSeveringFlashback(...) }; a shot naming one runs it (begin/update/end).
// groundAt(x, z): terrain height, for shots placed on the hub's ground (the Ember Hound memory).
export function createCloverScenes({ camera, state, keys, campaign, canvas, heart = null, flashbacks = {}, groundAt = () => 0 }) {
  const shots = { ...SHOTS, hook: prepare(hookShot(heart)) };
  const overlay = document.createElement('section');
  overlay.id = 'cloverScene';
  overlay.hidden = true;
  overlay.setAttribute('aria-label', 'Clover story scene');
  overlay.innerHTML = `<div class="scene-veil"></div><div class="scene-top"><span class="scene-title">THE LIVING ROAD</span><span>SPACE · FASTER &nbsp; X · SKIP</span></div>
    <div class="scene-dialogue"><p class="scene-suit" aria-hidden="true"></p><p class="scene-chapter">III · THE CLOVER KINGDOM</p><p class="scene-speaker"></p><p class="scene-line" aria-live="polite" aria-atomic="true"></p></div>
    <div class="scene-card" aria-live="polite"><p class="card-suit"></p><p class="card-kicker"></p><h2 class="card-title"></h2></div>`;
  document.body.appendChild(overlay);
  const chapter = overlay.querySelector('.scene-chapter'), title = overlay.querySelector('.scene-title'), veil = overlay.querySelector('.scene-veil'), speaker = overlay.querySelector('.scene-speaker'), line = overlay.querySelector('.scene-line');
  const savedPosition = new THREE.Vector3(), savedRotation = new THREE.Quaternion(), look = new THREE.Vector3();
  const card = overlay.querySelector('.scene-card');
  const suit = overlay.querySelector('.scene-suit');
  let shot = null, time = -1, shown = -1, cardLeft = 0;
  const queue = [], pace = createPace();

  // Map key times onto the curve's own parameter so each key is reached at its second.
  function sample(curve, t) {
    const { keys: k } = shot, n = k.length - 1;
    let i = k.findIndex((key, j) => j === n || t < k[j + 1][0]);
    i = Math.min(i, n - 1);
    const local = ease(Math.min(1, Math.max(0, (t - k[i][0]) / (k[i + 1][0] - k[i][0]))));
    return curve.getPoint((i + local) / n);
  }
  // As in the hound scene: a lost mouse lock (Esc, focus change) resumes play rather than the intro screen.
  function keepPointerLock() {
    if (!canvas || document.pointerLockElement === canvas) return;
    const paused = () => { if (!state.cinematic && document.pointerLockElement !== canvas) document.querySelector('#resumeHint')?.classList.add('on'); };
    try { canvas.requestPointerLock()?.catch?.(paused); } catch { paused(); }
  }
  function finish() {
    pace.stop(); voice.release(shot.lines.map(l => l[2]));
    camera.position.copy(savedPosition); camera.quaternion.copy(savedRotation);
    shot.fx?.(Infinity, campaign);
    flashbacks[shot.flashback]?.end();
    shot = null; time = -1; cardLeft = 0; overlay.classList.remove('carding'); state.cinematic = false; overlay.hidden = true; document.body.classList.remove('story-playing');
    keys.clear();
    if (canvas) {
      state.locked = document.pointerLockElement === canvas;
      state.awaitResume = !state.locked;
      if (!state.locked) keepPointerLock();
    }
  }
  // input.js ignores keys during cinematics, so the scene listens for its own skip keys.
  // Capture first, so Space cannot buffer a jump or M open the atlas mid-scene.
  window.addEventListener?.('keydown', event => {
    if (time < 0 || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (event.repeat) return;
    if (event.code === 'KeyX') { keepPointerLock(); finish(); }
    else if (event.code === 'Escape') finish();
    else if (event.code === 'Space') { if (cardLeft > .6) cardLeft = .6; else pace.rush(); }
  }, true);

  return {
    get active() { return time >= 0; },
    get pending() { return queue.length > 0; }, // shots still waiting (e.g. the keeper's lead after the memory)
    // Where terrain should stream while a shot is away from the player, or null (stream around the player).
    get focus() { return time >= 0 ? shot.focus?.(time) ?? null : null; },
    // kind: 'meet' | 'sigil' | 'hook', the Clover story event that earns the shot.
    // Meeting Iven: you ask about the road, the Scar's memory plays, then Iven's instructions.
    queue(kind) {
      const before = queue.length;
      if (kind === 'mark') { // after the cure, on today's ground: the memory, then the keeper's lead to Spade
        const g = groundAt(MARK_PUP.x, MARK_PUP.z);
        shots.mark = prepare(markShot(g)); shots.lead = prepare(leadShot(g));
        queue.push('mark', 'lead');
      } else {
        if (kind === 'meet') queue.push('ask', 'severing');
        if (shots[kind]) queue.push(kind);
      }
      voice.preload(queue.slice(before).flatMap(k => shots[k].lines.map(l => l[2]))); // their voices start loading now
    },
    // Register a shot built at runtime (Diamond's shots depend on where the noisy south trail put its gate).
    // shot: { keys: [[seconds, Vector3, Vector3], ...], lines, title?, chapter?, flashback?, fx?, focus? }.
    define(name, shot) { shots[name] = prepare(shot); },
    observe(ready) {
      if (!queue.length || !ready || time >= 0) return;
      shot = shots[queue.shift()]; time = 0; shown = -1; pace.show();
      savedPosition.copy(camera.position); savedRotation.copy(camera.quaternion);
      state.cinematic = true; keys.clear();
      title.textContent = shot.title ?? 'THE LIVING ROAD'; chapter.textContent = shot.chapter ?? 'III · THE CLOVER KINGDOM'; overlay.classList.toggle('memory', Boolean(shot.flashback));
      flashbacks[shot.flashback]?.begin();
      // The kingdom's suit over the story text for the whole scene: a flashback's own suits, else the chapter's kingdom.
      const kingdom = Object.entries(KINGDOM_SUIT).find(([name]) => (shot.chapter ?? 'III · THE CLOVER KINGDOM').includes(name))?.[1];
      const suits = CARD_SUIT[shot.flashback] ?? (kingdom ? [kingdom] : []);
      suit.innerHTML = suits.map(([s, c]) => `<span style="color:${c}">${s}</span>`).join(''); suit.hidden = !suits.length;
      if (shot.flashback) { // the title card: 'A MEMORY · THE SEVERING' -> a small kicker over a big title
        const [kicker, name] = shot.title.includes(' · ') ? shot.title.split(' · ') : ['', shot.title];
        card.querySelector('.card-suit').innerHTML = (CARD_SUIT[shot.flashback] ?? []).map(([s, c]) => `<span style="color:${c}">${s}</span>`).join('');
        card.querySelector('.card-kicker').textContent = kicker; card.querySelector('.card-title').textContent = name;
        cardLeft = CARD; overlay.classList.add('carding'); card.style.opacity = '0';
      }
      veil.style.opacity = '1'; // open on black and fade in (no stale frame from the last shot)
      overlay.hidden = false; document.body.classList.add('story-playing');
    },
    update(realDt) {
      if (cardLeft > 0) { // black, the card fades in and out, and the scene's clock waits at 0
        cardLeft -= realDt;
        card.style.opacity = String(Math.max(0, Math.min(1, (CARD - cardLeft) / .6, cardLeft / .6)));
        camera.position.copy(sample(shot.position, 0)); camera.lookAt(look.copy(sample(shot.look, 0)));
        if (cardLeft <= 0) { cardLeft = 0; overlay.classList.remove('carding'); }
        return 10;
      }
      // The clock waits on a line still being read (the next line's time, or the fade-out).
      const dt = pace.step(realDt, time, shot.lines[shown + 1]?.[0] ?? shot.duration - 0.6);
      time += dt;
      const t = Math.min(time, shot.duration - 1);
      camera.position.copy(sample(shot.position, t));
      camera.lookAt(look.copy(sample(shot.look, t)));
      shot.fx?.(time, campaign);
      flashbacks[shot.flashback]?.update(time, dt);
      veil.style.opacity = String(Math.max(0, 1 - time / 0.8, (time - (shot.duration - 0.6)) / 0.6));
      const index = shot.lines.findLastIndex(l => time >= l[0]);
      if (index !== shown && index >= 0) {
        shown = index; speaker.textContent = shot.lines[index][1]; line.textContent = shot.lines[index][2]; pace.show(shot.lines[index][2]);
        line.classList.remove('in'); void line.offsetWidth; line.classList.add('in');
      }
      if (time >= shot.duration) finish();
      return 10;
    },
    reset() { if (time >= 0) finish(); queue.length = 0; },
  };
}
