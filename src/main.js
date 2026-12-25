import { mountView } from './views/hud.js';
import { startGame } from './controllers/game.js';
import { chooseTestStart } from './views/testStart.js';
import { mountHome } from './views/homeScreen.js';
import { startPlaytest } from './views/playtest.js';
import { createSaves } from './models/saveGame.js';

async function main() {
  try {
    // A saved journey continues in its own world: name its seed in the URL before the world is built from it.
    const params = new URLSearchParams(location.search), saves = createSaves(globalThis.localStorage, params), saved = saves.load();
    if (saved) { params.set('seed', saved.seed); history.replaceState(null, '', `?${params}`); }
    const newGame = () => { saves.erase(saved.seed); params.delete('seed'); location.search = params; }; // reload: a fresh world
    mountHome({ onNew: saved ? newGame : null }); // the home screen in front of the loading screen (skipped for ?scene / ?unlock / ?start)
    const playtest = startPlaytest(); // ?playtest: welcome, recorder and interview for remote testers (PLAYTEST.md)
    const ui = await mountView();
    if (!window.THREE) throw new Error('Three.js could not load. Check your internet connection.');
    const testStartId = await chooseTestStart(ui);
    startGame(ui, { testStartId, playtest, saves, saved });
  } catch (error) {
    console.error('Dreamscape could not start.', error);
    const message = document.createElement('p');
    message.textContent = `Dreamscape could not start: ${error.message}. Run start-demo.bat and use the HTTP address.`;
    document.querySelector('#app').replaceChildren(message);
  }
}

main();
