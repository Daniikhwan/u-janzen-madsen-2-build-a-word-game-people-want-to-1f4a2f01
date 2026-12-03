// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world: the start scene shows the title over a fresh anvil, the
// play scene forges real words until the score, streak and heat read like mid-game, and
// the end scene forges past the target and lets the clock run out, so the frame is what
// a short game really looks like and the same seed always gives the same frame.
import { GAME, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Advance the world in fixed steps for `seconds` of game time. */
function advance(world, seconds) {
  for (let t = 0; t < seconds; t += STEP) world.step(STEP);
}

/** Forge one real pair from the anvil, then let the fuse, the sparks and the floating
 * score finish (1.25 s), so the staged frame holds no half-faded feedback. */
function forgeOne(world) {
  const pairs = world.forgeablePairs();
  if (pairs.length === 0) return false;
  const [i, j] = pairs[0];
  world.selectTile(i);
  world.selectTile(j);
  advance(world, 1.25);
  return true;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    advance(world, 2);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  world.state.playing = true;
  if (name === 'play') {
    let forged = 0;
    while (forged < 5 && forgeOne(world)) forged += 1;
    world.state.timeLeft = 47;
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // End: forge past the target, then let the clock run out for the win screen.
  let guard = 0;
  while (world.state.score < GAME.targetScore && guard < 40 && forgeOne(world)) guard += 1;
  world.state.timeLeft = 0.01;
  advance(world, 0.1);
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
