// The key that matters while climbing (models/parkour.js `hint`), low in the middle of the screen. Used by the chase and the lab.
const KEYS = {
  grab: [['E', 'grab']],
  wall: [['W A S D', 'climb'], ['Space', 'leap off']],
  hang: [['W', 'pull up'], ['S', 'let go']],
};
export function createClimbPrompt() {
  const el = document.createElement('div'); el.id = 'climbPrompt'; el.hidden = true; document.body.append(el);
  let shown = null, linger = 0;
  return {
    /** hint: 'grab', 'wall', 'hang' or null. A prompt stays a moment, so passing an edge does not make it flicker. */
    update(dt, hint) {
      if (hint) linger = .25; else if ((linger -= dt) > 0) return;
      const now = KEYS[hint] ? hint : null; if (now === shown) return;
      shown = now; el.hidden = !now; if (now) el.innerHTML = KEYS[now].map(([key, what]) => `<span><kbd>${key}</kbd>${what}</span>`).join('');
    },
  };
}
