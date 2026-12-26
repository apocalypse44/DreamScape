// The saved journey: one JSON snapshot per world seed in localStorage, so a refresh or a crash loses nothing.
// Each story model owns its own snapshot()/restore(); this module gathers them and keeps the storage safe.
// `parts` = { quest, spade, clover, heart, diamond, inventory, mana, won (Set of beaten bosses), wild, sky (the four rivers) }.
const VERSION = 1, LAST = 'dreamscape.save.last', KEY = seed => `dreamscape.save.${seed}`;
// Developer and playtest links start clean every time, and never touch the player's own journey.
const NO_SAVES = ['scene', 'unlock', 'start', 'playtest'];

export function createSaves(storage, params = new URLSearchParams()) {
  const enabled = !NO_SAVES.some(name => params.has(name));
  return {
    enabled,
    /** The journey for the URL's seed, or the latest one when the URL names none. Null if there is none to trust. */
    load() {
      if (!enabled) return null;
      try {
        const saved = JSON.parse(storage.getItem(KEY(params.get('seed') ?? storage.getItem(LAST))));
        return saved?.version === VERSION && Number.isInteger(saved.seed) ? saved : null;
      } catch { return null; }
    },
    write(data) {
      if (!enabled) return false;
      try {
        storage.setItem(KEY(data.seed), JSON.stringify({ version: VERSION, ...data }));
        storage.setItem(LAST, String(data.seed));
        return true;
      } catch { return false; } // storage full or blocked: play on, unsaved
    },
    /** A save that would not restore: keep a copy, because the fresh game is about to autosave over it. */
    setAside(seed) { try { storage.setItem(`${KEY(seed)}.unreadable`, storage.getItem(KEY(seed))); } catch { /* storage full or blocked */ } },
    erase(seed) { try { storage.removeItem(KEY(seed)); storage.removeItem(LAST); } catch { /* nothing kept */ } },
  };
}

export function takeSnapshot({ quest, spade, clover, heart, diamond, inventory, mana, won, wild, sky }) {
  return {
    quest: quest.snapshot(), campaign: spade.campaign.snapshot(), echo: spade.echo.snapshot(), castle: spade.castle.discovery.snapshot(),
    clover: clover.snapshot(), heart: heart.snapshot(), diamond: diamond.snapshot(),
    items: inventory.items.map(item => item.id), mana: mana.value, won: [...won], wild: wild.snapshot(), sky: sky?.snapshot(),
  };
}

/** Call after a full reset. Items are added silently, so no toast, page or boss is triggered by a reload. */
export function applySnapshot(saved, { quest, spade, clover, heart, diamond, inventory, mana, won, wild, sky }) {
  quest.restore(saved.quest);
  spade.campaign.restore(saved.campaign); spade.echo.restore(saved.echo); spade.castle.discovery.restore(saved.castle);
  clover.restore(saved.clover); heart.restore(saved.heart); diamond.restore(saved.diamond);
  for (const id of saved.items) inventory.add(id, { silent: true });
  mana.set(saved.mana);
  for (const kind of saved.won) won.add(kind);
  wild.restore(saved.wild); sky?.restore(saved.sky); // older saves have no rivers
}

/** The boss a restored traveller still has to face: the sigil that calls them is held, the win is not. */
export function pendingBoss(inventory, won) {
  return inventory.has('prism-sigil') && !won.has('sile') ? 'sile'
    : inventory.has('tide-sigil') && !won.has('morcant') ? 'morcant' : null;
}
