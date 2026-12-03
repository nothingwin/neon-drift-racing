// NEON DRIFT RACING — main.js
// Bootstrap and the screen state machine: title → countdown → racing →
// pause → results. Owns the animation loop, wires input/audio/storage to the
// race engine, and renders the staged screenshot scenes (?shot=1..4) when
// asked. The game runs entirely offline from these static files.

import { VIEW_W, VIEW_H, TRACKS, DRIVERS } from './config.js';
import { createInput } from './input.js';
import { createRace } from './engine.js';
import { createAiController } from './ai.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { createUi } from './ui.js';
import { buildShotScene } from './scenes.js';
import { loadBest, saveResult } from './storage.js';
import { mulberry32 } from './track.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const shotParam = Number(params.get('shot') || 0);
const seedParam = Number(params.get('seed') || 7);

const input = createInput(canvas);
const renderer = createRenderer(canvas);
const audio = createAudio();
const ui = createUi(input);

const game = {
  screen: 'title', // title | race | pause | results
  race: null,
  controllers: [],
  trackIndex: 0,
  best: null,
  saved: null,
  staged: null,
  muted: false,
  lastTime: 0,
  announceTimer: 0,
};

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function startRace(trackIndex) {
  const trackDef = TRACKS[trackIndex];
  game.trackIndex = trackIndex;
  game.race = createRace(trackDef, DRIVERS, (seedParam * 31 + trackIndex * 7) % 100000);
  const random = mulberry32(seedParam + trackIndex);
  game.controllers = game.race.cars.map((car) =>
    car.driver.ai ? createAiController(car, game.race, random) : null,
  );
  game.best = loadBest(trackDef.id);
  game.saved = null;
  game.race.startCountdown();
  game.screen = 'race';
  audio.ensure();
  setStatus(`Race started on ${trackDef.name}. Lap 1 of 3, position 6 of 6.`);
}

function finishRace() {
  const race = game.race;
  const player = race.playerCar();
  const playerResult = race.results.find((r) => !r.driver.ai);
  const bestLapMs = playerResult.bestLapMs;
  const totalMs = playerResult.totalMs;
  game.saved = saveResult(race.trackDef.id, bestLapMs, totalMs, playerResult.position);
  game.best = loadBest(race.trackDef.id);
  game.screen = 'results';
  audio.finishFanfare();
  setStatus(
    `Race complete. You finished position ${playerResult.position} of ${race.cars.length}.`,
  );
  void player;
}

function updateRace(dt) {
  const race = game.race;
  if (!race) return;
  const player = race.playerCar();
  const prevStep = race.countdownStep;
  const ctrls = race.cars.map((car, i) => {
    if (!car.driver.ai) return input;
    const c = game.controllers[i];
    c.update(dt);
    return c.ctrl;
  });
  race.update(dt, input, ctrls);
  if (race.countdownStep !== prevStep && race.state === 'countdown') {
    audio.countdownBeep(false);
  }
  if (race.state === 'racing' && prevStep !== race.countdownStep) {
    audio.countdownBeep(true);
  }
  audio.updateEngine(
    Math.min(1, Math.abs(player.speed) / player.driver.topSpeed),
    player.drift,
    player.boosting,
    race.state === 'racing',
  );
  audio.updateMusic(dt, race.state === 'racing');
  if (race.state === 'finished' && game.screen === 'race') finishRace();
}

function frame(now) {
  const dt = Math.min(0.05, (now - game.lastTime) / 1000 || 0.016);
  game.lastTime = now;
  const t = now / 1000;
  input.poll();

  if (input.mute) {
    game.muted = !game.muted;
    audio.setMuted(game.muted);
  }

  if (game.staged) {
    // Frozen staged scene: render only, no simulation, so the screenshot is
    // identical every time it is taken.
    const { race, mode, saved } = game.staged;
    renderer.drawRace(race, loadBest(race.trackDef.id), t);
    if (mode === 'results') {
      ui.drawResults(renderer.ctx, race, saved, () => {}, () => {});
    }
    requestAnimationFrame(frame);
    return;
  }

  if (game.screen === 'title') {
    ui.drawTitle(renderer.ctx, t, (trackIndex) => {
      audio.ensure();
      startRace(trackIndex);
    });
    if (input.confirm && input.anyKey) {
      // Enter also starts the race from the title.
    }
  } else if (game.screen === 'race') {
    if (input.pause) {
      game.screen = 'pause';
      audio.updateEngine(0, false, false, false);
    } else {
      updateRace(dt);
      renderer.drawRace(game.race, game.best, t);
    }
  } else if (game.screen === 'pause') {
    renderer.drawRace(game.race, game.best, t);
    ui.drawPause(
      renderer.ctx,
      () => {
        game.screen = 'race';
      },
      () => startRace(game.trackIndex),
      () => {
        game.race = null;
        game.screen = 'title';
      },
    );
    if (input.pause) game.screen = 'race';
  } else if (game.screen === 'results') {
    renderer.drawRace(game.race, game.best, t);
    ui.drawResults(
      renderer.ctx,
      game.race,
      game.saved,
      () => startRace(game.trackIndex),
      () => {
        game.race = null;
        game.screen = 'title';
      },
    );
  }

  requestAnimationFrame(frame);
}

// Staged screenshot mode: build the scene once, then render it frozen.
if (shotParam >= 1 && shotParam <= 4) {
  game.staged = buildShotScene(shotParam, seedParam);
  document.title = `Neon Drift Racing — shot ${shotParam}`;
  setStatus(`Screenshot scene ${shotParam}: ${game.staged.note}.`);
} else {
  setStatus('Neon Drift Racing. Choose a circuit and press Start Race.');
}

requestAnimationFrame(frame);
