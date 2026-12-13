# Layer 1: Foundation *(agreed)*

**Identity:** *the world is a computer you can open up and rewire.*
Confirmed: single-player first, story archived as a world bible, systems-first.
Amendments from the old-doc reviews (see 02, 03):
- **One graph.** The ONI is a view of the in-world network, not a separate canvas.
- **Grid vs. off-grid.** The Protocol grid gives cheap power but taxes and watches you; going off-grid is free but scarce.
- **Visual-first hacking**, with the terminal as a shortcut.
- **Tense, slow-burn pressure** from upkeep, not timers.

## Core fantasy
Real tech concepts, unwrapped into a loop anyone can play. The **world's premise** is technical: networks, nodes, firewalls, scripts.
The **gameplay** reads like a normal survival/action game: explore, build a base, fight, uncover secrets.
A non-technical player never needs to know what a subnet is. A technical player smiles because it's accurate.

**Design rule:** every tech term must map to something a player already understands from games. If a mechanic needs a tech explanation to be fun, it's wrong.

## The central system: the Network
Every pillar Sam listed (find the network to save and refill energy, build connections, manage structures, hack, build a base) is the **same system seen from different angles**.
So the world is built around one graph.

| Entity | What it is in the world | What players feel it as |
|---|---|---|
| **Node** | A point on the network: relay, server, terminal, your base core | Outposts, bonfires/checkpoints, capture points |
| **Link** | A connection between two nodes. It carries energy and data. | Power lines and roads, which can be cut |
| **Structure** | Something placed in the world: wall/firewall, turret, storage, generator | Base building |
| **Network** (derived) | A connected group of nodes and links, owned by someone or by nobody | Territory |
| **Player (Core)** | The player's source code: integrity blocks, energy, inventory | Health bar, stamina, backpack |

### Player resources (three, each with one job)
- **Integrity**: health, in segmented blocks (from the GDD). You lose it to damage and restore it with repair scripts or at nodes.
- **Energy**: the survival meter. It drains over time and when you use abilities, and refills **only while connected to a network you can access**. This is what pulls you back to the network.
- **Data**: currency (kept from the legacy game). You collect it, spend it on crafting ("compiling"), and drop it on death.

## How the pillars hang off the network
- **Explore:** the world starts dark. Finding a node lights up the area and gives you a save point and an energy refill.
- **Hack:** taking over a neutral or enemy node adds it to your network. Hacking is a short skill-based minigame, played in the terminal or visually.
- **Build:** structures only work if they're **linked to a powered node**. A base is a network you've grown.
- **Manage:** energy supply vs. demand, and links that can be cut.
- **Fight:** enemies (malware) attack links and nodes, not just you. Defending the network is the combat loop.
- **Secrets:** encrypted files, hidden nodes, lore. The Aether Lens idea lives here.

### Feedback loop (intentional, and needs tuning)
More connected nodes → more energy → more structures → bigger network → **more surface for enemies to attack**.
Growth creates its own pressure. This loop is the heart of the game, and it is the main balancing problem.

### Invariants (must always hold)
1. A structure is **powered if and only if** it's in the same connected group as a powered node. Power is never set by hand; it is always derived from the graph.
2. Every link joins exactly two nodes, and removing a node removes its links.
3. A player's energy only increases while they are connected to an accessible network.
4. Data is never created or destroyed except at defined sources (pickups, kills, generators) and sinks (crafting, death drop). Every change goes through one function, so the economy can be audited.

> **Teaching moment: connected components.** "Which nodes can reach each other?" is a classic graph problem.
> Instead of re-checking every structure every frame, recompute the groups **only when a link or node changes**, using union-find or a BFS.
> It's fast, and it guarantees invariant #1 can never drift.

## Building, inspired by Canvas of Kings
In Canvas of Kings you draw a path or outline and the tool fills it in procedurally (towers along walls, forests in areas, rooms from outlines).
Translated into this game: **you declare intent, and the system compiles it.**
- Draw a wall path, and it becomes a firewall with auto-placed pylons.
- Outline a zone, and it becomes a room or server floor, auto-furnished from your unlocked blueprints.
- Draw a link between two nodes, and a cable is routed around obstacles.

This is the "tech unwrapped" fantasy in its purest form: the player writes a declaration, and the world "compiles" it.
The same tool can later become the **world-creation pack** from the GDD.

## Engine architecture (load-bearing, set now)
1. **Simulation is separate from rendering.** The game state is plain data, updated by systems in fixed steps (already in `game/src/core/loop.ts`). Renderers only read it.
   - Why: the same world can be drawn as 2D top-down, as a 3D view, or not drawn at all (a server).
2. **Players act through commands, not direct mutation.** Input becomes `{ type: "build", path: [...] }`, and the simulation applies it.
   - Why: this is the shape multiplayer needs (send commands, not state). It also enables replays and undo, and the terminal becomes just another way to issue commands.
3. **Rendering: Three.js with an orthographic top-down camera.**
   - Why: the art style is geometric (abstract shapes, glowing lines), so it needs no sprite art. A single renderer gives real dynamic lighting and bloom for the darkness/light theme. For the "sometimes 3D" moments, the camera tilts or switches to perspective.

**3D moments this makes cheap:** the Lens scanner view, a camera tilt when entering a server room, a 3D holotable of your network, boss arenas.
