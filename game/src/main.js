// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens:
// title, play, paused, game over and victory.
//
// ?seed=N fixes the island. ?shot=day|night|build|win (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, DAYS_TO_WIN, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILD, EVENT_GATHER, EVENT_HIT, EVENT_NIGHT, EVENT_OVER, EVENT_SLAIN, EVENT_WIN } from './world.js';
import { ACTION_BUILD_1, ACTION_BUILD_2, ACTION_BUILD_3, ACTION_CONFIRM, ACTION_EAT, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { SOUNDS, toggleMute, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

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
  renderer.snapCamera(world.state);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toWorld(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // The title screen shows the island at midday behind its panel.
  world.state.time = 40;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. Survive ${DAYS_TO_WIN} nights.`);
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won ? `You survived! Score ${world.state.score}.` : `Game over. Score ${world.state.score}.`);
  }

  function selectBuild(kind) {
    world.state.selected = world.state.selected === kind ? null : kind;
    announce(world.state.selected ? `${kind} selected: click the ground to build it.` : 'Build cancelled.');
  }

  function handleActions() {
    const actions = input.takeActions();
    // A click starts the game from the title, game-over and victory screens.
    const click = screen === SCREEN_PLAY ? null : input.takeClick();
    if (click && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      unlockAudio();
      startGame();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      unlockAudio();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_EAT) {
        if (world.eatBerry()) SOUNDS.eat();
      }
      if (actions & ACTION_BUILD_1) selectBuild('campfire');
      if (actions & ACTION_BUILD_2) selectBuild('shelter');
      if (actions & ACTION_BUILD_3) selectBuild('spikes');
    }
  }

  function handleEvents(events) {
    if (events & EVENT_GATHER) SOUNDS.gather();
    if (events & EVENT_BUILD) SOUNDS.build();
    if (events & EVENT_HIT) SOUNDS.hurt();
    if (events & EVENT_SLAIN) SOUNDS.slain();
    if (events & EVENT_NIGHT) SOUNDS.wolf();
    if (events & EVENT_WIN) {
      SOUNDS.win();
      endGame(true);
    } else if (events & EVENT_OVER) {
      SOUNDS.hurt();
      endGame(false);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const click = input.takeClick();
    const placeAt = click && world.state.selected ? click : null;
    const swing = click && !world.state.selected;
    const aim = input.aim();
    const events = world.step(STEP, input.direction(), aim, swing, placeAt);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const aimWorld = screen === SCREEN_PLAY ? input.aim() : null;
    renderer.draw(world.state, screen, best, aimWorld);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'm' || event.key === 'M') toggleMute();
    if (event.key !== ' ' && event.key !== 'Enter') unlockAudio();
  });
  canvas.addEventListener('mousedown', unlockAudio);

  announce('Emberfall Isle. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
