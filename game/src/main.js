// Boot and the one loop: fixed 1/60 s world steps, clicks routed to dialogs or interactions,
// keyboard for movement/interact/UV/pause/mute, screens owned here and events consumed from
// the world. ?seed=N reproduces a run; ?shot=play|uv|gears|escape (&seed=N) stages that scene,
// paints it twice and sets window.__shotReady for the screenshot harness.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_LOSE, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_UV, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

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
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage off (private windows): the best lasts this visit only.
  }
}

function runShot(name) {
  stageShot(name, world.state);
  let painted = 0;
  function paint() {
    // A harness may load the tab before its window has a size: wait for layout, then paint.
    if (canvas.clientWidth < 50 || canvas.clientHeight < 50) { requestAnimationFrame(paint); return; }
    renderer.resize();
    renderer.draw(world.state, world, 'play', readBest());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = 'title';
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    audio.resume();
    accumulator = 0;
    screen = 'play';
    announce('The hour begins. Pry the loose floorboard in the workshop.');
  }

  function handleActions(actions, clicks) {
    if (actions & ACTION_MUTE) announce(audio.toggleMute() ? 'Muted.' : 'Sound on.');

    // Dialogs first: while one is open, clicks belong to it and the world holds still.
    if (world.state.ui?.type === 'keypad') {
      for (const click of clicks) {
        for (const b of renderer.keypadRects()) {
          if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
            world.keypadKey(b.label === 'OK' ? 'OK' : b.label);
          }
        }
      }
      return true;
    }
    if (world.state.ui) { // the note dialog: any click closes it
      if (clicks.length > 0) world.state.ui = null;
      return true;
    }

    if (screen === 'title' || screen === 'win' || screen === 'lose') {
      if ((actions & ACTION_CONFIRM) || clicks.length > 0) startGame();
      return true;
    }
    if (actions & ACTION_PAUSE) {
      screen = 'paused';
      announce('Paused.');
      return true;
    }
    if (actions & ACTION_UV) world.toggleUv();
    if (actions & ACTION_CONFIRM) world.interact();
    // Clicking the room interacts with whatever prop is under reach (a mouse path to the same verb).
    if (clicks.length > 0 && world.interactTarget()) world.interact();
    return false;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const clicks = input.takeClicks();
    const uiHeld = handleActions(actions, clicks);

    if (screen === 'play' || screen === 'paused') {
      accumulator += dt;
      if (uiHeld) accumulator = 0;
      while (accumulator >= STEP && screen === 'play') {
        const events = world.step(STEP, uiHeld ? { x: 0, y: 0 } : input.direction());
        const sfxName = world.takeSfx();
        if (sfxName) audio.play(sfxName);
        audio.tickFootsteps(!uiHeld && Boolean(input.direction().x || input.direction().y), STEP);
        if (events & EVENT_WIN) {
          screen = 'win';
          if (world.state.clock > best) { best = world.state.clock; saveBest(best); }
          audio.play('win');
          announce(`Escaped with ${world.readClock()} of the hour to spare.`);
        } else if (events & EVENT_LOSE) {
          screen = 'lose';
          audio.play('lose');
          announce('The hour struck. The workshop keeps you.');
        }
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, world, screen, best);
  }

  // Raw keys reach the keypad dialog while it is open.
  input.listenKeystroke((e) => {
    if (world.state.ui?.type !== 'keypad') return;
    if (/^[0-9]$/.test(e.key)) world.keypadKey(e.key);
    else if (e.key === 'Enter') world.keypadKey('Enter');
    else if (e.key === 'Backspace') world.keypadKey('Backspace');
    else if (e.key === 'Escape') world.keypadKey('Escape');
  });

  // Leaving the tab pauses the hour rather than letting it drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  announce("The Clockmaker's Last Hour. Click or press Space to begin.");
  // Development console: lets a test harness drive the world directly (the game is client-side
  // anyway — this changes nothing about what a player can do that the code doesn't already allow).
  window.__clockmaker = { world, renderer, startGame };
  requestAnimationFrame(frame);
}

document.title = "The Clockmaker's Last Hour";
if (shot) runShot(shot);
else runGame();
