// Clockwork Foundry boot, game loop and screen wiring.
// Owns the current world, the HUD, the overlays and the page API
// the capture script and play-test use (window.CLOCKWORK_FOUNDRY).
import { FOUNDRY_LEVELS, FOUNDRY_TUNING } from './config.js';
import {
  advanceFoundryClock,
  collectedCogCount,
  createFoundryWorld,
  findFoundryPath,
  formatFoundryTime,
  foundryStars,
  mapPercent,
  showFoundryHint,
  stepFoundryPlayer,
} from './world.js';
import { computeFoundryView, renderFoundryMaze } from './render.js';
import { renderFoundryMinimap } from './minimap.js';
import { createFoundryInput, updateFoundryWalk } from './input.js';
import {
  isFoundryMuted,
  playFoundryBump,
  playFoundryCog,
  playFoundryGate,
  playFoundrySteam,
  playFoundryStep,
  playFoundryStall,
  playFoundryWin,
  setFoundryMuted,
} from './audio.js';
import { resetFoundryShotClock, stageFoundryShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

let world = null;
let levelIndex = 0;
let seedBase = 0;
let view = null;
let lastFrame = performance.now();
let lastPushAt = 0;
let lastCogCount = 0;
let winSoundPlayed = false;
let stallSoundPlayed = false;

const canvas = document.getElementById('maze-canvas');
const ctx = canvas.getContext('2d');
const minimapCanvas = document.getElementById('minimap-canvas');
const hudTime = document.getElementById('hud-time');
const hudMoves = document.getElementById('hud-moves');
const hudCogs = document.getElementById('hud-cogs');
const hudMap = document.getElementById('hud-map');
const hudLevel = document.getElementById('hud-level');
const hudPressure = document.getElementById('hud-pressure');
const pressureFill = document.getElementById('pressure-fill');
const messageEl = document.getElementById('message');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayText = document.getElementById('overlay-text');
const overlayBtn = document.getElementById('overlay-btn');
const soundBtn = document.getElementById('btn-sound');

function loadWorld(nextWorld) {
  world = nextWorld;
  levelIndex = world.levelIndex;
  view = computeFoundryView(canvas, world);
  view.animStart = performance.now() - FOUNDRY_TUNING.slideMs;
  lastPushAt = 0;
  lastCogCount = collectedCogCount(world);
  winSoundPlayed = false;
  stallSoundPlayed = false;
  hideOverlay();
  updateHud();
}

function newWorldFor(level, seed) {
  return createFoundryWorld(level, seed);
}

function doStep(dx, dy) {
  if (!world || world.paused) return;
  const beforeCogs = collectedCogCount(world);
  const beforePush = world.lastPush;
  const result = stepFoundryPlayer(world, dx, dy);
  view.animStart = performance.now();
  if (result === 'moved') {
    if (world.lastPush !== beforePush && world.lastPush) playFoundrySteam();
    else if (collectedCogCount(world) > beforeCogs) playFoundryCog();
    else playFoundryStep();
  } else if (result === 'bump' || result === 'gate') {
    playFoundryBump();
    if (result === 'gate') playFoundryGate();
  }
  if (world.won && !winSoundPlayed) {
    winSoundPlayed = true;
    playFoundryWin();
  }
  if (world.stalled && !stallSoundPlayed) {
    stallSoundPlayed = true;
    playFoundryStall();
  }
  updateHud();
}

const state = {
  canvas,
  view: null,
  getWorld: () => world,
  onStep: doStep,
  onRestart: () => {
    loadWorld(newWorldFor(levelIndex, seedBase + levelIndex * 7));
    world.message = 'Level restarted — the gears reset.';
    updateHud();
  },
  onNewSeed: () => {
    seedBase += 1000;
    loadWorld(newWorldFor(levelIndex, seedBase + levelIndex * 7));
    world.message = 'A fresh foundry floor, newly cast.';
    updateHud();
  },
  onHint: () => {
    if (!world) return;
    showFoundryHint(world);
    updateHud();
  },
  onPause: () => {
    if (!world || world.won || world.stalled) return;
    world.paused = !world.paused;
    world.message = world.paused ? 'Paused — the foundry holds its breath.' : 'Back to work, stoker.';
    updateHud();
  },
};
const input = createFoundryInput(state);

function updateHud() {
  if (!world) return;
  hudTime.textContent = formatFoundryTime(world.elapsedMs + world.penaltyMs);
  hudMoves.textContent = String(world.moves);
  hudCogs.textContent = `${collectedCogCount(world)}/${world.cogs.length}`;
  hudMap.textContent = `${mapPercent(world)}%`;
  hudLevel.textContent = `Level ${world.levelIndex + 1}/6 · ${world.level.name}`;
  hudPressure.textContent = `${Math.round(world.pressure)}%`;
  pressureFill.style.width = `${world.pressure}%`;
  pressureFill.style.background = world.pressure > 40 ? '#d9a441' : '#ff6a4d';
  messageEl.textContent = world.message;
  state.view = view;
  document.getElementById('btn-pause').textContent = world.paused ? 'Resume' : 'Pause';
  soundBtn.textContent = isFoundryMuted() ? 'Sound: off' : 'Sound: on';
  if (world.won) {
    showOverlay('FOUNDRY ESCAPED!',
      `Level ${world.levelIndex + 1} cleared in ${formatFoundryTime(world.finishedAtMs)} · ${world.moves} moves · ${foundryStars(world)} of 3 gears earned.`,
      world.levelIndex < 5 ? 'Next level' : 'Play again');
  } else if (world.stalled) {
    showOverlay('BOILER STALLED',
      'Pressure hit zero. Restart the level and mind the walls and shut gates.',
      'Restart level');
  } else if (world.paused) {
    showOverlay('PAUSED', 'The gears wait. Resume when ready.', 'Resume');
  }
}

function showOverlay(title, text, btnLabel) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  overlayBtn.textContent = btnLabel;
  overlay.style.display = 'flex';
}

