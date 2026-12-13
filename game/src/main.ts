/**
 * Starter scene: proves the foundation works (fixed-step loop, input, camera,
 * rendering). Not gameplay — the real systems get designed first, then built here.
 */
import { startLoop } from "./core/loop";
import { Input } from "./core/input";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const input = new Input();

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

// Units are world pixels and seconds (not frames).
const player = { x: 0, y: 0, vx: 0, vy: 0, prevX: 0, prevY: 0 };
const ACCEL = 1400; // px/s²
const MAX_SPEED = 260; // px/s
const DAMPING = 8; // 1/s — higher = stops faster
const GRID = 60;

startLoop({
  update(dt) {
    player.prevX = player.x;
    player.prevY = player.y;
    const move = input.moveVector();
    player.vx += move.x * ACCEL * dt;
    player.vy += move.y * ACCEL * dt;
    const damp = Math.exp(-DAMPING * dt);
    player.vx *= damp;
    player.vy *= damp;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > MAX_SPEED) {
      player.vx = (player.vx / speed) * MAX_SPEED;
      player.vy = (player.vy / speed) * MAX_SPEED;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
  },
  render(alpha) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const px = player.prevX + (player.x - player.prevX) * alpha;
    const py = player.prevY + (player.y - player.prevY) * alpha;

    ctx.fillStyle = "#050505";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(Math.round(w / 2 - px), Math.round(h / 2 - py));

    ctx.strokeStyle = "#222";
    ctx.lineWidth = 1;
    ctx.beginPath();
    const x0 = Math.floor((px - w / 2) / GRID) * GRID;
    const y0 = Math.floor((py - h / 2) / GRID) * GRID;
    for (let x = x0; x <= px + w / 2; x += GRID) {
      ctx.moveTo(x + 0.5, py - h / 2);
      ctx.lineTo(x + 0.5, py + h / 2);
    }
    for (let y = y0; y <= py + h / 2; y += GRID) {
      ctx.moveTo(px - w / 2, y + 0.5);
      ctx.lineTo(px + w / 2, y + 0.5);
    }
    ctx.stroke();

    ctx.fillStyle = "#fff";
    ctx.shadowBlur = 12;
    ctx.shadowColor = "#00f3ff";
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#666";
    ctx.font = "12px monospace";
    ctx.fillText(`0110 · new build · WASD to move · [${Math.round(px)}, ${Math.round(py)}]`, 16, h - 16);
  },
});
