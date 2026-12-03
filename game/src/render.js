// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Warm forge palette: charcoal, brass and ember orange, canvas text for the HUD,
// the anvil, the clue bar, the lexicon and the panels.
import { BUTTONS, CLUE, FIELD, FONT, GAME, LEXICON, PALETTE, TILES } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawBackdrop() {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, '#1d1610');
    grad.addColorStop(0.6, PALETTE.backdrop);
    grad.addColorStop(1, '#241608');
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Forge glow along the bottom.
    const glow = context.createRadialGradient(640, 760, 40, 640, 760, 620);
    glow.addColorStop(0, 'rgba(232, 106, 42, 0.30)');
    glow.addColorStop(1, 'rgba(232, 106, 42, 0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawHud(state, muted) {
    context.textBaseline = 'alphabetic';
    text('WORDSMITH', 48, 34, 26, PALETTE.gold, 'left', true);
    text(`SCORE  ${state.score}`, 48, 62, 24, PALETTE.text, 'left', true);
    // Progress to the target, centred.
    const barX = 400;
    const barW = 480;
    const barY = 40;
    const ratio = Math.min(1, state.score / GAME.targetScore);
    context.fillStyle = '#33291c';
    roundRect(context, barX, barY, barW, 18, 9);
    context.fill();
    context.fillStyle = ratio >= 1 ? PALETTE.green : PALETTE.amber;
    if (ratio > 0) {
      roundRect(context, barX, barY, Math.max(18, barW * ratio), 18, 9);
      context.fill();
    }
    text(`TARGET ${GAME.targetScore}`, 640, 34, 20, PALETTE.muted, 'center');
    // Timer, streak and heat on the right.
    const seconds = Math.ceil(state.timeLeft);
    const urgent = seconds <= 15 && state.playing && !state.over;
    text(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`, 1232, 36, 30, urgent ? PALETTE.red : PALETTE.text, 'right', true);
    text(state.streak > 1 ? `STREAK x${state.streak}` : 'STREAK —', 1232, 62, 18, state.streak > 1 ? PALETTE.hot : PALETTE.muted, 'right', true);
    // Heat pips: one lit pip per streak point, up to five.
    for (let i = 0; i < 5; i += 1) {
      context.fillStyle = i < state.heat ? PALETTE.hot : '#3a2d1e';
      context.beginPath();
      context.arc(1030 + i * 26, 28, 8, 0, Math.PI * 2);
      context.fill();
    }
    text('HEAT', 1010, 33, 14, PALETTE.muted, 'right');
    if (muted) text('MUTED', 900, 62, 14, PALETTE.muted, 'right');
  }

  function drawTile(tile, index, selected) {
    const isSelected = selected.includes(index);
    const x = tile.x + (tile.state === 'shaking' ? tile.shakeX : 0);
    const y = tile.y;
    const entering = tile.state === 'entering' ? Math.min(1, tile.t / 0.35) : 1;
    context.save();
    context.globalAlpha = 0.35 + 0.65 * entering;
    const grad = context.createLinearGradient(x, y, x, y + tile.height);
    if (tile.state === 'fusing') {
      grad.addColorStop(0, '#fff3c4');
      grad.addColorStop(1, '#f2a33c');
    } else {
      grad.addColorStop(0, PALETTE.tileTop);
      grad.addColorStop(1, PALETTE.tile);
    }
    context.fillStyle = grad;
    roundRect(context, x, y, tile.width, tile.height, 12);
    context.fill();
    context.lineWidth = isSelected ? 4 : 2;
    context.strokeStyle = isSelected ? PALETTE.tileSelected : PALETTE.tileEdge;
    if (tile.state === 'fusing') context.strokeStyle = '#fff3c4';
    if (tile.state === 'shaking') context.strokeStyle = PALETTE.tileBad;
    context.stroke();
    if (isSelected) {
      context.save();
      context.shadowColor = PALETTE.tileSelected;
      context.shadowBlur = 18;
      context.strokeStyle = PALETTE.tileSelected;
      context.lineWidth = 2;
      roundRect(context, x, y, tile.width, tile.height, 12);
      context.stroke();
      context.restore();
    }
    const len = tile.part.length;
    const size = len <= 4 ? 34 : len <= 6 ? 30 : 26;
    text(tile.part, x + tile.width / 2, y + tile.height / 2 + size * 0.36, size, tile.state === 'fusing' ? '#3a2408' : PALETTE.text, 'center', true);
    text(TILE_KEYS[index], x + 12, y + 22, 14, PALETTE.muted, 'left');
    if (isSelected) text('+', x + tile.width / 2, y - 8, 26, PALETTE.tileSelected, 'center', true);
    context.restore();
  }

  function drawAnvil(state) {
    context.fillStyle = PALETTE.anvil;
    roundRect(context, 32, 108, 1216, 244, 16);
    context.fill();
    context.strokeStyle = PALETTE.anvilEdge;
    context.lineWidth = 2;
    context.stroke();
    text('THE ANVIL — pick two tiles, strike them together', 48, 100, 16, PALETTE.muted, 'left');
    for (let index = 0; index < state.tiles.length; index += 1) {
      drawTile(state.tiles[index], index, state.selected);
    }
  }

  function drawClue(state) {
    context.fillStyle = PALETTE.panel;
    roundRect(context, CLUE.x, CLUE.y, CLUE.width, CLUE.height, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.stroke();
    if (state.clue) {
      text('CLUE', CLUE.x + 16, CLUE.y + 35, 16, PALETTE.gold, 'left', true);
      text(`“${state.clue}”`, CLUE.x + 86, CLUE.y + 35, 22, PALETTE.text, 'left');
      text(`${state.hintsLeft} hints left`, CLUE.x + CLUE.width - 16, CLUE.y + 35, 16, PALETTE.muted, 'right');
    } else {
      text('Pick two tiles to forge a real compound word — or press H for a riddle clue.', CLUE.x + 16, CLUE.y + 35, 20, PALETTE.muted, 'left');
      text(`${state.hintsLeft} hints left`, CLUE.x + CLUE.width - 16, CLUE.y + 35, 16, PALETTE.muted, 'right');
    }
  }

  function drawLexicon(state) {
    context.fillStyle = PALETTE.panel;
    roundRect(context, LEXICON.x, LEXICON.y, LEXICON.width, LEXICON.height, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.stroke();
    text(`LEXICON — ${state.forgedCount} word${state.forgedCount === 1 ? '' : 's'} forged`, LEXICON.x + 16, LEXICON.y + 30, 18, PALETTE.gold, 'left', true);
    // Family progress: the first part closest to a set of three.
    let familyLine = 'Forge 3 words sharing a first part (SUN-, FIRE-, SEA- …) for a +100 Family Set.';
    let bestPart = '';
    let bestCount = 0;
    for (const [part, count] of Object.entries(state.families)) {
      if (count < 3 && count > bestCount) {
        bestCount = count;
        bestPart = part;
      }
    }
    if (bestPart !== '') familyLine = `${bestPart}- family: ${bestCount}/3 — one more ${bestPart}- word earns +100.`;
    text(familyLine, LEXICON.x + 16, LEXICON.y + 56, 16, PALETTE.muted, 'left');
    // Forged words as stamped chips, wrapped into rows.
    let cx = LEXICON.x + 16;
    let cy = LEXICON.y + 96;
    const shown = state.forged.slice(-14);
    for (const entry of shown) {
      const label = `${entry.word} +${entry.points}`;
      context.font = `700 16px ${FONT}`;
      const w = context.measureText(label).width + 20;
      if (cx + w > LEXICON.x + LEXICON.width - 16) {
        cx = LEXICON.x + 16;
        cy += 36;
        if (cy > LEXICON.y + LEXICON.height - 12) break;
      }
      context.fillStyle = '#3a2d1e';
      roundRect(context, cx, cy - 22, w, 28, 14);
      context.fill();
      context.strokeStyle = PALETTE.tileEdge;
      context.lineWidth = 1;
      context.stroke();
      text(label, cx + 10, cy, 16, PALETTE.text, 'left', true);
      cx += w + 8;
    }
    if (state.forged.length === 0) text('Nothing forged yet — the lexicon waits for its first stamp.', LEXICON.x + 16, LEXICON.y + 96, 16, PALETTE.muted, 'left');
  }

  function drawButtons(state, muted) {
    for (const button of BUTTONS) {
      context.fillStyle = '#33291c';
      roundRect(context, button.x, button.y, button.width, button.height, 10);
      context.fill();
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 1;
      context.stroke();
      let label = button.label;
      if (button.id === 'hint') label = `Hint  (H) — ${state.hintsLeft} left`;
      if (button.id === 'sound') label = muted ? 'Sound: off  (M)' : 'Sound: on  (M)';
      if (button.id === 'pause') label = state.over ? 'Pause  (P)' : 'Pause  (P)';
      text(label, button.x + button.width / 2, button.y + 30, 17, PALETTE.text, 'center', true);
    }
    text('Click two tiles, or press 1–9, 0, -, =  ·  H hint  ·  P pause  ·  M sound  ·  R restart', 1232, 712, 15, PALETTE.muted, 'right');
  }

  function drawSparks(state) {
    for (const s of state.sparks) {
      context.globalAlpha = Math.max(0, 1 - s.t / s.life);
      context.fillStyle = s.color;
      context.beginPath();
      context.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawFloats(state) {
    for (const f of state.floats) {
      context.globalAlpha = Math.max(0, 1 - f.t / 1.1);
      // A dark outline keeps the score readable wherever it floats over the anvil.
      context.font = `700 26px ${FONT}`;
      context.textAlign = 'center';
      context.textBaseline = 'alphabetic';
      context.lineWidth = 5;
      context.strokeStyle = 'rgba(12, 9, 6, 0.85)';
      context.strokeText(f.text, f.x, f.y);
      text(f.text, f.x, f.y, 26, f.color, 'center', true);
    }
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt, accent, width) {
    const panelWidth = width || 780;
    const lineHeight = 32;
    const height = 150 + lines.length * lineHeight + 66;
    const x = (FIELD.width - panelWidth) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(12, 9, 6, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, panelWidth, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 52, accent || PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 128 + index * lineHeight, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 23, PALETTE.gold, 'center', true);
  }

  const TITLE_LINES = [
    'Strike two word tiles together to forge a real compound word.',
    'SUN + FLOWER = SUNFLOWER.  FIRE + FLY = FIREFLY.  460+ words wait in the forge.',
    'Every forge heats the metal: a streak multiplies your points, up to x2.',
    'Forge 3 words sharing a first part — SUN-, FIRE-, SEA- — for a +100 Family Set.',
    'A wrong strike cools the forge and breaks your streak. Hints cost nothing but pride.',
    'Reach 1000 points before the 2-minute clock runs out to become Master Wordsmith.',
    'Click two tiles, or press 1–9, 0, -, =  ·  H hint  ·  P pause  ·  M sound  ·  R restart',
  ];

  /** Paint one frame: the forge, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackdrop();
    drawAnvil(state);
    drawClue(state);
    drawLexicon(state);
    drawHud(state, muted);
    drawButtons(state, muted);
    drawSparks(state);
    drawFloats(state);
    if (screen === SCREEN_TITLE) {
      const lines = [...TITLE_LINES];
      lines.push(best > 0 ? `Best score: ${best}` : 'Your first forging awaits.');
      drawPanel('WORDSMITH', lines, 'Press Space or click to start forging', PALETTE.text, 980);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The forge keeps its heat while you rest.', `Score ${state.score}  ·  ${state.forgedCount} words forged  ·  ${Math.ceil(state.timeLeft)}s left`], 'Press P or click to keep forging');
    } else if (screen === SCREEN_OVER) {
      const won = state.won;
      const lines = [
        won ? 'The forge sings your name. You are a Master Wordsmith!' : `The clock beat you this time — ${GAME.targetScore - state.score} points short of mastery.`,
        `Score ${state.score}  ·  ${state.forgedCount} words forged  ·  Best streak x${state.bestStreak}  ·  ${state.misses} missed strike${state.misses === 1 ? '' : 's'}`,
        state.forged.length > 0 ? `Finest word: ${[...state.forged].sort((a, b) => b.points - a.points)[0].word}` : 'No words forged — the anvil is still warm.',
        `Best score: ${best}`,
      ];
      drawPanel(won ? 'MASTER WORDSMITH!' : "Time's up", lines, 'Press Space or click to forge again', won ? PALETTE.gold : PALETTE.text);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