function hideOverlay() {
  overlay.style.display = 'none';
}

overlayBtn.addEventListener('click', () => {
  if (!world) return;
  if (world.won && world.levelIndex < 5) {
    loadWorld(newWorldFor(world.levelIndex + 1, seedBase + (world.levelIndex + 1) * 7));
  } else if (world.won) {
    loadWorld(newWorldFor(0, seedBase));
  } else if (world.stalled) {
    state.onRestart();
  } else if (world.paused) {
    state.onPause();
  }
  hideOverlay();
  updateHud();
});

document.getElementById('btn-new').addEventListener('click', state.onNewSeed);
document.getElementById('btn-hint').addEventListener('click', state.onHint);
document.getElementById('btn-restart').addEventListener('click', state.onRestart);
document.getElementById('btn-pause').addEventListener('click', state.onPause);
soundBtn.addEventListener('click', () => {
  setFoundryMuted(!isFoundryMuted());
  updateHud();
});
document.getElementById('btn-next-level').addEventListener('click', () => {
  if (world.levelIndex < 5) loadWorld(newWorldFor(world.levelIndex + 1, seedBase + (world.levelIndex + 1) * 7));
  updateHud();
});
document.getElementById('btn-prev-level').addEventListener('click', () => {
  if (world.levelIndex > 0) loadWorld(newWorldFor(world.levelIndex - 1, seedBase + (world.levelIndex - 1) * 7));
  updateHud();
});

function frame(nowMs) {
  const delta = Math.min(100, nowMs - lastFrame);
  lastFrame = nowMs;
  if (world) {
    const pushed = advanceFoundryClock(world, delta);
    if (pushed.pushed) {
      view.animStart = nowMs;
      playFoundrySteam();
      if (world.won && !winSoundPlayed) {
        winSoundPlayed = true;
        playFoundryWin();
      }
    }
    if (world.lastPush && world.lastPush.at !== lastPushAt) {
      lastPushAt = world.lastPush.at;
    }
    updateFoundryWalk(input, state, delta);
    renderFoundryMaze(ctx, world, view, nowMs);
    renderFoundryMinimap(minimapCanvas, world);
    // HUD time ticks even without a step.
    hudTime.textContent = formatFoundryTime(world.elapsedMs + world.penaltyMs);
    if (world.won || world.stalled || world.paused) updateHudThrottled();
  }
  requestAnimationFrame(frame);
}

let hudThrottle = 0;
function updateHudThrottled() {
  const now = performance.now();
  if (now - hudThrottle > 400) {
    hudThrottle = now;
    updateHud();
  }
}

// Boot: a ?shot= scene stages through the real rules; plain loads
// start level 1 fresh.
if (shotName) {
  const staged = stageFoundryShot(shotName);
  loadWorld(staged);
  resetFoundryShotClock(world, view);
  if (world.won) {
    winSoundPlayed = true;
    updateHud();
  }
} else {
  loadWorld(newWorldFor(0, FOUNDRY_LEVELS[0].seed));
}
state.view = view;
requestAnimationFrame(frame);

window.CLOCKWORK_FOUNDRY = {
  getWorld: () => world,
  stepPlayer: (w, dx, dy) => {
    const result = stepFoundryPlayer(w, dx, dy);
    view.animStart = performance.now();
    return result;
  },
  findPath: (from, to) => findFoundryPath(world, from, to, world.clockMs),
  advanceClock: (ms) => advanceFoundryClock(world, ms),
  newWorld: (level, seed) => {
    loadWorld(newWorldFor(level, seed));
    return world;
  },
  stars: () => foundryStars(world),
  mapPercent: () => mapPercent(world),
};
