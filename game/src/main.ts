import { startLoop } from "./core/loop";
import { Input } from "./core/input";
import { Game } from "./game";
import { Renderer } from "./render/renderer";
import { Hud } from "./ui/hud";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const fresh = new URLSearchParams(location.search).has("new");

const world = await Game.load(fresh);
const renderer = new Renderer(canvas);
const input = new Input(window, canvas);
const hud = new Hud();
const game = new Game(world, input, renderer, hud);
window.addEventListener("resize", () => renderer.resize());
window.addEventListener("beforeunload", () => void game.save("exit"));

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
