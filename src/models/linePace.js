// Voice pacing for the boss fights' cutscenes, as in the story scenes (controllers/scenePace.js): the cutscene clock
// never passes the next line (or the cutscene's end) while the current line is still being spoken, or has not been
// on screen long enough to read. It creeps up to just short of that moment and holds there.
// speaking: a recorded line is playing (views/voice.js). The game and the movement lab pass it; when it is undefined
// (tests) the clock runs as written.
const AFTER_VOICE = 0.3; // a breath between a spoken line and what follows (as controllers/scenePace.js)
export const readSeconds = text => text ? Math.max(2.5, text.trim().split(/\s+/).length * 0.3) : 0;

export function createLineHold() {
  let need = 0, breath = 0; // seconds of reading left on the current line; of quiet still owed after a voice
  return {
    /** A line was just shown. */
    said(text) { need = readSeconds(text); },
    reset() { need = breath = 0; },
    /** The cutscene clock's step from `time`, with the next line or the cutscene's end due at nextAt. */
    step(dt, time, nextAt, speaking) {
      need = Math.max(0, need - dt); breath = speaking ? AFTER_VOICE : Math.max(0, breath - dt);
      if (speaking === undefined || (!speaking && need <= 0 && breath <= 0) || time + dt < nextAt) return dt;
      return Math.min(dt * 0.08, Math.max(0, nextAt - 1e-3 - time));
    },
  };
}
/** The first of `times` still ahead of `time`, else `end`. */
export const nextAt = (times = [], time, end) => times.find(t => t > time) ?? end;
