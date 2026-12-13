import { Balance } from "../config/balance";
import { purge } from "./malware";
import type { NodeKind } from "./network";
import { DISTRICTS, Item, Solid } from "./tiles";
import type { World } from "./world";

/**
 * Everything the player does to the world is a command (decision 006).
 * Input, the terminal, and (later) the network overlay all produce these.
 */
export type BuildKind = Exclude<NodeKind, "core">;

export type Command =
  | { type: "build"; kind: BuildKind; x: number; y: number; linkTo?: number }
  | { type: "link"; a: number; b: number }
  | { type: "unlink"; a: number; b: number }
  | { type: "demolish"; x: number; y: number }
  | { type: "interact"; x: number; y: number }
  | { type: "purge" };

export type CommandResult = { ok: true; nodeId?: number } | { ok: false; reason: string };

const fail = (reason: string): CommandResult => ({ ok: false, reason });

/** Tiles crossed by a segment between two tile centers (Amanatides–Woo grid walk). */
export function tilesOnSegment(x0: number, y0: number, x1: number, y1: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let tx = Math.floor(x0);
  let ty = Math.floor(y0);
  const ex = Math.floor(x1);
  const ey = Math.floor(y1);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const stepX = Math.sign(dx);
  const stepY = Math.sign(dy);
  const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
  const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  let tMaxX = dx > 0 ? (tx + 1 - x0) * tDeltaX : dx < 0 ? (x0 - tx) * tDeltaX : Infinity;
  let tMaxY = dy > 0 ? (ty + 1 - y0) * tDeltaY : dy < 0 ? (y0 - ty) * tDeltaY : Infinity;
  out.push([tx, ty]);
  let guard = 0;
  while ((tx !== ex || ty !== ey) && guard++ < 512) {
    if (tMaxX < tMaxY) {
      tMaxX += tDeltaX;
      tx += stepX;
    } else {
      tMaxY += tDeltaY;
      ty += stepY;
    }
    out.push([tx, ty]);
  }
  return out;
}

/** Why a link between a and b is not allowed, or null if it is. */
export function linkProblem(world: World, a: number, b: number): string | null {
  const na = world.network.nodes.get(a);
  const nb = world.network.nodes.get(b);
  if (!na || !nb) return "Node not found.";
  if (a === b) return "A node can't link to itself.";
  if (na.owner !== "player" || nb.owner !== "player") return "You can only link nodes you control.";
  if (world.network.hasLink(a, b)) return "Already linked.";
  const len = Math.hypot(na.x - nb.x, na.y - nb.y);
  if (len > Balance.structures.maxLinkLength) return `Too far: links reach ${Balance.structures.maxLinkLength} tiles.`;
  for (const [tx, ty] of tilesOnSegment(na.x + 0.5, na.y + 0.5, nb.x + 0.5, nb.y + 0.5)) {
    if ((tx === na.x && ty === na.y) || (tx === nb.x && ty === nb.y)) continue;
    const s = world.solid(tx, ty);
    if (s === Solid.Wall || s === Solid.Firewall) return "Blocked: links need a clear line.";
  }
  return null;
}

/** Why something can't be built here, or null if it can. */
export function buildProblem(world: World, kind: BuildKind, x: number, y: number): string | null {
  const p = world.player;
  if (!world.inBounds(x, y)) return "Outside the world.";
  const d = DISTRICTS[world.district(x, y)];
  if (!d.canBuild) return "Protocol ground rejects construction.";
  if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) > Balance.structures.buildRange) return "Too far away to build.";
  if (world.solid(x, y) !== Solid.Empty) return "That spot is occupied.";
  if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < Balance.player.radius + 0.5) return "You're standing there.";
  const cost = Balance.structures[kind].cost;
  if (p.data < cost) return `Needs ${cost} data (you have ${Math.floor(p.data)}).`;
  return null;
}

export function applyCommand(world: World, cmd: Command): CommandResult {
  const net = world.network;
  switch (cmd.type) {
    case "build": {
      const problem = buildProblem(world, cmd.kind, cmd.x, cmd.y);
      if (problem) return fail(problem);
      const spec = Balance.structures[cmd.kind];
      world.player.data -= spec.cost;
      const node = net.addNode({
        kind: cmd.kind,
        owner: "player",
        x: cmd.x,
        y: cmd.y,
        output: spec.output,
        draw: "draw" in spec ? spec.draw : 0,
      });
      // Picking up anything lying there is part of clearing the spot.
      if (world.item(cmd.x, cmd.y) === Item.Fragment) world.player.data += Balance.resources.fragmentValue;
      world.setTile(cmd.x, cmd.y, { solid: Solid.Structure, item: Item.None });
      world.heat = Math.min(100, world.heat + DISTRICTS[world.district(cmd.x, cmd.y)].heat * 2);
      world.emit({ text: `${cmd.kind.toUpperCase()} COMPILED`, kind: "good", sound: "build" });
      if (cmd.linkTo !== undefined && linkProblem(world, cmd.linkTo, node.id) === null) {
        net.addLink(cmd.linkTo, node.id);
        world.emit({ text: "LINK ESTABLISHED", kind: "good", sound: "connect" });
      }
      return { ok: true, nodeId: node.id };
    }
    case "link": {
      const problem = linkProblem(world, cmd.a, cmd.b);
      if (problem) return fail(problem);
      net.addLink(cmd.a, cmd.b);
      world.emit({ text: "LINK ESTABLISHED", kind: "good", sound: "connect" });
      return { ok: true };
    }
    case "unlink": {
      if (!net.hasLink(cmd.a, cmd.b)) return fail("Not linked.");
      net.removeLink(cmd.a, cmd.b);
      world.emit({ text: "LINK CUT", kind: "info" });
      return { ok: true };
    }
    case "demolish": {
      const n = net.nodeAt(cmd.x, cmd.y);
      if (!n || n.owner !== "player") return fail("Nothing of yours here.");
      if (n.kind === "core") return fail("Rebooted nodes can't be dismantled.");
      net.removeNode(n.id);
      world.setTile(cmd.x, cmd.y, { solid: Solid.Empty });
      const refund = Math.floor(Balance.structures[n.kind].cost / 2);
      world.player.data += refund;
      world.emit({ text: `DECOMPILED (+${refund} DATA)`, kind: "info" });
      return { ok: true };
    }
    case "purge": {
      const problem = purge(world);
      return problem ? fail(problem) : { ok: true };
    }
    case "interact": {
      if (world.item(cmd.x, cmd.y) !== Item.DormantNode) return fail("Nothing to interact with.");
      const p = world.player;
      if (Math.hypot(cmd.x + 0.5 - p.x, cmd.y + 0.5 - p.y) > Balance.player.interactRange) return fail("Move closer.");
      const node = net.addNode({ kind: "core", owner: "player", x: cmd.x, y: cmd.y, output: 4, draw: 0 });
      world.setTile(cmd.x, cmd.y, { item: Item.None, solid: Solid.Structure });
      world.emit({ text: "NODE REBOOTED. NETWORK ONLINE.", kind: "good", sound: "reboot" });
      return { ok: true, nodeId: node.id };
    }
  }
}
