// Clockwork Foundry rules: cogs, steam vents, rotating gear-gates,
// boiler pressure, fog-of-war exploration, hints, win and stall.
// The maze itself is carved in maze.js; this file owns everything
// that changes while a run is in progress.
import { FOUNDRY_LEVELS, FOUNDRY_TUNING } from './config.js';
import { buildFoundryMaze, cellKey, floorDistances } from './maze.js';
import { makeFoundryRng, shuffleFoundry } from './rng.js';

const DIRS = [
  { dx: 0, dy: -1, name: 'up' },
  { dx: 0, dy: 1, name: 'down' },
  { dx: -1, dy: 0, name: 'left' },
  { dx: 1, dy: 0, name: 'right' },
];

export function isGateOpenAt(gate, clockMs) {
  const phase = (clockMs + gate.offset) % FOUNDRY_TUNING.gearPeriodMs;
  return phase < FOUNDRY_TUNING.gearOpenMs;
}

export function isVentFiringAt(vent, clockMs) {
  const phase = (clockMs + vent.offset) % FOUNDRY_TUNING.ventPeriodMs;
  return phase < FOUNDRY_TUNING.ventBurstMs;
}

export function createFoundryWorld(levelIndex, seedOverride) {
  const level = FOUNDRY_LEVELS[levelIndex];
  const seed = seedOverride ?? level.seed;
  const rng = makeFoundryRng(seed);
  const size = level.size;
  const grid = buildFoundryMaze(size, rng);
  const start = { x: 1, y: 1 };
  const distances = floorDistances(grid, size, start);
  let exit = start;
  let best = -1;
  for (const [key, d] of distances) {
    if (d > best) {
      best = d;
      const [x, y] = key.split(',').map(Number);
      exit = { x, y };
    }
  }
  const route = findPathOnGrid(grid, size, start, exit, () => true);
  const routeSet = new Set(route.map((c) => cellKey(c.x, c.y)));

  // Cogs: spread along the far half of the maze, never on start/exit.
  const floorCells = [];
  for (let y = 1; y < size - 1; y += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      if (grid[y][x] === 1) floorCells.push({ x, y });
    }
  }
  const farCells = shuffleFoundry(rng, floorCells).filter((c) => {
    const d = distances.get(cellKey(c.x, c.y)) ?? 0;
    return d >= Math.floor(best * 0.35) && cellKey(c.x, c.y) !== cellKey(start.x, start.y)
      && cellKey(c.x, c.y) !== cellKey(exit.x, exit.y);
  });
  const cogs = farCells.slice(0, level.cogs).map((c, i) => ({
    x: c.x, y: c.y, taken: false, id: i,
  }));
  const cogSet = new Set(cogs.map((c) => cellKey(c.x, c.y)));

  // Gear-gates: sit on the main route so timing matters, spaced apart.
  const gateSpots = route.filter((c, i) => i > 2 && i < route.length - 2 && i % 4 === 2
    && !cogSet.has(cellKey(c.x, c.y)));
  const gates = shuffleFoundry(rng, gateSpots).slice(0, level.gates).map((c, i) => ({
    x: c.x, y: c.y, offset: i * 1100 + 400, id: i,
  }));
  const gateSet = new Set(gates.map((g) => cellKey(g.x, g.y)));

  // Steam vents: floor cells whose push direction stays on floor.
  const ventCandidates = shuffleFoundry(rng, floorCells).filter((c) => {
    const key = cellKey(c.x, c.y);
    return key !== cellKey(start.x, start.y) && key !== cellKey(exit.x, exit.y)
      && !cogSet.has(key) && !gateSet.has(key);
  });
  const vents = [];
  for (const c of ventCandidates) {
    if (vents.length >= level.vents) break;
    const options = shuffleFoundry(rng, DIRS).filter((d) => {
      const nx = c.x + d.dx;
      const ny = c.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < size && ny < size && grid[ny][nx] === 1
        && !gateSet.has(cellKey(nx, ny));
    });
    if (options.length === 0) continue;
    vents.push({ x: c.x, y: c.y, dx: options[0].dx, dy: options[0].dy, offset: vents.length * 700, id: vents.length });
  }

  const world = {
    levelIndex,
    level,
    seed,
    size,
    grid,
    start,
    exit,
    player: { ...start },
    prevPlayer: { ...start },
    cogs,
    gates,
    vents,
    explored: new Set(),
    moves: 0,
    clockMs: 0,
    elapsedMs: 0,
    penaltyMs: 0,
    pressure: FOUNDRY_TUNING.startPressure,
    won: false,
    stalled: false,
    started: false,
    paused: false,
    hintUntil: 0,
    hintPath: [],
    message: 'Collect every cog to power the exit door.',
    lastPush: null,
    lastBump: null,
    deadEndAt: null,
    ventWasFiring: new Map(),
    finishedAtMs: 0,
  };
  revealAround(world, world.player);
  return world;
}

