import { describe, expect, it } from "vitest";
import { Balance } from "../src/config/balance";
import { CENTER, RING, SPAWN, sampleMacro } from "../src/sim/districts";
import { FIRST_NODE, generateChunk } from "../src/sim/generate";
import { Network } from "../src/sim/network";
import { applyCommand, linkProblem, tilesOnSegment } from "../src/sim/commands";
import { deserialize, serialize } from "../src/sim/save";
import { step } from "../src/sim/step";
import { District, Item, Solid } from "../src/sim/tiles";
import { World } from "../src/sim/world";

const idle = { move: { x: 0, y: 0 }, commands: [] };

describe("world generation", () => {
  it("is deterministic per (seed, chunk), regardless of order", () => {
    const a = generateChunk(1234, 5, 9);
    generateChunk(1234, 0, 0); // generating other chunks must not affect it
    const b = generateChunk(1234, 5, 9);
    expect(a.ground).toEqual(b.ground);
    expect(a.solid).toEqual(b.solid);
    expect(a.item).toEqual(b.item);
  });

  it("differs between seeds", () => {
    expect(generateChunk(1, 20, 20).solid).not.toEqual(generateChunk(2, 20, 20).solid);
  });

  it("puts the Protocol core at the center and the Null at the spawn corner", () => {
    expect(sampleMacro(1, CENTER, CENTER).district).toBe(District.Protocol3);
    expect(sampleMacro(1, SPAWN.x, SPAWN.y).district).toBe(District.Null);
    expect(Math.hypot(SPAWN.x - CENTER, SPAWN.y - CENTER)).toBeGreaterThan(1200);
  });

  it("seals the Protocol sectors with an unbroken Firewall ring", () => {
    const w = new World(99);
    const r = (RING.sector1 + RING.firewall) / 2;
    for (let a = 0; a < Math.PI * 2; a += 0.002) {
      const x = CENTER + Math.cos(a) * r;
      const y = CENTER + Math.sin(a) * r;
      expect(w.solid(x, y)).toBe(Solid.Firewall);
    }
  });

  it("always places a dormant node near spawn and keeps spawn clear", () => {
    for (const seed of [1, 2, 3, 77, 4096]) {
      const w = new World(seed);
      expect(w.item(FIRST_NODE.x, FIRST_NODE.y)).toBe(Item.DormantNode);
      expect(w.solid(SPAWN.x, SPAWN.y)).toBe(Solid.Empty);
    }
  });
});

describe("network power (derived, never stored)", () => {
  const mk = (net: Network, kind: "generator" | "relay" | "lamp", x: number, output = 0, draw = 0) =>
    net.addNode({ kind, owner: "player", x, y: 0, output, draw });

  it("powers nodes only when connected to supply", () => {
    const net = new Network();
    const g = mk(net, "generator", 0, 10);
    const r = mk(net, "relay", 1);
    const l = mk(net, "lamp", 2, 0, 2);
    expect(net.isPowered(l.id)).toBe(false);
    net.addLink(g.id, r.id);
    net.addLink(r.id, l.id);
    expect(net.isPowered(l.id)).toBe(true);
    net.removeLink(r.id, l.id);
    expect(net.isPowered(l.id)).toBe(false);
  });

  it("browns out the whole group when demand exceeds supply", () => {
    const net = new Network();
    const g = mk(net, "generator", 0, 3);
    const a = mk(net, "lamp", 1, 0, 2);
    const b = mk(net, "lamp", 2, 0, 2);
    net.addLink(g.id, a.id);
    expect(net.isPowered(a.id)).toBe(true);
    net.addLink(a.id, b.id);
    expect(net.isPowered(a.id)).toBe(false);
    expect(net.isPowered(g.id)).toBe(false);
  });

  it("removing a node removes its links", () => {
    const net = new Network();
    const g = mk(net, "generator", 0, 10);
    const r = mk(net, "relay", 1);
    net.addLink(g.id, r.id);
    net.removeNode(g.id);
    expect(net.links).toHaveLength(0);
    expect(net.isPowered(r.id)).toBe(false);
  });

  it("rejects self-links and duplicates", () => {
    const net = new Network();
    const a = mk(net, "relay", 0);
    const b = mk(net, "relay", 1);
    expect(net.addLink(a.id, a.id)).toBe(false);
    expect(net.addLink(a.id, b.id)).toBe(true);
    expect(net.addLink(b.id, a.id)).toBe(false);
  });
});

