// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title (with a live autopilot demo behind it), play, paused and
// game over. World events become sounds here, so the simulation stays silent and testable.
//
// ?seed=N fixes the run. ?shot=title|play|boss|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BIG_KILL, EVENT_BOMB, EVENT_BOSS, EVENT_DASH, EVENT_GRAZE, EVENT_HIT_ENEMY,
  EVENT_HURT, EVENT_KILL, EVENT_MILESTONE, EVENT_ORB, EVENT_OVER, EVENT_POWERUP, EVENT_SEED, EVENT_SHOOT, EVENT_WAVE,
} from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio, SOUND } from './audio.js';
import { autopilot, stageShot } from './shots.js';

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

function playEvents(events) {
  if (events & EVENT_SHOOT) audio.play(SOUND.SHOOT);
  if (events & EVENT_HIT_ENEMY) audio.play(SOUND.HIT);
  if (events & EVENT_KILL) audio.play(SOUND.EXPLODE);
  if (events & (EVENT_BIG_KILL | EVENT_BOMB)) audio.play(SOUND.BIG_EXPLODE);
  if (events & EVENT_SEED) audio.play(SOUND.SEED);
  if (events & EVENT_POWERUP) audio.play(SOUND.POWERUP);
  if (events & EVENT_DASH) audio.play(SOUND.DASH);
  if (events & EVENT_HURT) audio.play(SOUND.HURT);
  if (events & EVENT_GRAZE) audio.play(SOUND.GRAZE);
  if (events & EVENT_ORB) audio.play(SOUND.ORB);
  if (events & EVENT_WAVE) audio.play(SOUND.WAVE);
  if (events & EVENT_BOSS) audio.play(SOUND.BOSS);
  if (events & EVENT_OVER) audio.play(SOUND.OVER);
  if (events & EVENT_MILESTONE) audio.play(SOUND.MILESTONE);
}

function runShot(name) {
  const scene = stageShot(name, world);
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
  const input = createInput(canvas, renderer.toArena);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.ensure();
    audio.play(SOUND.START);
    audio.setMusic(true);
    announce('Playing. Wave 1. Three lives.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.setMusic(false);
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setMusic(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      audio.setMusic(true);
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // Attract mode: the autopilot flies a ghost run behind the title.
      world.step(STEP, autopilot(world.state, 1), true);
      return;
    }
    const move = input.moveVector();
    const events = world.step(STEP, {
      moveX: move.x,
      moveY: move.y,
      aimX: input.mouse.x,
      aimY: input.mouse.y,
      firing: input.firing(),
      dash: input.takeDash(),
    }, false);
    playEvents(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HURT) {
      const lives = world.state.player.lives;
      announce(lives === 1 ? 'Hit. One life left.' : `Hit. ${lives} lives left.`);
    } else if (events & EVENT_BOSS) announce(`Wave ${world.state.wave}. The Thornmother has come.`);
    else if (events & EVENT_MILESTONE) announce(`Combo times ${world.state.multiplier}.`);
    else if (events & EVENT_WAVE) announce(`Wave ${world.state.wave}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
      audio.stepMusic(dt);
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, audio.isMuted());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setMusic(false);
      announce('Paused.');
    }
  });

  announce('Void Bloom. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