export function revealAround(world, cell) {
  const r = FOUNDRY_TUNING.revealRadius;
  for (let dy = -r; dy <= r; dy += 1) {
    for (let dx = -r; dx <= r; dx += 1) {
      if (Math.abs(dx) + Math.abs(dy) > r + 1) continue;
      const nx = cell.x + dx;
      const ny = cell.y + dy;
      if (nx >= 0 && ny >= 0 && nx < world.size && ny < world.size) {
        world.explored.add(cellKey(nx, ny));
      }
    }
  }
}

export function mapPercent(world) {
  let floor = 0;
  let seen = 0;
  for (let y = 0; y < world.size; y += 1) {
    for (let x = 0; x < world.size; x += 1) {
      if (world.grid[y][x] === 1) {
        floor += 1;
        if (world.explored.has(cellKey(x, y))) seen += 1;
      }
    }
  }
  return floor === 0 ? 0 : Math.round((seen / floor) * 100);
}

export function collectedCogCount(world) {
  return world.cogs.filter((c) => c.taken).length;
}

export function exitPowered(world) {
  return collectedCogCount(world) >= world.cogs.length;
}

function gateAt(world, x, y) {
  return world.gates.find((g) => g.x === x && g.y === y) || null;
}

function ventAt(world, x, y) {
  return world.vents.find((v) => v.x === x && v.y === y) || null;
}

export function cellPassable(world, x, y, clockMs) {
  if (x < 0 || y < 0 || x >= world.size || y >= world.size) return false;
  if (world.grid[y][x] !== 1) return false;
  const gate = gateAt(world, x, y);
  if (gate && !isGateOpenAt(gate, clockMs)) return false;
  return true;
}

// BFS over the live gate state. Treats a shut gate as a wall, so the
// click-to-walk route and the hint never promise a closed corridor.
export function findFoundryPath(world, from, to, clockMs) {
  return findPathOnGrid(world.grid, world.size, from, to, (x, y) => {
    const gate = gateAt(world, x, y);
    if (gate && !isGateOpenAt(gate, clockMs)) return false;
    return true;
  });
}