describe("commands", () => {
  function startedWorld() {
    const w = new World(7);
    const res = applyCommand(w, { type: "interact", x: FIRST_NODE.x, y: FIRST_NODE.y });
    // Player starts ~5 tiles away; walk them next to it first if needed.
    if (!res.ok) {
      w.player.x = FIRST_NODE.x - 0.5;
      w.player.y = FIRST_NODE.y + 0.5;
      const again = applyCommand(w, { type: "interact", x: FIRST_NODE.x, y: FIRST_NODE.y });
      expect(again.ok).toBe(true);
      return { w, core: (again as { nodeId: number }).nodeId };
    }
    return { w, core: (res as { nodeId: number }).nodeId };
  }

  it("rebooting the first node gives a powered network", () => {
    const { w, core } = startedWorld();
    expect(w.network.isPowered(core)).toBe(true);
    expect(w.item(FIRST_NODE.x, FIRST_NODE.y)).toBe(Item.None);
  });

  it("building costs data and fails clearly without it", () => {
    const { w, core } = startedWorld();
    const spot = { x: FIRST_NODE.x, y: FIRST_NODE.y + 3 };
    const fail = applyCommand(w, { type: "build", kind: "relay", ...spot, linkTo: core });
    expect(fail.ok).toBe(false);
    expect((fail as { reason: string }).reason).toMatch(/data/);
    w.player.data = 100;
    const ok = applyCommand(w, { type: "build", kind: "relay", ...spot, linkTo: core });
    expect(ok.ok).toBe(true);
    expect(w.player.data).toBe(100 - Balance.structures.relay.cost);
    expect(w.solid(spot.x, spot.y)).toBe(Solid.Structure);
    expect(w.network.isPowered((ok as { nodeId: number }).nodeId)).toBe(true);
  });

  it("refuses to build on Protocol ground", () => {
    const w = new World(7);
    w.player.data = 1000;
    w.player.x = CENTER + 0.5;
    w.player.y = CENTER + 0.5;
    // find an empty tile near the center
    let res;
    for (let dx = 1; dx < 8 && !res?.ok; dx++) {
      res = applyCommand(w, { type: "build", kind: "relay", x: CENTER + dx, y: CENTER });
      if (!res.ok) expect(res.reason).not.toMatch(/occupied|Too far|standing/);
      if (!res.ok && /Protocol/.test(res.reason)) break;
    }
    expect(res!.ok).toBe(false);
  });

  it("links need range and a clear line", () => {
    const { w, core } = startedWorld();
    w.player.data = 1000;
    const far = w.network.addNode({ kind: "relay", owner: "player", x: FIRST_NODE.x + 30, y: FIRST_NODE.y, output: 0, draw: 0 });
    expect(linkProblem(w, core, far.id)).toMatch(/Too far/);
  });

  it("grid walk visits every tile on a diagonal without gaps", () => {
    const tiles = tilesOnSegment(0.5, 0.5, 5.5, 3.5);
    expect(tiles[0]).toEqual([0, 0]);
    expect(tiles[tiles.length - 1]).toEqual([5, 3]);
    for (let i = 1; i < tiles.length; i++) {
      const [ax, ay] = tiles[i - 1];
      const [bx, by] = tiles[i];
      expect(Math.abs(ax - bx) + Math.abs(ay - by)).toBe(1);
    }
  });
});

describe("simulation", () => {
  it("player can't walk through walls", () => {
    const w = new World(5);
    // Build a wall line right of the player and push into it for 3 seconds.
    const px = Math.floor(w.player.x);
    const py = Math.floor(w.player.y);
    for (let y = py - 3; y <= py + 3; y++) w.setTile(px + 2, y, { solid: Solid.Wall });
    for (let i = 0; i < 180; i++) step(w, 1 / 60, { move: { x: 1, y: 0 }, commands: [] });
    expect(w.player.x).toBeLessThan(px + 2 - Balance.player.radius + 1e-6);
  });

  it("energy drains away from your network and refills next to it", () => {
    const w = new World(5);
    for (let i = 0; i < 600; i++) step(w, 1 / 60, idle);
    expect(w.player.energy).toBeLessThan(Balance.player.maxEnergy);
    const before = w.player.energy;
    w.player.x = FIRST_NODE.x - 0.5;
    w.player.y = FIRST_NODE.y + 0.5;
    applyCommand(w, { type: "interact", x: FIRST_NODE.x, y: FIRST_NODE.y });
    for (let i = 0; i < 60; i++) step(w, 1 / 60, idle);
    expect(w.player.energy).toBeGreaterThan(before);
  });
});

describe("save / load", () => {
  it("round-trips: save → load → save is identical", () => {
    const w = new World(31337);
    w.player.x = FIRST_NODE.x - 0.5;
    w.player.y = FIRST_NODE.y + 0.5;
    w.player.data = 200;
    const core = applyCommand(w, { type: "interact", x: FIRST_NODE.x, y: FIRST_NODE.y }) as { ok: true; nodeId: number };
    applyCommand(w, { type: "build", kind: "lamp", x: FIRST_NODE.x, y: FIRST_NODE.y + 3, linkTo: core.nodeId });
    for (let i = 0; i < 120; i++) step(w, 1 / 60, { move: { x: 1, y: 0 }, commands: [] });

    const a = serialize(w);
    const b = serialize(deserialize(JSON.parse(JSON.stringify(a))));
    expect(b).toEqual(a);
    expect(a.chunks.length).toBeGreaterThan(0);
    expect(a.chunks.length).toBeLessThan(5); // only changed chunks are stored
  });

  it("refuses saves from a different generator version", () => {
    const data = serialize(new World(1));
    expect(() => deserialize({ ...data, generator: 999 })).toThrow(/generator/);
  });
});
