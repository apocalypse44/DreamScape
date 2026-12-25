// The "i" help panel (top right): what to do next for the current quest step, with its keys, plus the
// basic controls. Reads the same live state as the grimoire journal. Click the icon or press H; when
// the step changes it opens by itself for a few seconds, as a tip.
import { grimoireQuests } from '../models/grimoireJournal.js';
import { REGIONS } from '../models/wildMagic.js';

const PEEK = 9; // seconds a new step's tip stays open
const KEY = /\b(Shift|Space|[EQFMGVX])\b/g; // single capitals the hints use for keys
const escape = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const withKeys = text => escape(text).replace(KEY, '<kbd>$1</kbd>');
const CONTROLS = [
  ['W A S D', 'Move'], ['Shift', 'Run (stirs chaos)'], ['Space', 'Jump'],
  ['C', 'Sneak (calms you)'], ['Click', 'Throw a gale'], ['E', 'Talk · use · pet · in Spade, call the wisps'],
  ['Q', 'In Spade, push the wisps · in Heart, the Tide Hook'], ['F', 'In Spade, call the wisps back'],
  ['V X', 'In Diamond, fit or lift a relay piece'], ['L', 'In Clover, study how the roots grow'], ['B', 'In Heart, light the spirit’s path'],
  ['G', 'Mana surge into Chaos'], ['M', 'Map and journal'], ['T', 'Show or hide the route'], ['N', 'Music on or off'],
  ['1–5', 'Demo: jump to the tower or a kingdom gate'], ['I', 'Hide side panels'], ['R', 'Hold to restart the whole story'],
];

export function createHelpPanel({ quest, spade, clover, heart, diamond, state, finale = null, wild = null, region = () => 'hub' }) {
  const button = document.createElement('button');
  button.id = 'helpButton'; button.type = 'button';
  button.setAttribute('aria-label', 'What to do next (H)'); button.setAttribute('aria-expanded', 'false');
  button.innerHTML = '<span aria-hidden="true">i</span><kbd>H</kbd>';
  const panel = document.createElement('aside');
  panel.id = 'helpPanel'; panel.className = 'leaf'; panel.hidden = true; panel.setAttribute('aria-label', 'What to do next');
  panel.innerHTML = `<small class="help-chapter"></small><h3></h3><p class="help-progress"></p><p class="help-hint" aria-live="polite"></p>
    <details><summary>CONTROLS</summary><dl>${CONTROLS.map(([k, v]) => `<dt><kbd>${k}</kbd></dt><dd>${v}</dd>`).join('')}</dl></details>
    <details><summary>MUSIC CREDITS</summary><p>“Reverie”, “Legionnaire” and “Anabasis I” by <a href="https://www.scottbuckley.com.au/library/" target="_blank" rel="noopener">Scott Buckley</a>, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Playback uses fades, loops and excerpts.</p></details>
    <p class="help-pages"></p>
    <small class="help-foot">CALM · WALK GENTLY &nbsp;✧&nbsp; CHAOS · RUN OR G &nbsp;✧&nbsp; H CLOSES</small>`;
  document.body.append(button, panel);
  const pagesEl = panel.querySelector('.help-pages');

  let pinned = false, peek = 0, last = null, lastProgress = null, poll = 0;
  const show = () => {
    panel.hidden = !(pinned || peek > 0);
    button.setAttribute('aria-expanded', String(!panel.hidden));
  };
  const toggle = () => { pinned = !(pinned || peek > 0); peek = 0; show(); };
  button.addEventListener('click', toggle);
  addEventListener('keydown', event => {
    if (event.code !== 'KeyH' || event.repeat || event.ctrlKey || event.metaKey || event.altKey || state.cinematic) return;
    if (/INPUT|TEXTAREA|SELECT/.test(event.target.tagName) || event.target.isContentEditable) return; // typing in a form (playtest)
    event.preventDefault(); toggle();
  });

  function current() {
    const tasks = grimoireQuests(quest, spade, clover, diamond, heart, finale);
    return tasks.find(t => !t.done && !t.locked) ?? tasks.at(-1);
  }
  const tracker = document.querySelector('#questGoal'); // the objective under the world clock: same step, short form
  function render(task) {
    if (tracker) {
      tracker.querySelector('.qg-chapter').textContent = task.chapter;
      tracker.querySelector('.qg-title').textContent = task.title;
      tracker.querySelector('.qg-progress').textContent = task.done ? 'Done' : task.progress;
    }
    panel.querySelector('.help-chapter').textContent = task.chapter;
    panel.querySelector('h3').textContent = task.title;
    panel.querySelector('.help-progress').textContent = task.done ? 'Done' : task.progress;
    panel.querySelector('.help-hint').innerHTML = withKeys(task.hint);
  }

  return {
    update(dt) {
      if (peek > 0 && (peek -= dt) <= 0) show();
      if ((poll -= dt) > 0) return;
      poll = 0.5;
      if (wild) {
        const here = region(), set = wild.region(here);
        const text = `LOST PAGES · ${REGIONS[here]} ${set.found}/${set.total} · ALL ${wild.found}/${wild.total}${set.complete ? '' : here === 'hub' ? ' · FOLLOW YOUR DOG WHEN CALM' : ' · FOLLOW THE WIND WHEN CALM'}`;
        if (pagesEl.textContent !== text) pagesEl.textContent = text;
      }
      const task = current(), step = `${task.id}:${task.hint}`, progress = task.done ? 'Done' : task.progress;
      if (progress !== lastProgress) { lastProgress = progress; render(task); } // counts (embers 1/3 → 2/3) change without a new hint
      if (step === last) return;
      last = step; render(task);
      if (!pinned) { peek = PEEK; show(); } // a new step (or the first one, at game start): show it once as a tip
    },
  };
}
