import "./hud.css";
import { Balance } from "../config/balance";
import type { BuildKind } from "../sim/commands";
import { DISTRICTS } from "../sim/tiles";
import type { World, WorldEvent } from "../sim/world";

const BUILDS: Array<{ kind: BuildKind; key: string; label: string; desc: string }> = [
  { kind: "generator", key: "1", label: "GENERATOR", desc: "Makes power" },
  { kind: "relay", key: "2", label: "RELAY", desc: "Extends links" },
  { kind: "lamp", key: "3", label: "LAMP", desc: "Lights the area" },
];

/**
 * DOM HUD. In-world wording with the plain meaning beside it until learned
 * (docs/design/02-old-tdd-review.md, UI rule 2 amendment).
 */
export class Hud {
  private root: HTMLElement;
  private el: Record<string, HTMLElement> = {};
  private lastZone = "";
  private bannerTimer = 0;

  constructor() {
    this.root = document.createElement("div");
    this.root.id = "hud";
    this.root.innerHTML = `
      <div id="zone-banner"></div>
      <div id="hud-zone" class="panel"><b id="zone-name"></b>
        <div id="hud-heat">HEAT <span class="meter"><i id="heat-fill"></i></span></div></div>
      <div id="hud-help" class="panel">
        <b>WASD</b> move · <b>E</b> reboot node · <b>1-3</b> build · <b>Click</b> place / select / link ·
        <b>Space</b> purge · <b>X</b> decompile · <b>Wheel</b> zoom · <b>H</b> hide help</div>
      <div id="hud-alerts"></div>
      <div id="hud-status" class="panel">
        <div class="stat-row"><span>INTEGRITY <span style="opacity:.6">(health)</span></span><b id="int-val"></b></div>
        <div class="blocks" id="int-blocks">${"<i></i>".repeat(10)}</div>
        <div class="stat-row"><span>ENERGY <span style="opacity:.6">(refills near your powered network)</span></span><b id="en-val"></b></div>
        <div class="bar" id="en-bar"><i id="en-fill"></i></div>
        <div id="hud-data">0 <span>DATA (currency)</span></div>
      </div>
      <div id="hud-hint" class="panel"></div>
      <div id="hud-build" class="panel">${BUILDS.map(
        (b) => `<div class="slot" data-kind="${b.kind}"><span class="k">${b.key}</span>${b.label}
          <span class="c">${Balance.structures[b.kind].cost}</span><span class="d">${b.desc}</span></div>`,
      ).join("")}</div>`;
    document.body.appendChild(this.root);
    for (const id of ["zone-banner", "zone-name", "heat-fill", "hud-help", "hud-alerts", "int-val", "int-blocks", "en-val", "en-bar", "en-fill", "hud-data", "hud-hint", "hud-build"]) {
      this.el[id] = this.root.querySelector(`#${id}`)!;
    }
  }

  toggleHelp() {
    this.el["hud-help"].classList.toggle("hidden");
  }

  update(world: World, ui: { buildKind?: BuildKind; hint: string; hintBad: boolean }, dt: number) {
    const p = world.player;
    const zone = DISTRICTS[world.district(p.x, p.y)].name;
    if (zone !== this.lastZone) {
      this.el["zone-name"].textContent = zone;
      if (this.lastZone) {
        this.el["zone-banner"].textContent = zone;
        this.el["zone-banner"].classList.add("show");
        this.bannerTimer = 2.2;
      }
      this.lastZone = zone;
    }
    if (this.bannerTimer > 0 && (this.bannerTimer -= dt) <= 0) this.el["zone-banner"].classList.remove("show");
    this.el["heat-fill"].style.width = `${world.heat}%`;

    const intFrac = p.integrity / Balance.player.maxIntegrity;
    const blocks = this.el["int-blocks"];
    const on = Math.ceil(intFrac * 10);
    [...blocks.children].forEach((b, i) => b.classList.toggle("on", i < on));
    blocks.classList.toggle("low", intFrac <= 0.3);
    this.el["int-val"].textContent = `${Math.ceil(p.integrity)}`;
    const enFrac = p.energy / Balance.player.maxEnergy;
    this.el["en-fill"].style.width = `${enFrac * 100}%`;
    this.el["en-bar"].classList.toggle("low", enFrac <= 0.25);
    this.el["en-val"].textContent = `${Math.ceil(p.energy)}`;
    this.el["hud-data"].innerHTML = `${Math.floor(p.data)} <span>DATA (currency)</span>`;

    for (const slot of this.el["hud-build"].children) {
      const kind = (slot as HTMLElement).dataset.kind as BuildKind;
      slot.classList.toggle("active", kind === ui.buildKind);
      slot.classList.toggle("poor", p.data < Balance.structures[kind].cost);
    }
    const hint = this.el["hud-hint"];
    if (hint.textContent !== ui.hint) hint.textContent = ui.hint;
    hint.classList.toggle("bad", ui.hintBad);
  }

  alert(e: WorldEvent) {
    if (!e.text) return; // sound-only event
    const box = this.el["hud-alerts"];
    // Collapse floods of identical messages (e.g. many pickups).
    const last = box.lastElementChild as HTMLElement | null;
    if (last && last.dataset.text === e.text && !last.classList.contains("fade")) {
      const n = Number(last.dataset.count ?? 1) + 1;
      last.dataset.count = String(n);
      last.textContent = `${e.text} ×${n}`;
      clearTimeout(Number(last.dataset.timer));
      last.dataset.timer = String(this.scheduleFade(last));
      return;
    }
    const div = document.createElement("div");
    div.className = `alert ${e.kind}`;
    div.textContent = e.text;
    div.dataset.text = e.text;
    div.dataset.timer = String(this.scheduleFade(div));
    box.appendChild(div);
    while (box.children.length > 5) box.firstElementChild!.remove();
  }

  private scheduleFade(div: HTMLElement) {
    return window.setTimeout(() => {
      div.classList.add("fade");
      window.setTimeout(() => div.remove(), 700);
    }, 3500);
  }
}
