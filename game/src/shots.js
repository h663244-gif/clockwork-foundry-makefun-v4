// Deterministic screenshot scenes for Clockwork Foundry.
// Each scene stages a fresh seeded world through the real step
// function, so every shot is a frame real play can reach. The clock
// and the slide animation are reset after staging, as in v1's fix.
import { FOUNDRY_TUNING } from './config.js';
import {
  advanceFoundryClock,
  collectedCogCount,
  createFoundryWorld,
  findFoundryPath,
  isGateOpenAt,
  stepFoundryPlayer,
} from './world.js';

function waitForGate(world, cell) {
  let guard = 0;
  while (guard < 30) {
    const gate = world.gates.find((g) => g.x === cell.x && g.y === cell.y);
    if (!gate || isGateOpenAt(gate, world.clockMs)) return;
    advanceFoundryClock(world, 400);
    guard += 1;
  }
}

export function walkFoundryRoute(world, destination, maxSteps) {
  // Re-plan after every step: a steam push moves the player off any
  // precomputed route, and a shut gate needs a wait, not a bump.
  let guard = 0;
  const limit = maxSteps ?? 200;
  while (guard < limit) {
    if (world.won || world.stalled) break;
    if (world.player.x === destination.x && world.player.y === destination.y) break;
    const path = findFoundryPath(world, world.player, destination, world.clockMs);
    if (path.length === 0) {
      advanceFoundryClock(world, 600);
      guard += 1;
      continue;
    }
    const cell = path[0];
    const before = `${world.player.x},${world.player.y}`;
    const result = stepFoundryPlayer(world,
      Math.sign(cell.x - world.player.x), Math.sign(cell.y - world.player.y));
    guard += 1;
    if (world.player.x + ',' + world.player.y === before && !world.won) {
      if (result === 'gate' || result === 'locked') advanceFoundryClock(world, 600);
      else break;
    }
  }
}

function walkFoundryPath(world, path) {
  // Walk a fixed list of cells, re-planning to each in turn.
  for (const cell of path) {
    walkFoundryRoute(world, cell, 40);
    if (world.won || world.stalled) break;
  }
}

function collectNearestCog(world) {
  let guard = 0;
  while (collectedCogCount(world) < world.cogs.length && guard < 8) {
    const target = world.cogs.find((c) => !c.taken);
    if (!target) break;
    const before = collectedCogCount(world);
    walkFoundryRoute(world, target);
    if (collectedCogCount(world) === before && !world.won) {
      advanceFoundryClock(world, 600);
    }
    guard += 1;
  }
}

export function stageFoundryShot(name) {
  if (name === 'start') {
    const world = createFoundryWorld(0);
    world.message = 'Welcome to the Clockwork Foundry — collect the cogs!';
    return world;
  }
  if (name === 'steam') {
    const world = createFoundryWorld(0);
    // Walk toward the first vent, then step onto it while it fires.
    const vent = world.vents[0];
    const path = findFoundryPath(world, world.player, vent, world.clockMs);
    if (path.length > 1) walkFoundryRoute(world, path[path.length - 2], 60);
    // Force the vent's burst window, then step onto it.
    world.clockMs = FOUNDRY_TUNING.ventPeriodMs - vent.offset + 100;
    const dx = Math.sign(vent.x - world.player.x);
    const dy = Math.sign(vent.y - world.player.y);
    stepFoundryPlayer(world, dx, dy);
    world.elapsedMs = 83000;
    world.penaltyMs = 0;
    world.message = 'Steam blast! The vent shoved you along.';
    return world;
  }
  if (name === 'map') {
    const world = createFoundryWorld(2);
    // A short partial walk toward the first cog: mid-run, the map
    // partly filled, the exit still locked, no win overlay.
    walkFoundryRoute(world, world.cogs[0], 10);
    world.elapsedMs = 187000;
    world.penaltyMs = 5000;
    world.message = 'The live map fills in only where the rivet-bot has walked.';
    return world;
  }
  if (name === 'win') {
    const world = createFoundryWorld(0);
    collectNearestCog(world);
    walkFoundryRoute(world, world.exit, 200);
    world.elapsedMs = 101000;
    world.penaltyMs = 0;
    if (world.won) world.finishedAtMs = world.elapsedMs + world.penaltyMs;
    return world;
  }
  return createFoundryWorld(0);
}

export function resetFoundryShotClock(world, view) {
  // Keep the staged clock for gears/vents, but restart the slide so
  // the player renders on its staged cell, not mid-slide off-screen.
  world.prevPlayer = { ...world.player };
  if (view) view.animStart = performance.now() - FOUNDRY_TUNING.slideMs;
}
