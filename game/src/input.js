// Keyboard, mouse and button input for Clockwork Foundry.
// Click-to-walk plans a route with the live gate state and walks it
// one cell at a time; a new click or keypress replaces the route.
import { FOUNDRY_TUNING } from './config.js';
import { findFoundryPath } from './world.js';

export function createFoundryInput(state) {
  const input = {
    queue: [],
    walkTimer: 0,
    setQueue(path) {
      input.queue = path.slice();
      input.walkTimer = 0;
    },
    clearQueue() {
      input.queue = [];
    },
  };

  function stepDirection(dx, dy) {
    input.clearQueue();
    state.onStep(dx, dy);
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'arrowup' || key === 'w') { event.preventDefault(); stepDirection(0, -1); }
    else if (key === 'arrowdown' || key === 's') { event.preventDefault(); stepDirection(0, 1); }
    else if (key === 'arrowleft' || key === 'a') { event.preventDefault(); stepDirection(-1, 0); }
    else if (key === 'arrowright' || key === 'd') { event.preventDefault(); stepDirection(1, 0); }
    else if (key === 'r') state.onRestart();
    else if (key === 'n') state.onNewSeed();
    else if (key === 'h') state.onHint();
    else if (key === 'p') state.onPause();
  });

  state.canvas.addEventListener('click', (event) => {
    const rect = state.canvas.getBoundingClientRect();
    const scaleX = state.canvas.width / rect.width;
    const scaleY = state.canvas.height / rect.height;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    const cell = state.view.cell;
    const gx = Math.floor((px - state.view.ox) / cell);
    const gy = Math.floor((py - state.view.oy) / cell);
    const world = state.getWorld();
    if (gx < 0 || gy < 0 || gx >= world.size || gy >= world.size) return;
    if (world.grid[gy][gx] !== 1) return;
    const path = findFoundryPath(world, world.player, { x: gx, y: gy }, world.clockMs);
    if (path.length > 0) input.setQueue(path);
  });

  return input;
}

export function updateFoundryWalk(input, state, deltaMs) {
  if (input.queue.length === 0) return;
  input.walkTimer += deltaMs;
  if (input.walkTimer < FOUNDRY_TUNING.walkMsPerCell) return;
  input.walkTimer = 0;
  const world = state.getWorld();
  const next = input.queue[0];
  const dx = Math.sign(next.x - world.player.x);
  const dy = Math.sign(next.y - world.player.y);
  const before = `${world.player.x},${world.player.y}`;
  state.onStep(dx, dy);
  input.queue.shift();
  const after = `${world.player.x},${world.player.y}`;
  if (before === after && !world.won) {
    // A gear-gate shut mid-route: wait for it instead of giving up.
    const gateShut = world.gates.some((g) => g.x === next.x && g.y === next.y);
    if (!gateShut) input.clearQueue();
    else input.queue.unshift(next);
  }
}
