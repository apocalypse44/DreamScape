import { toast } from '../views/overlay.js';

export function bindInput({ state, keys, pointerButtons, player, renderer, camera, ui, onReset, onStress }) {
  const { enterButton, introEl } = ui;
  // R restarts the whole story, so it must be held: a brush of the key next to E and T only shows the warning.
  const HOLD_RESET = 1500;
  let resetTimer = 0;
  function cancelReset() { clearTimeout(resetTimer); resetTimer = 0; }
  function clearInput() {
    cancelReset();
    keys.clear();
    pointerButtons.clear();
    player.velocity.x = 0;
    player.velocity.z = 0;
  }

  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearInput();
  });
  enterButton.addEventListener("click", () => {
    // Firefox rejects when the window isn't focused; the next click simply retries.
    if (!enterButton.disabled) try { renderer.domElement.requestPointerLock()?.catch?.(() => {}); } catch { /* next click */ }
  });
  document.addEventListener("pointerlockchange", () => {
    state.locked = document.pointerLockElement === renderer.domElement;
    clearInput();
    if (state.locked) document.activeElement?.blur();
    // The map frees the mouse on purpose: stay in play mode (no intro screen) while it is open or
    // while waiting for the click that resumes after it closed.
    const inPlay = state.locked || state.mapOpen || state.awaitResume || state.cinematic;
    document.body.classList.toggle("playing", inPlay);
    introEl.classList.toggle("hidden", inPlay);
    if (state.locked) state.awaitResume = false;
  });
  document.addEventListener("mousemove", event => {
    if (!state.locked || state.cinematic) return;
    state.yaw -= event.movementX * 0.0022;
    state.pitch -= event.movementY * 0.002;
    state.pitch = THREE.MathUtils.clamp(state.pitch, -1.35, 1.35);
  });
  document.addEventListener("keydown", event => {
    if (!state.locked || state.cinematic || !document.hasFocus()) return;
    keys.add(event.code);
    if (event.code === 'KeyI' && !event.repeat) {
      document.body.classList.toggle('right-panels-hidden');
      event.preventDefault();
    }
    if (event.code === 'KeyR' && !event.repeat && !resetTimer) {
      toast('KEEP HOLDING R TO RESTART THE WHOLE STORY', HOLD_RESET);
      resetTimer = setTimeout(() => { resetTimer = 0; onReset(); }, HOLD_RESET);
    }
    if (event.code === 'BracketRight' && !event.repeat) onStress(1);
    if (event.code === 'BracketLeft' && !event.repeat) onStress(-1);
    if (event.code === "Space" && !event.repeat) player.jumpBuffer = 0.15; // player.js decides if it can jump
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
  });
  document.addEventListener("keyup", event => {
    keys.delete(event.code);
    if (event.code === 'KeyR') cancelReset();
  });
  document.addEventListener("mousedown", event => {
    if (state.locked && !state.cinematic) pointerButtons.add(event.button);
  });
  document.addEventListener("mouseup", event => pointerButtons.delete(event.button));
  document.addEventListener("contextmenu", event => {
    if (state.locked) event.preventDefault();
  });
  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

}
