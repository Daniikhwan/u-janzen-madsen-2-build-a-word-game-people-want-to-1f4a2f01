// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the tile deal. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, BUTTONS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_FAMILY, EVENT_FORGE, EVENT_HINT, EVENT_MISS, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_HINT, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__wordsmith = { world, screen: () => scene.screen };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastWholeSecond = -1;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each forge.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    world.state.playing = true;
    accumulator = 0;
    lastWholeSecond = -1;
    screen = SCREEN_PLAY;
    announce('Playing. Forge compound words. Reach 1000 points in 2 minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (world.state.won) {
      audio.win();
      announce(`Master Wordsmith! Score ${world.state.score}. Best ${best}.`);
    } else {
      announce(`Time's up. Score ${world.state.score}. Best ${best}.`);
    }
  }

  function react(events) {
    if (events & EVENT_FORGE) {
      audio.forge();
      const lastWord = world.state.forged[world.state.forged.length - 1];
      if (lastWord) announce(`Forged ${lastWord.word} for ${lastWord.points} points. Score ${world.state.score}.`);
    }
    if (events & EVENT_MISS) {
      audio.miss();
      announce('Not a word. The forge cools and your streak breaks.');
    }
    if (events & EVENT_FAMILY) audio.family();
    if (events & EVENT_HINT) {
      audio.hint();
      announce(`Clue: ${world.state.clue}`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    const picks = input.takePicks();
    const clicks = input.takeClicks();
    audio.unlock();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      // A click or Space/Enter here starts the game; the click itself selects nothing.
      if ((actions & ACTION_CONFIRM) || clicks.length > 0) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if ((actions & ACTION_CONFIRM) || (actions & ACTION_PAUSE) || clicks.length > 0) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_RESTART) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACTION_HINT) react(world.useHint());
    for (const pick of picks) react(world.selectTile(pick));
    for (const click of clicks) {
      const tile = world.tileAt(click.x, click.y);
      if (tile >= 0) {
        react(world.selectTile(tile));
        continue;
      }
      for (const button of BUTTONS) {
        if (click.x >= button.x && click.x <= button.x + button.width && click.y >= button.y && click.y <= button.y + button.height) {
          if (button.id === 'hint') react(world.useHint());
          else if (button.id === 'pause') {
            screen = SCREEN_PAUSED;
            announce('Paused.');
          } else if (button.id === 'sound') audio.toggleMute();
        }
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP);
    const whole = Math.ceil(world.state.timeLeft);
    if (whole !== lastWholeSecond) {
      lastWholeSecond = whole;
      if (whole <= 10 && whole > 0) audio.tick();
    }
    react(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, audio.muted);
  }

  // A pointer press unlocks audio (browsers need a gesture); the queued click itself
  // is read by handleActions, which decides what it means on each screen.
  canvas.addEventListener('pointerdown', () => {
    audio.unlock();
  });

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // Debug handle for automated playtests (read-only state, no cheats beyond the game
  // itself): window.__wordsmith.world.state and .screen().
  window.__wordsmith = { world, screen: () => screen };

  announce('Wordsmith. Press Space or click to start forging.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
