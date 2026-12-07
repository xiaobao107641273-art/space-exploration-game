// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over and victory,
// with the station menu and the galaxy map as overlays on play.
// Sound effects fire from the world's event flags, and the ship's thrust is drawn from
// the frame's input, so what you hear and see always matches what the rules did.
//
// ?seed=N fixes the galaxy. ?shot=title|explore|map|victory (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_ALARM, EVENT_DOCK, EVENT_FIRE, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_SCAN, EVENT_WIN } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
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
  let painted = 0;
  function paint() {
    renderer.draw(world.state, world, scene.screen, { time: 12, best: scene.best, mapOpen: scene.mapOpen, thrusting: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.screenToWorld(x, y, mapOpen));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let mapOpen = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each find.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    mapOpen = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Expedition launched. Survey every world and anomaly, then come home.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won
      ? `Expedition complete. Final score ${world.state.score}. Best ${best}.`
      : `Expedition lost. Score ${world.state.score}. Best ${best}.`);
  }

  function playSounds(events) {
    if (events & EVENT_FIRE) audio.laser();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_SCAN) audio.scan();
    if (events & EVENT_DOCK) audio.dock();
    if (events & EVENT_ALARM) audio.alarm();
    if (events & EVENT_WIN) audio.win();
  }

  function handleInput() {
    // Screen-level presses, taken every frame on every screen: the world takes its
    // own (interact, dock keys, clicks) inside stepWorld, so never take them all here.
    const confirm = input.takeConfirm();
    const pause = input.takePause();
    const map = input.takeMap();
    if (confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      audio.unlock();
      startGame();
      return;
    }
    if (screen === SCREEN_PLAY) {
      if (pause) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
        return;
      }
      if (map) {
        mapOpen = !mapOpen;
        announce(mapOpen ? 'Galaxy map open.' : 'Galaxy map closed.');
      }
    } else if (screen === SCREEN_PAUSED) {
      if (pause || confirm || input.takeEscape()) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (map) {
        mapOpen = !mapOpen;
      }
    }
  }

  function stepWorld() {
    // The title screen's backdrop drifts: the world steps with no input.
    if (screen === SCREEN_TITLE) {
      world.step(STEP, idleInput);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, input);
    playSounds(events);
    if (events & EVENT_OVER) endGame(world.state.gameOver === 'victory');
    if (events & EVENT_SCAN) {
      const lastLog = world.state.log[world.state.log.length - 1];
      if (lastLog) announce(lastLog);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    handleInput();
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      stepWorld();
      accumulator -= STEP;
      if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) break;
    }
    if (screen === SCREEN_PAUSED || screen === SCREEN_OVER || screen === SCREEN_WIN) accumulator = 0;
    renderer.draw(world.state, world, screen, {
      time: now / 1000,
      best,
      mapOpen,
      thrusting: screen === SCREEN_PLAY && input.thrust() && world.state.ship.fuel > 0,
    });
  }

  // Leaving the tab pauses a running game rather than letting pirates shoot unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starfall Expedition. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

const idleInput = {
  direction: () => 0,
  thrust: () => false,
  brake: () => false,
  fireHeld: () => false,
  takeInteract: () => false,
  takeMap: () => false,
  takePause: () => false,
  takeConfirm: () => false,
  takeEscape: () => false,
  takeDockKey: () => 0,
  takeClick: () => null,
};

if (shot) runShot(shot);
else runGame();
