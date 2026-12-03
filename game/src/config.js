// Every tuning number, colour and layout in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full game: seconds on the clock and the score that wins it. */
export const GAME = { timeSeconds: 120, targetScore: 1000, hints: 3, familySetSize: 3, familyBonus: 100 };

/** Points for a forged word: its letters times 10, times the streak multiplier. */
export const SCORING = { perLetter: 10, streakStep: 0.1, maxMultiplier: 2.0 };

/** How long the fuse and shake animations run, in seconds. */
export const ANIM = { fuse: 0.5, shake: 0.45, enter: 0.35, float: 1.1 };

/** The anvil: 12 word tiles in 6 columns and 2 rows. */
export const TILES = { count: 12, cols: 6, rows: 2, width: 184, height: 96, gapX: 16, gapY: 14, x0: 48, y0: 132 };

/** The clue bar under the anvil. */
export const CLUE = { x: 48, y: 368, width: 1184, height: 56 };

/** The lexicon strip: forged words stamped here. */
export const LEXICON = { x: 48, y: 444, width: 1184, height: 150 };

/** The buttons along the bottom. Each is { id, x, y, width, height, key }. */
export const BUTTONS = [
  { id: 'hint', label: 'Hint  (H)', x: 48, y: 652, width: 200, height: 48 },
  { id: 'pause', label: 'Pause  (P)', x: 264, y: 652, width: 200, height: 48 },
  { id: 'sound', label: 'Sound: on  (M)', x: 480, y: 652, width: 220, height: 48 },
];

export const PALETTE = {
  backdrop: '#171310',
  ember: '#241a12',
  anvil: '#2a211a',
  anvilEdge: '#4a3826',
  tile: '#3a2d1e',
  tileTop: '#4d3d27',
  tileEdge: '#6b532f',
  tileSelected: '#f2c94c',
  tileFuse: '#fff3c4',
  tileBad: '#e5534b',
  text: '#f5ead6',
  muted: '#a89880',
  gold: '#f2c94c',
  amber: '#f2a33c',
  hot: '#e86a2a',
  green: '#7dc383',
  red: '#e5534b',
  panel: '#221a13',
  panelEdge: '#55432c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'wordsmith.best';
