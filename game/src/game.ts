import { Balance } from "./config/balance";
import { Input } from "./core/input";
import { Audio } from "./platform/audio";
import { readSave, writeSave } from "./platform/storage";
import { Renderer, RenderUiState } from "./render/renderer";
import { buildProblem, BuildKind, Command, linkProblem } from "./sim/commands";
import { deserialize, serialize } from "./sim/save";
import { step } from "./sim/step";
import { Item } from "./sim/tiles";
import { World } from "./sim/world";
import { Hud } from "./ui/hud";

const SLOT = "slot-1";
const BUILD_KEYS: Record<string, BuildKind> = { Digit1: "generator", Digit2: "relay", Digit3: "lamp" };

/**
 * Glue between input, simulation, rendering, HUD and saving.
 * Turns player input into commands (decision 006); never edits the world directly.
 */
export class Game {
  world: World;
  private pending: Command[] = [];
  private buildKind?: BuildKind;
  private selected?: number;
  private hover?: { x: number; y: number };
  private prev = { x: 0, y: 0 };
  private lastAutosave = 0;
  private hint = "";
  private hintBad = false;
  private flash?: { text: string; until: number };
  private evictTimer = 0;

  constructor(
    world: World,
    private input: Input,
    private renderer: Renderer,
    private hud: Hud,
  ) {
    this.world = world;
    this.prev = { x: world.player.x, y: world.player.y };
    this.lastAutosave = world.time;
  }

  static async load(fresh: boolean): Promise<World> {
    if (!fresh) {
      try {
        const data = await readSave(SLOT);
        if (data) return deserialize(data);
      } catch (e) {
        console.warn("Save could not be loaded; starting a new world.", e);
      }
    }
    return new World((Math.random() * 2 ** 32) >>> 0);
  }

  async save(reason: string) {
    try {
      await writeSave(SLOT, serialize(this.world));
      if (reason === "manual") this.hud.alert({ text: "SIGNAL SAVED", kind: "good" });
    } catch (e) {
      // Storage can be unavailable (private mode, sandboxed frames). Only tell
      // the player when they asked to save; never spam on autosave.
      console.warn("Save failed", e);
      if (reason === "manual") this.hud.alert({ text: "SAVE UNAVAILABLE IN THIS BROWSER", kind: "bad" });
    }
  }

  /** One fixed simulation step. */
  update(dt: number) {
    this.prev = { x: this.world.player.x, y: this.world.player.y };
    const results = step(this.world, dt, { move: this.input.moveVector(), commands: this.pending });
    const cmds = this.pending;
    this.pending = [];
    results.forEach((r, i) => {
      if (!r.ok) {
        if (cmds[i].type === "purge" && /recharging/.test(r.reason)) return;
        this.flashHint(r.reason);
        Audio.play("error");
      } else if (cmds[i].type === "build" && r.nodeId !== undefined) {
        this.selected = r.nodeId; // chain: the next build links from here
        void this.save("build");
      }
    });
    for (const e of this.world.events) {
      this.hud.alert(e);
      if (e.sound) Audio.play(e.sound);
    }
    this.world.events = [];

    if (this.selected !== undefined && !this.world.network.nodes.has(this.selected)) this.selected = undefined;

    if (this.world.time - this.lastAutosave > Balance.save.autosaveIntervalSec) {
      this.lastAutosave = this.world.time;
      void this.save("auto");
    }
    if ((this.evictTimer += dt) > 5) {
      this.evictTimer = 0;
      this.world.evictFar(4);
    }
  }

  private flashHint(text: string) {
    this.flash = { text, until: performance.now() + 2200 };
  }

  private nodeAt(x: number, y: number) {
    const n = this.world.network.nodeAt(x, y);
    return n && n.owner === "player" ? n : undefined;
  }

  /** Handle discrete input once per frame, then render. */
  frame(alpha: number, dtFrame: number) {
    const w = this.world;
    const p = w.player;
    const camX = this.prev.x + (p.x - this.prev.x) * alpha;
    const camY = this.prev.y + (p.y - this.prev.y) * alpha;

    for (const a of this.input.drain()) {
      Audio.unlock();
      if (a.type === "wheel") this.renderer.setZoom(this.renderer.getZoom() * (a.dy > 0 ? 0.9 : 1.1));
      else if (a.type === "key") this.onKey(a.code, a.ctrl);
      else if (a.type === "click") this.onClick(a.button, a.x, a.y, camX, camY);
    }

    if (this.input.mouse.inside) {
      const m = this.renderer.screenToWorld(this.input.mouse.x, this.input.mouse.y, camX, camY);
      this.hover = { x: Math.floor(m.x), y: Math.floor(m.y) };
    } else this.hover = undefined;

    const ui: RenderUiState = { selected: this.selected, hover: this.hover };
    this.computeHint(ui);
    this.renderer.render(w, ui, performance.now() / 1000, camX, camY);
    this.hud.update(w, { buildKind: this.buildKind, hint: this.hint, hintBad: this.hintBad }, dtFrame);
  }

