/**
 * The network: the game's central system (docs/design/01-foundation.md).
 * Nodes sit on tiles; links join two nodes. Power is never stored by hand.
 * It is derived: a node is powered iff it can reach a powered source of the
 * same owner through links, and that group's supply covers its demand.
 */
export type NodeKind = "core" | "generator" | "relay" | "lamp";
export type Owner = "player" | "protocol" | "none";

export interface NetNode {
  id: number;
  kind: NodeKind;
  owner: Owner;
  x: number; // tile
  y: number; // tile
  /** Power supplied to the group. */
  output: number;
  /** Power this node needs to run. */
  draw: number;
}

export interface NetLink {
  a: number;
  b: number;
  /** Link integrity. Malware chews it; at 0 the link is cut. */
  hp: number;
}

export const LINK_MAX_HP = 100;

export interface NodeState {
  powered: boolean;
  group: number; // connected-component id, -1 if isolated & unpowered
}

export class Network {
  nodes = new Map<number, NetNode>();
  links: NetLink[] = [];
  private adjacency = new Map<number, Set<number>>();
  private state = new Map<number, NodeState>();
  private dirty = true;
  private nextId = 1;
  /** Incremented on every change; renderers rebuild when it moves. */
  version = 0;

  addNode(n: Omit<NetNode, "id"> & { id?: number }): NetNode {
    const id = n.id ?? this.nextId++;
    this.nextId = Math.max(this.nextId, id + 1);
    const node: NetNode = { ...n, id };
    this.nodes.set(id, node);
    this.adjacency.set(id, new Set());
    this.dirty = true;
    this.version++;
    return node;
  }

  /** Invariant: removing a node removes its links. */
  removeNode(id: number): void {
    if (!this.nodes.has(id)) return;
    this.links = this.links.filter((l) => l.a !== id && l.b !== id);
    for (const other of this.adjacency.get(id) ?? []) this.adjacency.get(other)?.delete(id);
    this.adjacency.delete(id);
    this.nodes.delete(id);
    this.state.delete(id);
    this.dirty = true;
    this.version++;
  }

  hasLink(a: number, b: number): boolean {
    return this.adjacency.get(a)?.has(b) ?? false;
  }

  /** Invariant: a link joins exactly two distinct, existing nodes, at most once. */
  addLink(a: number, b: number, hp = LINK_MAX_HP): boolean {
    if (a === b || !this.nodes.has(a) || !this.nodes.has(b) || this.hasLink(a, b)) return false;
    this.links.push({ a, b, hp });
    this.adjacency.get(a)!.add(b);
    this.adjacency.get(b)!.add(a);
    this.dirty = true;
    this.version++;
    return true;
  }

  removeLink(a: number, b: number): void {
    if (!this.hasLink(a, b)) return;
    this.links = this.links.filter((l) => !((l.a === a && l.b === b) || (l.a === b && l.b === a)));
    this.adjacency.get(a)!.delete(b);
    this.adjacency.get(b)!.delete(a);
    this.dirty = true;
    this.version++;
  }

  /** Damage a link. Returns true if this cut it (and it was removed). */
  damageLink(link: NetLink, amount: number): boolean {
    link.hp = Math.max(0, link.hp - amount);
    this.version++; // visual only: link color shows its health
    if (link.hp <= 0) {
      this.removeLink(link.a, link.b);
      return true;
    }
    return false;
  }

  /** Repair a link up to max (no version bump unless it actually changed). */
  repairLink(link: NetLink, amount: number) {
    if (link.hp >= LINK_MAX_HP) return;
    link.hp = Math.min(LINK_MAX_HP, link.hp + amount);
    this.version++;
  }

  neighbors(id: number): ReadonlySet<number> {
    return this.adjacency.get(id) ?? new Set();
  }

  /** Lazily recompute power. Runs only after the graph changed, never per frame. */
  private recompute(): void {
    if (!this.dirty) return;
    this.dirty = false;
    this.state.clear();
    let group = 0;
    for (const start of this.nodes.keys()) {
      if (this.state.has(start)) continue;
      // BFS over one connected component (links only join same-owner nodes in practice).
      const members: number[] = [];
      const queue = [start];
      this.state.set(start, { powered: false, group });
      while (queue.length) {
        const id = queue.pop()!;
        members.push(id);
        for (const nb of this.adjacency.get(id)!) {
          if (!this.state.has(nb)) {
            this.state.set(nb, { powered: false, group });
            queue.push(nb);
          }
        }
      }
      let supply = 0;
      let demand = 0;
      for (const id of members) {
        const n = this.nodes.get(id)!;
        supply += n.output;
        demand += n.draw;
      }
      // Brownout rule: if demand exceeds supply, the whole group goes dark.
      // Simple and readable; smarter load-shedding can come later.
      const powered = supply > 0 && demand <= supply;
      for (const id of members) this.state.get(id)!.powered = powered;
      group++;
    }
  }

  isPowered(id: number): boolean {
    this.recompute();
    return this.state.get(id)?.powered ?? false;
  }

  groupOf(id: number): number {
    this.recompute();
    return this.state.get(id)?.group ?? -1;
  }

  /** Supply and demand of the group containing `id`. */
  groupBudget(id: number): { supply: number; demand: number } {
    this.recompute();
    const g = this.groupOf(id);
    let supply = 0;
    let demand = 0;
    for (const n of this.nodes.values()) {
      if (this.state.get(n.id)?.group === g) {
        supply += n.output;
        demand += n.draw;
      }
    }
    return { supply, demand };
  }

  nodeAt(x: number, y: number): NetNode | undefined {
    for (const n of this.nodes.values()) if (n.x === x && n.y === y) return n;
    return undefined;
  }

  toJSON() {
    return { nextId: this.nextId, nodes: [...this.nodes.values()], links: this.links.map((l) => ({ ...l })) };
  }

  static fromJSON(data: { nextId: number; nodes: NetNode[]; links: NetLink[] }): Network {
    const net = new Network();
    for (const n of data.nodes) net.addNode(n);
    for (const l of data.links) net.addLink(l.a, l.b, l.hp ?? LINK_MAX_HP);
    net.nextId = Math.max(net.nextId, data.nextId);
    return net;
  }
}
