// The Ember Hound: chaos curses the dog, and its fire tears a path of stones round the Grimoire Tower. The traveller
// chases it up that path (models/houndChase.js), gathers its three embers, and offers them at the shrine to cure it.
import { COURSE } from './houndChase.js';

export const SHRINE = { x: 0, z: -11 }; // straight ahead of the spawn point, inside talk range
const EMBERS = 3; // one at the end of each act of the chase
/** The Tower's land. The dog belongs to it: it never goes to the kingdoms (350 m out and more), and its curse wakes only here. */
export const TOWER_LAND = 290;
const TALK_RADIUS = 14;
const OFFER_RADIUS = 8;
/** The plaza before the tower door, where the cursed hound runs to and the chase begins. */
export const CHASE_START = { x: SHRINE.x - 2, z: SHRINE.z + 12 };

const SHRINE_LINES = {
  companion: 'Your companion fears the wild. Walk gently and the world stays soft. Run wild and the hound will be lost to the flames. If that happens, follow it, gather three embers, and bring them to me.',
  cursed: 'The hound burns. Its fire tears the stones from the earth and carries them round the tower. Climb after it. Each ember it sheds weakens the curse. At the top, do not chase it. Be still, and let it know you.',
  return: 'You carry the embers. Be still, and offer them here.',
  cured: 'The hound is free. Travel west to Spade and find Neris at the Lantern Refuge, the first house on your right beyond the gate. She shelters those whose memories the Triad stole.'
};
const DROWNED = 'The shrine\'s voice is lost in the noise. Be still to hear it.';

// Each ember waits at the end of an act: the top of the climb, the far side of the wall run, the crown above the spire.
function placeEmbers(world) {
  const floor = world.heightAt(SHRINE.x, SHRINE.z, .06);
  return COURSE.filter(p => p.act).map(p => ({ x: SHRINE.x + p.x, y: floor + p.y + 1.2, z: SHRINE.z + p.z, taken: false }));
}

export function createQuest({ world, state, player, onEmberPickup, onOfferEmbers, demoCured = false }) {
  const embers = placeEmbers(world);
  let stage = 'companion';
  let offering = false;
  const taken = () => embers.filter(ember => ember.taken).length;
  const quest = {
    embers,
    get stage() { return stage; },
    /** The chase's own line for the HUD while it runs (controllers/emberChase.js), else null. */
    chaseGoal: null,
    restless: false,
    /** The traveller is out of the Tower's land: the dog waits at the Tower. */
    away: false,
    nearShrine: false,
    drowned: false,
    shrineText: '',
    goal: '',
    /** Developer (movement-lab links): jump to 'cursed' (the hound wakes) or 'cured' (the cure scene plays). */
    debugStage(next) {
      stage = next;
      if (next === 'cured') for (const ember of embers) ember.taken = true;
    },
    /** The chase hands over its embers in order; with the third the hound is calm enough to be led to the shrine. */
    collect(count) {
      if (stage !== 'cursed') return;
      for (let i = taken(); i < Math.min(count, EMBERS); i++) { embers[i].taken = true; onEmberPickup?.(i, i + 1, EMBERS); }
      if (taken() === EMBERS) stage = 'return';
    },

    update() {
      // Two thresholds, so hovering around one value never flips the mode back and forth.
      if (state.mode !== 'chaos' && state.chaos > 0.65) state.mode = 'chaos';
      else if (state.mode === 'chaos' && state.chaos < 0.4) state.mode = 'calm';
      const calm = state.mode === 'calm';
      const out = Math.hypot(player.position.x, player.position.z);
      quest.away = out > (quest.away ? TOWER_LAND - 30 : TOWER_LAND);
      quest.restless = !quest.away && stage === 'companion' && calm && state.chaos > 0.5;
      if (stage === 'companion' && !calm && !quest.away) stage = 'cursed';

      const shrineDistance = Math.hypot(player.position.x - SHRINE.x, player.position.z - SHRINE.z);
      if (stage === 'return' && calm && !quest.chaseGoal && shrineDistance < OFFER_RADIUS && !offering) {
        if (onOfferEmbers) {
          offering = true;
          onOfferEmbers(() => {
            if (stage !== 'return') return;
            offering = false;
            stage = 'cured';
            quest.update();
          });
        } else {
          stage = 'cured';
        }
      }

      quest.nearShrine = shrineDistance < TALK_RADIUS && !quest.chaseGoal; // no conversation in the middle of the chase
      quest.drowned = !calm; // the shrine only speaks to a calm player
      quest.shrineText = calm ? SHRINE_LINES[stage] : DROWNED;
      quest.goal = quest.chaseGoal ?? {
        companion: quest.away ? 'YOUR DOG WAITS AT THE GRIMOIRE TOWER' : quest.restless ? 'THE HOUND GROWS RESTLESS…' : 'EXPLORE WITH YOUR COMPANION',
        cursed: `EMBERS ${taken()}/${EMBERS} · FOLLOW THE HOUND TO THE GRIMOIRE TOWER`,
        return: 'BRING THE EMBERS TO THE SHRINE KEEPER · BE STILL TO OFFER THEM',
        cured: 'NEXT · SPADE KINGDOM · FIND NERIS AT LANTERN REFUGE'
      }[stage];
    },

    // Where the cursed hound runs until the chase begins: the plaza, from wherever the curse woke.
    nextEmber: () => CHASE_START,

    // The shrine beam shows which mode the current step needs.
    wantsChaos() { return stage === 'cursed'; },

    snapshot: () => ({ stage, taken: embers.map(ember => ember.taken) }),
    /** Continue a saved game (models/saveGame.js). Call after reset(). Embers come in order now; older saves could hold any of them. */
    restore(saved) {
      stage = saved.stage;
      const count = stage === 'return' || stage === 'cured' ? EMBERS : stage === 'cursed' ? Math.min(EMBERS - 1, saved.taken.filter(Boolean).length) : 0;
      embers.forEach((ember, i) => { ember.taken = i < count; });
      quest.update();
    },

    reset() {
      stage = demoCured ? 'cured' : 'companion';
      offering = false; quest.chaseGoal = null;
      for (const ember of embers) ember.taken = demoCured;
      quest.update();
    }
  };
  return quest;
}
