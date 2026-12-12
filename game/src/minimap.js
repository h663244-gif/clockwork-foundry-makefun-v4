// Fog-of-war minimap for Clockwork Foundry.
// Only explored cells are drawn; the exit appears once glimpsed,
// and the player is a bright brass dot.
import { FOUNDRY_PALETTE } from './config.js';
import { cellKey } from './maze.js';
import { exitPowered } from './world.js';

export function renderFoundryMinimap(canvas, world) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0d0a05';
  ctx.fillRect(0, 0, w, h);
  const cell = Math.min(w / world.size, h / world.size);
  const ox = (w - cell * world.size) / 2;
  const oy = (h - cell * world.size) / 2;
  for (let y = 0; y < world.size; y += 1) {
    for (let x = 0; x < world.size; x += 1) {
      if (!world.explored.has(cellKey(x, y))) continue;
      if (world.grid[y][x] === 1) {
        ctx.fillStyle = '#6b5322';
      } else {
        ctx.fillStyle = '#2b241a';
      }
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.max(1, cell - 0.5), Math.max(1, cell - 0.5));
    }
  }
  // Cogs seen on the map stay marked until collected.
  for (const cog of world.cogs) {
    if (cog.taken || !world.explored.has(cellKey(cog.x, cog.y))) continue;
    ctx.fillStyle = FOUNDRY_PALETTE.cog;
    ctx.fillRect(ox + cog.x * cell + cell * 0.25, oy + cog.y * cell + cell * 0.25, cell * 0.5, cell * 0.5);
  }
  // The exit glows on the map once its cell has been explored.
  if (world.explored.has(cellKey(world.exit.x, world.exit.y))) {
    ctx.fillStyle = exitPowered(world) ? FOUNDRY_PALETTE.exit : FOUNDRY_PALETTE.brassBright;
    ctx.fillRect(ox + world.exit.x * cell, oy + world.exit.y * cell, cell, cell);
    ctx.fillStyle = '#0d0a05';
    ctx.font = `bold ${Math.max(7, cell * 0.7)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E', ox + world.exit.x * cell + cell / 2, oy + world.exit.y * cell + cell / 2);
  }
  // Player dot, ringed so it reads on any tile.
  ctx.beginPath();
  ctx.arc(ox + world.player.x * cell + cell / 2, oy + world.player.y * cell + cell / 2,
    Math.max(3, cell * 0.42), 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ox + world.player.x * cell + cell / 2, oy + world.player.y * cell + cell / 2,
    Math.max(2, cell * 0.26), 0, Math.PI * 2);
  ctx.fillStyle = FOUNDRY_PALETTE.brass;
  ctx.fill();
  ctx.textBaseline = 'alphabetic';
}
