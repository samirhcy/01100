import { startLoop } from "./core/loop";
import { Input } from "./core/input";
import { Game } from "./game";
import { Audio } from "./platform/audio";
import { Renderer } from "./render/renderer";
import { Hud } from "./ui/hud";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const fresh = new URLSearchParams(location.search).has("new");

const world = await Game.load(fresh);
let renderer: Renderer;
try {
  renderer = new Renderer(canvas);
} catch (e) {
  // No WebGL (blocked, disabled, or an old device): say so instead of a blank screen.
  const start = document.getElementById("start");
  if (start) {
    start.style.cursor = "default";
    start.innerHTML = `<h1>0110</h1><p>This browser couldn't start WebGL, which the game needs to draw the world.<br />
      Try a current Chrome, Edge or Firefox with hardware acceleration turned on, or run the game locally
      (see the README).</p>`;
  }
  throw e;
}
const input = new Input(window, canvas);
const hud = new Hud();
const game = new Game(world, input, renderer, hud);
window.addEventListener("resize", () => renderer.resize());
window.addEventListener("beforeunload", () => void game.save("exit"));

// Click-to-enter: gives the page keyboard focus (needed when embedded) and unlocks audio.
const start = document.getElementById("start");
start?.addEventListener("click", () => {
  Audio.unlock();
  start.remove();
  canvas.focus();
  window.focus();
});

let last = performance.now();
startLoop({
  update: (dt) => game.update(dt),
  render: (alpha) => {
    const now = performance.now();
    game.frame(alpha, (now - last) / 1000);
    last = now;
  },
});

// Debug handle for the browser console.
(window as unknown as { game: Game }).game = game;
