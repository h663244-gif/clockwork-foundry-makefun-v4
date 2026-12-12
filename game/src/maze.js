// Maze carving for Clockwork Foundry.
// Recursive backtracker on an odd grid, then a light braid so a wrong
// turn is a loop back instead of always a blind dead end.
import { shuffleFoundry } from './rng.js';

export function cellKey(x, y) {
  return `${x},${y}`;
}

export function buildFoundryMaze(size, rng) {
  const grid = [];
  for (let y = 0; y < size; y += 1) {
    grid.push(new Array(size).fill(0));
  }
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = 1;
  const dirs = [
    { dx: 0, dy: -2 },
    { dx: 0, dy: 2 },
    { dx: -2, dy: 0 },
    { dx: 2, dy: 0 },
  ];
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = shuffleFoundry(rng, dirs).filter((d) => {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      return nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && grid[ny][nx] === 0;
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[0];
    grid[cur.y + pick.dy / 2][cur.x + pick.dx / 2] = 1;
    grid[cur.y + pick.dy][cur.x + pick.dx] = 1;
    stack.push({ x: cur.x + pick.dx, y: cur.y + pick.dy });
  }
  braidFoundryMaze(grid, size, rng);
  return grid;
}

function braidFoundryMaze(grid, size, rng) {
  for (let y = 1; y < size - 1; y += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      if (grid[y][x] !== 1) continue;
      const open = [
        { dx: 0, dy: -1 },
        { dx: 0, dy: 1 },
        { dx: -1, dy: 0 },
        { dx: 1, dy: 0 },
      ].filter((d) => grid[y + d.dy][x + d.dx] === 1);
      if (open.length === 1 && rng() < 0.45) {
        const walls = [
          { dx: 0, dy: -1 },
          { dx: 0, dy: 1 },
          { dx: -1, dy: 0 },
          { dx: 1, dy: 0 },
        ].filter((d) => {
          const nx = x + d.dx;
          const ny = y + d.dy;
          return nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && grid[ny][nx] === 0;
        });
        if (walls.length > 0) {
          const wall = walls[Math.floor(rng() * walls.length)];
          grid[y + wall.dy][x + wall.dx] = 1;
        }
      }
    }
  }
}

// Breadth-first distances over open floor, treating every floor cell
// as passable. Used to pick the exit and to spread the cogs out.
export function floorDistances(grid, size, from) {
  const dist = new Map();
  const queue = [from];
  dist.set(cellKey(from.x, from.y), 0);
  while (queue.length > 0) {
    const cur = queue.shift();
    const d = dist.get(cellKey(cur.x, cur.y));
    for (const step of [
      { dx: 0, dy: -1 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 },
      { dx: 1, dy: 0 },
    ]) {
      const nx = cur.x + step.dx;
      const ny = cur.y + step.dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size || grid[ny][nx] !== 1) continue;
      const key = cellKey(nx, ny);
      if (!dist.has(key)) {
        dist.set(key, d + 1);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return dist;
}