  private onKey(code: string, ctrl: boolean) {
    if (ctrl && code === "KeyS") return void this.save("manual");
    if (code in BUILD_KEYS) {
      const k = BUILD_KEYS[code];
      this.buildKind = this.buildKind === k ? undefined : k;
      return;
    }
    if (code === "Escape") {
      this.buildKind = undefined;
      this.selected = undefined;
      return;
    }
    if (code === "KeyH") return this.hud.toggleHelp();
    if (code === "Space") {
      this.pending.push({ type: "purge" });
      return;
    }
    if (code === "KeyE") {
      const t = this.nearbyDormant();
      if (t) this.pending.push({ type: "interact", x: t.x, y: t.y });
      return;
    }
    if (code === "KeyX" && this.hover) {
      this.pending.push({ type: "demolish", x: this.hover.x, y: this.hover.y });
    }
  }

  private onClick(button: number, sx: number, sy: number, camX: number, camY: number) {
    if (button === 2) {
      this.buildKind = undefined;
      this.selected = undefined;
      return;
    }
    if (button !== 0) return;
    const m = this.renderer.screenToWorld(sx, sy, camX, camY);
    const x = Math.floor(m.x);
    const y = Math.floor(m.y);
    if (this.buildKind) {
      this.pending.push({ type: "build", kind: this.buildKind, x, y, linkTo: this.selected });
      return;
    }
    const n = this.nodeAt(x, y);
    if (!n) {
      this.selected = undefined;
      return;
    }
    if (this.selected === undefined || this.selected === n.id) {
      this.selected = this.selected === n.id ? undefined : n.id;
      return;
    }
    // Second node clicked: toggle a link between them.
    const a = this.selected;
    if (this.world.network.hasLink(a, n.id)) this.pending.push({ type: "unlink", a, b: n.id });
    else this.pending.push({ type: "link", a, b: n.id });
    this.selected = n.id;
  }

  private nearestEaterDist() {
    const p = this.world.player;
    let d = Infinity;
    for (const e of this.world.eaters) d = Math.min(d, Math.hypot(e.x - p.x, e.y - p.y));
    return d;
  }

  private nearbyDormant() {
    const p = this.world.player;
    for (let y = Math.floor(p.y) - 2; y <= Math.floor(p.y) + 2; y++)
      for (let x = Math.floor(p.x) - 2; x <= Math.floor(p.x) + 2; x++)
        if (this.world.item(x, y) === Item.DormantNode && Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) <= Balance.player.interactRange) return { x, y };
    return undefined;
  }

  /** Context hint line + ghost/link preview state. */
  private computeHint(ui: RenderUiState) {
    const w = this.world;
    this.hintBad = false;
    if (this.flash && performance.now() < this.flash.until) {
      this.hint = this.flash.text;
      this.hintBad = true;
    } else if (this.buildKind && this.hover) {
      const problem = buildProblem(w, this.buildKind, this.hover.x, this.hover.y);
      ui.ghost = { ok: !problem };
      const linkNote = this.selected !== undefined ? " · links to selected node" : " · tip: select a node first to auto-link";
      this.hint = problem ?? `CLICK to compile ${this.buildKind.toUpperCase()}${linkNote} · RMB cancel`;
      this.hintBad = !!problem;
    } else if (this.nearestEaterDist() < 7) {
      this.hint = `SPACE · PURGE malware (${Balance.purge.energyCost} energy) · lamps burn them`;
    } else if (this.nearbyDormant()) {
      this.hint = "E · REBOOT DORMANT NODE";
    } else if (this.selected !== undefined && this.hover) {
      const target = this.nodeAt(this.hover.x, this.hover.y);
      const from = w.network.nodes.get(this.selected)!;
      if (target && target.id !== this.selected) {
        const linked = w.network.hasLink(this.selected, target.id);
        const problem = linked ? null : linkProblem(w, this.selected, target.id);
        ui.linkPreview = { fromX: from.x, fromY: from.y, ok: !problem };
        this.hint = linked ? "CLICK to cut link" : problem ?? "CLICK to link";
        this.hintBad = !!problem;
      } else {
        const b = w.network.groupBudget(this.selected);
        const on = w.network.isPowered(this.selected);
        this.hint = `${from.kind.toUpperCase()} · ${on ? "ONLINE" : "OFFLINE"} · network power ${b.supply - b.demand >= 0 ? "+" : ""}${b.supply - b.demand} (${b.supply} supply / ${b.demand} draw)`;
        this.hintBad = !on;
      }
    } else if (w.network.nodes.size === 0) {
      this.hint = "Darkness. Find the dormant node nearby.";
    } else {
      this.hint = "";
    }
  }
}
