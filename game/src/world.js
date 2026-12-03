// The game's rules and state, with no drawing and no browser in it: the anvil of word
// tiles, the deck, forging two tiles into a compound word, the streak and forge heat,
// the timer, hints, the lexicon and family sets. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import { ANIM, GAME, SCORING, TILES } from './config.js';
import { BY_PART, BY_WORD, COMPOUNDS } from './words.js';

export const EVENT_FORGE = 1;
export const EVENT_MISS = 2;
export const EVENT_FAMILY = 4;
export const EVENT_OVER = 8;
export const EVENT_HINT = 16;

/** A tile's position on the anvil, from its slot index. */
export function tileRect(index) {
  const col = index % TILES.cols;
  const row = Math.floor(index / TILES.cols);
  return {
    x: TILES.x0 + col * (TILES.width + TILES.gapX),
    y: TILES.y0 + row * (TILES.height + TILES.gapY),
    width: TILES.width,
    height: TILES.height,
  };
}

export function createWorld(random) {
  const tiles = [];
  for (let index = 0; index < TILES.count; index += 1) {
    const rect = tileRect(index);
    tiles.push({
      part: '', key: index, x: rect.x, y: rect.y, width: rect.width, height: rect.height,
      state: 'idle', t: 0, fuseX: 0, fuseY: 0, shakeX: 0,
    });
  }
  const state = {
    tiles, deck: [], selected: [], score: 0, timeLeft: GAME.timeSeconds, elapsed: 0,
    streak: 0, bestStreak: 0, heat: 0, hintsLeft: GAME.hints, misses: 0,
    forged: [], families: {}, clue: null, clueWord: '', floats: [], sparks: [],
    over: false, won: false, playing: false, forgedCount: 0,
  };

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  /** Every part in the dictionary, shuffled: the deck the anvil draws from. */
  function buildDeck() {
    const parts = [];
    for (const c of COMPOUNDS) parts.push(c.a, c.b);
    state.deck = shuffle(parts);
  }

  function trayParts() {
    const set = new Set();
    for (const tile of tiles) if (tile.part !== '') set.add(tile.part);
    return set;
  }

  /** Draw one part that is not already on the anvil; rebuild the deck when it runs dry. */
  function drawPart() {
    const tray = trayParts();
    for (let tries = 0; tries < 40; tries += 1) {
      if (state.deck.length === 0) buildDeck();
      const part = state.deck.pop();
      if (!tray.has(part)) return part;
      state.deck.unshift(part);
    }
    return null;
  }

  /** Every pair of tray tiles that forges a real word right now, in either order:
   * SEA + FOOD is SEAFOOD no matter which tile the player taps first. */
  function forgeablePairs() {
    const pairs = [];
    for (let i = 0; i < tiles.length; i += 1) {
      if (tiles[i].part === '') continue;
      for (let j = i + 1; j < tiles.length; j += 1) {
        if (tiles[j].part === '') continue;
        if (BY_WORD.has(tiles[i].part + tiles[j].part) || BY_WORD.has(tiles[j].part + tiles[i].part)) pairs.push([i, j]);
      }
    }
    return pairs;
  }

  /**
   * The anvil must always offer at least one forgeable pair. When none is on it, swap one
   * tile's part for the partner of a part already there.
   */
  function ensureForgeable() {
    if (forgeablePairs().length > 0) return;
    const busy = tiles.filter((t) => t.state === 'fusing' || t.state === 'shaking' || t.part === '');
    const calm = tiles.filter((t) => t.state !== 'fusing' && t.state !== 'shaking' && t.part !== '');
    if (calm.length < 2) return;
    const anchor = calm[Math.floor(random() * calm.length)];
    const options = (BY_PART.get(anchor.part) || []).filter((c) => c.a !== anchor.part || c.b !== anchor.part);
    if (options.length === 0) return;
    const pick = options[Math.floor(random() * options.length)];
    const partner = pick.a === anchor.part ? pick.b : pick.a;
    const tray = trayParts();
    if (tray.has(partner)) return;
    const victims = calm.filter((t) => t !== anchor);
    const victim = victims[Math.floor(random() * victims.length)];
    victim.part = partner;
    victim.state = 'entering';
    victim.t = 0;
  }

  function dealTile(tile) {
    const part = drawPart();
    if (part === null) return;
    tile.part = part;
    tile.state = 'entering';
    tile.t = 0;
    tile.shakeX = 0;
  }

  function addFloat(text, x, y, color) {
    state.floats.push({ text, x, y, t: 0, color });
    if (state.floats.length > 12) state.floats.shift();
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 60 + random() * 220;
      state.sparks.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
        t: 0, life: 0.4 + random() * 0.5, color,
      });
    }
    if (state.sparks.length > 160) state.sparks.splice(0, state.sparks.length - 160);
  }

  function reset() {
    buildDeck();
    for (const tile of tiles) {
      tile.state = 'idle';
      tile.t = 0;
      tile.shakeX = 0;
      dealTile(tile);
    }
    state.selected = [];
    state.score = 0;
    state.timeLeft = GAME.timeSeconds;
    state.elapsed = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.heat = 0;
    state.hintsLeft = GAME.hints;
    state.misses = 0;
    state.forged = [];
    state.families = {};
    state.clue = null;
    state.clueWord = '';
    state.floats = [];
    state.sparks = [];
    state.over = false;
    state.won = false;
    state.playing = false;
    state.forgedCount = 0;
    ensureForgeable();
  }

  function multiplier() {
    return Math.min(SCORING.maxMultiplier, 1 + SCORING.streakStep * state.streak);
  }

  /** Try to forge the two selected tiles. Returns the event flags for this attempt. */
  function tryForge() {
    if (state.selected.length !== 2 || state.over) return 0;
    const [ia, ib] = state.selected;
    const ta = tiles[ia];
    const tb = tiles[ib];
    state.selected = [];
    if ((ta.state !== 'idle' && ta.state !== 'entering') || (tb.state !== 'idle' && tb.state !== 'entering')) return 0;
    const word = BY_WORD.get(ta.part + tb.part) ?? BY_WORD.get(tb.part + ta.part);
    const midX = (ta.x + tb.x + ta.width) / 2;
    const midY = (ta.y + tb.y + ta.height) / 2;
    if (!word) {
      ta.state = 'shaking';
      tb.state = 'shaking';
      ta.t = 0;
      tb.t = 0;
      state.streak = 0;
      state.heat = Math.max(0, state.heat - 1);
      state.misses += 1;
      addFloat('CLANG! Not a word', midX, midY - 60, '#e5534b');
      return EVENT_MISS;
    }
    const points = Math.round(word.w.length * SCORING.perLetter * multiplier());
    state.score += points;
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.heat = Math.min(5, state.streak);
    state.forgedCount += 1;
    state.forged.push({ word: word.w, points, a: word.a, b: word.b });
    ta.state = 'fusing';
    tb.state = 'fusing';
    ta.t = 0;
    tb.t = 0;
    ta.fuseX = midX - ta.width / 2;
    ta.fuseY = midY - ta.height / 2;
    tb.fuseX = midX - tb.width / 2;
    tb.fuseY = midY - tb.height / 2;
    burst(midX, midY, '#f2c94c', 26);
    burst(midX, midY, '#e86a2a', 14);
    addFloat(`+${points}  ${word.w}`, midX, midY - 70, '#f2c94c');
    if (state.clueWord === word.w) {
      state.clue = null;
      state.clueWord = '';
    }
    let events = EVENT_FORGE;
    const family = state.families[word.a] ?? 0;
    state.families[word.a] = family + 1;
    if (state.families[word.a] === GAME.familySetSize) {
      state.score += GAME.familyBonus;
      addFloat(`FAMILY SET ${word.a} +${GAME.familyBonus}`, midX, midY - 110, '#7dc383');
      burst(midX, midY - 40, '#7dc383', 18);
      events |= EVENT_FAMILY;
    }
    return events;
  }

  /** Tap a tile: select it, or forge it with the tile already selected. A tile still
   * sliding in can be picked: the anvil never ignores a tap. */
  function selectTile(index) {
    if (state.over || !state.playing) return 0;
    const tile = tiles[index];
    if (!tile || tile.part === '' || (tile.state !== 'idle' && tile.state !== 'entering')) return 0;
    const at = state.selected.indexOf(index);
    if (at >= 0) {
      state.selected.splice(at, 1);
      return 0;
    }
    state.selected.push(index);
    if (state.selected.length === 2) return tryForge();
    return 0;
  }

  /** Spend a hint: show a riddle for one word forgeable on the anvil right now. */
  function useHint() {
    if (state.over || !state.playing || state.hintsLeft <= 0) return 0;
    const pairs = forgeablePairs();
    if (pairs.length === 0) return 0;
    const [ia, ib] = pairs[Math.floor(random() * pairs.length)];
    const word = BY_WORD.get(tiles[ia].part + tiles[ib].part) ?? BY_WORD.get(tiles[ib].part + tiles[ia].part);
    state.clue = word.c;
    state.clueWord = word.w;
    state.hintsLeft -= 1;
    return EVENT_HINT;
  }

  function tileAt(x, y) {
    for (let index = 0; index < tiles.length; index += 1) {
      const t = tiles[index];
      if (x >= t.x && x <= t.x + t.width && y >= t.y && y <= t.y + t.height) return index;
    }
    return -1;
  }

  /**
   * One fixed step. The clock runs only while the game is playing; tile animations,
   * floating scores and sparks always advance.
   */
  function step(dt) {
    state.elapsed += dt;
    if (state.playing && !state.over) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.over = true;
        state.won = state.score >= GAME.targetScore;
        state.selected = [];
        return EVENT_OVER;
      }
    }
    let events = 0;
    for (const tile of tiles) {
      if (tile.state === 'fusing') {
        tile.t += dt;
        const k = Math.min(1, tile.t / ANIM.fuse);
        tile.x += (tile.fuseX - tile.x) * Math.min(1, dt * 18);
        tile.y += (tile.fuseY - tile.y) * Math.min(1, dt * 18);
        if (k >= 1) {
          const rect = tileRect(tile.key);
          tile.x = rect.x;
          tile.y = rect.y;
          dealTile(tile);
          ensureForgeable();
        }
      } else if (tile.state === 'shaking') {
        tile.t += dt;
        tile.shakeX = Math.sin(tile.t * 55) * 9 * (1 - tile.t / ANIM.shake);
        if (tile.t >= ANIM.shake) {
          tile.state = 'idle';
          tile.t = 0;
          tile.shakeX = 0;
        }
      } else if (tile.state === 'entering') {
        tile.t += dt;
        if (tile.t >= ANIM.enter) {
          tile.state = 'idle';
          tile.t = 0;
        }
      }
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      state.floats[i].t += dt;
      state.floats[i].y -= dt * 34;
      if (state.floats[i].t >= ANIM.float) state.floats.splice(i, 1);
    }
    for (let i = state.sparks.length - 1; i >= 0; i -= 1) {
      const s = state.sparks[i];
      s.t += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 320 * dt;
      if (s.t >= s.life) state.sparks.splice(i, 1);
    }
    return events;
  }

  reset();
  return {
    state, reset, step, selectTile, tryForge, useHint, tileAt,
    forgeablePairs, multiplier, tileRect,
  };
}