function findPathOnGrid(grid, size, from, to, extraPassable) {
  if (from.x === to.x && from.y === to.y) return [];
  const prev = new Map();
  const queue = [from];
  prev.set(cellKey(from.x, from.y), null);
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      if (grid[ny][nx] !== 1 || !extraPassable(nx, ny)) continue;
      const key = cellKey(nx, ny);
      if (prev.has(key)) continue;
      prev.set(key, cur);
      if (nx === to.x && ny === to.y) {
        const path = [];
        let node = { x: nx, y: ny };
        while (node && !(node.x === from.x && node.y === from.y)) {
          path.unshift(node);
          node = prev.get(cellKey(node.x, node.y));
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return [];
}

export function isDeadEnd(world, cell) {
  let open = 0;
  for (const d of DIRS) {
    const nx = cell.x + d.dx;
    const ny = cell.y + d.dy;
    if (nx >= 0 && ny >= 0 && nx < world.size && ny < world.size && world.grid[ny][nx] === 1) open += 1;
  }
  return open === 1;
}

// Advance the clockwork: gears turn, vents fire, a standing player
// on a firing vent is pushed one tile. Returns what happened.
export function advanceFoundryClock(world, deltaMs) {
  if (world.paused || world.won || world.stalled) return { pushed: false };
  const before = world.clockMs;
  world.clockMs += deltaMs;
  if (world.started) world.elapsedMs += deltaMs;
  let pushed = false;
  const vent = ventAt(world, world.player.x, world.player.y);
  if (vent) {
    const was = world.ventWasFiring.get(vent.id) || false;
    const nowFiring = isVentFiringAt(vent, world.clockMs);
    world.ventWasFiring.set(vent.id, nowFiring);
    if (nowFiring && !was) {
      const nx = world.player.x + vent.dx;
      const ny = world.player.y + vent.dy;
      if (cellPassable(world, nx, ny, world.clockMs)) {
        world.prevPlayer = { ...world.player };
        world.player = { x: nx, y: ny };
        world.moves += 1;
        world.lastPush = { x: nx, y: ny, dx: vent.dx, dy: vent.dy, at: world.clockMs };
        world.message = 'Steam blast! The vent shoved you along.';
        revealAround(world, world.player);
        collectAt(world);
        pushed = true;
      }
    }
  }
  void before;
  return { pushed };
}

function collectAt(world) {
  for (const cog of world.cogs) {
    if (!cog.taken && cog.x === world.player.x && cog.y === world.player.y) {
      cog.taken = true;
      world.pressure = Math.min(100, world.pressure + FOUNDRY_TUNING.cogPressure);
      world.message = exitPowered(world)
        ? 'All cogs fitted! The exit door is powered — go!'
        : `Cog fitted! ${collectedCogCount(world)} of ${world.cogs.length} powering the door.`;
    }
  }
  if (world.player.x === world.exit.x && world.player.y === world.exit.y && exitPowered(world)) {
    world.won = true;
    world.finishedAtMs = world.elapsedMs + world.penaltyMs;
    world.message = 'The foundry door grinds open — you escaped!';
  }
}

// One step. Returns 'moved' | 'bump' | 'gate' | 'locked' | 'blocked'.
export function stepFoundryPlayer(world, dx, dy) {
  if (world.won || world.stalled || world.paused) return 'blocked';
  if (!world.started) world.started = true;
  const nx = world.player.x + dx;
  const ny = world.player.y + dy;
  if (nx < 0 || ny < 0 || nx >= world.size || ny >= world.size || world.grid[ny][nx] !== 1) {
    world.pressure = Math.max(0, world.pressure - FOUNDRY_TUNING.bumpCost);
    world.lastBump = { x: nx, y: ny, at: world.clockMs };
    world.message = 'Clang! Solid foundry wall. Pressure lost.';
    checkStalled(world);
    return 'bump';
  }
  const gate = gateAt(world, nx, ny);
  if (gate && !isGateOpenAt(gate, world.clockMs)) {
    world.pressure = Math.max(0, world.pressure - FOUNDRY_TUNING.gateBumpCost);
    world.lastBump = { x: nx, y: ny, at: world.clockMs };
    world.message = 'The gear-gate is shut — wait for the teeth to align.';
    checkStalled(world);
    return 'gate';
  }
  if (nx === world.exit.x && ny === world.exit.y && !exitPowered(world)) {
    world.message = `The exit door is dark — ${world.cogs.length - collectedCogCount(world)} more cog(s) to power it.`;
    return 'locked';
  }
  world.prevPlayer = { ...world.player };
  world.player = { x: nx, y: ny };
  world.moves += 1;
  revealAround(world, world.player);
  if (isDeadEnd(world, world.player) && !(world.player.x === world.exit.x && world.player.y === world.exit.y)) {
    world.deadEndAt = { ...world.player };
    world.message = 'Dead end — the corridor hisses and cools. Turn back.';
  } else {
    world.deadEndAt = null;
  }
  collectAt(world);
  // Stepping onto a firing vent shoves you on at once.
  const vent = ventAt(world, nx, ny);
  if (vent && isVentFiringAt(vent, world.clockMs) && !world.won) {
    const px = nx + vent.dx;
    const py = ny + vent.dy;
    if (cellPassable(world, px, py, world.clockMs)) {
      world.prevPlayer = { ...world.player };
      world.player = { x: px, y: py };
      world.moves += 1;
      world.lastPush = { x: px, y: py, dx: vent.dx, dy: vent.dy, at: world.clockMs };
      world.message = 'Steam blast! The vent shoved you along.';
      revealAround(world, world.player);
      collectAt(world);
    }
  }
  checkStalled(world);
  return 'moved';
}

function checkStalled(world) {
  if (world.pressure <= 0 && !world.won) {
    world.stalled = true;
    world.message = 'Boiler stalled! Pressure hit zero — restart the level.';
  }
}

export function showFoundryHint(world) {
  if (world.won || world.stalled) return;
  const target = world.cogs.find((c) => !c.taken) || world.exit;
  world.hintPath = findFoundryPath(world, world.player, target, world.clockMs);
  if (world.hintPath.length === 0 && target !== world.exit) {
    world.hintPath = findFoundryPath(world, world.player, world.exit, world.clockMs);
  }
  world.hintUntil = world.clockMs + FOUNDRY_TUNING.hintShowMs;
  world.penaltyMs += FOUNDRY_TUNING.hintPenaltySeconds * 1000;
  world.message = `Hint shown (+${FOUNDRY_TUNING.hintPenaltySeconds}s). Brass arrows mark the route.`;
}

export function foundryStars(world) {
  if (!world.won) return 0;
  const par = world.cogs.length * 6 + 14;
  const seconds = Math.ceil(world.finishedAtMs / 1000);
  if (world.moves <= par && seconds <= 75) return 3;
  if (world.moves <= par + 14 && seconds <= 150) return 2;
  return 1;
}

export function formatFoundryTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
