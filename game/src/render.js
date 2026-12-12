// Main maze canvas drawing for Clockwork Foundry.
// Brass-and-iron tiles, rotating gear-gates, steam vents with arrows,
// cog pickups, the glowing exit door and the rivet-bot player.
import { FOUNDRY_PALETTE, FOUNDRY_TUNING } from './config.js';
import { cellKey } from './maze.js';
import { collectedCogCount, exitPowered, isGateOpenAt, isVentFiringAt } from './world.js';

export function drawFoundryGear(ctx, cx, cy, radius, teeth, angle, fill, edge) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i += 1) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? radius : radius * 0.78;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.38, 0, Math.PI * 2);
  ctx.fillStyle = '#241c10';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.14, 0, Math.PI * 2);
  ctx.fillStyle = edge;
  ctx.fill();
  ctx.restore();
}

function drawVentArrow(ctx, cx, cy, size, dx, dy, colour) {
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(size * 0.55, 0);
  ctx.lineTo(-size * 0.35, -size * 0.4);
  ctx.lineTo(-size * 0.1, 0);
  ctx.lineTo(-size * 0.35, size * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderFoundryMaze(ctx, world, view, nowMs) {
  const { canvas, cell, ox, oy } = view;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = FOUNDRY_PALETTE.wall;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const gateByKey = new Map(world.gates.map((g) => [cellKey(g.x, g.y), g]));
  const ventByKey = new Map(world.vents.map((v) => [cellKey(v.x, v.y), v]));
  const cogByKey = new Map(world.cogs.map((c) => [cellKey(c.x, c.y), c]));

  for (let y = 0; y < world.size; y += 1) {
    for (let x = 0; x < world.size; x += 1) {
      const px = ox + x * cell;
      const py = oy + y * cell;
      if (world.grid[y][x] !== 1) {
        ctx.fillStyle = FOUNDRY_PALETTE.wallTop;
        ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
        ctx.fillStyle = '#0d0a05';
        ctx.fillRect(px + 3, py + 3, cell - 6, cell - 6);
        ctx.fillStyle = FOUNDRY_PALETTE.brass;
        ctx.beginPath();
        ctx.arc(px + cell / 2, py + cell / 2, Math.max(1.5, cell * 0.06), 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.fillStyle = (x + y) % 2 === 0 ? FOUNDRY_PALETTE.floor : FOUNDRY_PALETTE.floorAlt;
      ctx.fillRect(px, py, cell, cell);
      ctx.strokeStyle = FOUNDRY_PALETTE.floorEdge;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
      // Rivets in the floor plate corners.
      ctx.fillStyle = '#6b5322';
      for (const [rx, ry] of [[3, 3], [cell - 3, 3], [3, cell - 3], [cell - 3, cell - 3]]) {
        ctx.beginPath();
        ctx.arc(px + rx, py + ry, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Hint route: brass arrows on the floor.
  if (world.hintUntil > world.clockMs && world.hintPath.length > 0) {
    ctx.fillStyle = 'rgba(255, 217, 122, 0.85)';
    for (const step of world.hintPath) {
      const cx = ox + step.x * cell + cell / 2;
      const cy = oy + step.y * cell + cell / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(3, cell * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Vents: grate, direction arrow, steam when firing.
  for (const vent of world.vents) {
    const px = ox + vent.x * cell;
    const py = oy + vent.y * cell;
    const firing = isVentFiringAt(vent, world.clockMs);
    ctx.fillStyle = firing ? '#5a4630' : '#241c10';
    ctx.fillRect(px + cell * 0.16, py + cell * 0.16, cell * 0.68, cell * 0.68);
    ctx.strokeStyle = firing ? FOUNDRY_PALETTE.steam : FOUNDRY_PALETTE.brass;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + cell * 0.16, py + cell * 0.16, cell * 0.68, cell * 0.68);
    drawVentArrow(ctx, px + cell / 2, py + cell / 2, cell * 0.52, vent.dx, vent.dy,
      firing ? '#ffffff' : FOUNDRY_PALETTE.brassBright);
    ctx.fillStyle = firing ? '#fff6d8' : FOUNDRY_PALETTE.dim;
    ctx.font = `bold ${Math.max(8, cell * 0.22)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('STEAM', px + cell / 2, py + cell * 0.14);
    if (firing) {
      const puff = (world.clockMs % 500) / 500;
      ctx.fillStyle = `rgba(232, 228, 216, ${0.55 - puff * 0.4})`;
      for (let i = 0; i < 3; i += 1) {
        const t = (puff + i * 0.33) % 1;
        ctx.beginPath();
        ctx.arc(px + cell / 2 + vent.dx * cell * t * 0.8, py + cell / 2 + vent.dy * cell * t * 0.8 - t * 6,
          3 + t * cell * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Gear-gates: a big rotating gear; open gates slide pale and glow.
  for (const gate of world.gates) {
    const cx = ox + gate.x * cell + cell / 2;
    const cy = oy + gate.y * cell + cell / 2;
    const open = isGateOpenAt(gate, world.clockMs);
    const angle = ((world.clockMs + gate.offset) / FOUNDRY_TUNING.gearPeriodMs) * Math.PI * 2;
    drawFoundryGear(ctx, cx, cy, cell * 0.44, 8, angle,
      open ? '#7a6a3a' : FOUNDRY_PALETTE.copper, open ? FOUNDRY_PALETTE.gateOpen : FOUNDRY_PALETTE.gateShut);
    ctx.fillStyle = open ? FOUNDRY_PALETTE.gateOpen : FOUNDRY_PALETTE.gateShut;
    ctx.font = `bold ${Math.max(8, cell * 0.2)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(open ? 'OPEN' : 'SHUT', cx, cy - cell * 0.52);
  }

  // Cogs: small spinning gears waiting to be fitted.
  for (const cog of world.cogs) {
    if (cog.taken) continue;
    const cx = ox + cog.x * cell + cell / 2;
    const cy = oy + cog.y * cell + cell / 2;
    const angle = (world.clockMs / 900) + cog.id;
    const bob = Math.sin(world.clockMs / 300 + cog.id) * cell * 0.04;
    drawFoundryGear(ctx, cx, cy + bob, cell * 0.32, 7, angle, FOUNDRY_PALETTE.cog, '#7a5a1a');
  }

  // Exit door: brass frame, glowing when powered, always labelled.
  {
    const px = ox + world.exit.x * cell;
    const py = oy + world.exit.y * cell;
    const powered = exitPowered(world);
    const pulse = 0.6 + 0.4 * Math.sin(world.clockMs / 260);
    ctx.fillStyle = powered ? FOUNDRY_PALETTE.exitDoor : '#3a2c14';
    ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
    ctx.strokeStyle = powered ? FOUNDRY_PALETTE.exit : FOUNDRY_PALETTE.brass;
    ctx.lineWidth = powered ? 3 : 2;
    ctx.strokeRect(px + 2, py + 2, cell - 4, cell - 4);
    if (powered) {
      ctx.fillStyle = `rgba(125, 255, 176, ${0.25 * pulse})`;
      ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
    }
    drawFoundryGear(ctx, px + cell / 2, py + cell * 0.32, cell * 0.16, 6,
      world.clockMs / 700, FOUNDRY_PALETTE.brass, '#7a5a1a');
    ctx.fillStyle = powered ? '#eafff2' : FOUNDRY_PALETTE.brassBright;
    ctx.font = `bold ${Math.max(9, cell * 0.26)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', px + cell / 2, py + cell * 0.82);
    if (!powered) {
      ctx.fillStyle = FOUNDRY_PALETTE.dim;
      ctx.font = `${Math.max(8, cell * 0.18)}px sans-serif`;
      ctx.fillText(`${collectedCogCount(world)}/${world.cogs.length} COGS`, px + cell / 2, py - 3);
    }
  }

  // Player: the rivet-bot, sliding from its previous cell.
  {
    const slide = Math.min(1, (nowMs - view.animStart) / FOUNDRY_TUNING.slideMs);
    const ease = 1 - Math.pow(1 - slide, 3);
    const fx = world.prevPlayer.x + (world.player.x - world.prevPlayer.x) * ease;
    const fy = world.prevPlayer.y + (world.player.y - world.prevPlayer.y) * ease;
    const cx = ox + fx * cell + cell / 2;
    const cy = oy + fy * cell + cell / 2;
    const r = cell * 0.34;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.85, r * 0.9, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c98f2e';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a3d0e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(cx - r * 0.35, cy - r * 0.15, r * 0.22, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.35, cy - r * 0.15, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a140e';
    ctx.beginPath();
    ctx.arc(cx - r * 0.35, cy - r * 0.15, r * 0.1, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.35, cy - r * 0.15, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
    // Chimney with a wisp of steam.
    ctx.fillStyle = '#5a3d0e';
    ctx.fillRect(cx - r * 0.14, cy - r * 1.35, r * 0.28, r * 0.5);
    ctx.fillStyle = 'rgba(232, 228, 216, 0.7)';
    ctx.beginPath();
    ctx.arc(cx + Math.sin(world.clockMs / 200) * 2, cy - r * 1.5, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    if (world.lastPush && world.clockMs - world.lastPush.at < 500) {
      ctx.fillStyle = '#fff6d8';
      ctx.font = `bold ${Math.max(10, cell * 0.3)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('PUSH!', cx, cy - r * 1.7);
    }
  }

  // Dead-end marker.
  if (world.deadEndAt) {
    const cx = ox + world.deadEndAt.x * cell + cell / 2;
    const cy = oy + world.deadEndAt.y * cell + cell * 0.12;
    ctx.fillStyle = FOUNDRY_PALETTE.danger;
    ctx.font = `bold ${Math.max(8, cell * 0.2)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('DEAD END', cx, cy);
  }
}

export function computeFoundryView(canvas, world) {
  const cell = Math.floor(Math.min(canvas.width / world.size, canvas.height / world.size));
  const ox = Math.floor((canvas.width - cell * world.size) / 2);
  const oy = Math.floor((canvas.height - cell * world.size) / 2);
  return { canvas, cell, ox, oy, animStart: 0 };
}
