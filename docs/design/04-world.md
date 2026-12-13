# Layer 2: The World *(draft, round 1: representation and persistence)*

This round settles **how the world exists as data**. Zone content, enemies, and economy numbers come in later rounds.

## 1. The world is a tile grid underneath, smooth on top
- The world is a grid of **tiles** (1 tile = 1 world unit; the player is ~1 tile wide).
- Tiles are grouped into **chunks of 32×32**. Chunks are the unit of generation, loading, and saving.
- What the player *sees* doesn't have to look blocky: walls render as continuous glowing lines, and structures render as modular parts. The grid is the truth underneath.

**Why a grid** (and not freeform positions like the legacy game):
- Building by drawing (Canvas of Kings style) needs something to snap to. A drawn wall path becomes a sequence of tiles, and the generator decorates it.
- Collision, pathfinding for enemies and NPCs, and "is this spot free?" all become cheap lookups instead of loops over every object.
- Saves stay small (see §4).

> **Load-bearing.** Every system (building, movement, AI, saving) builds on this. Switching to freeform later would mean rewriting all of them.

### What a tile holds (layers)
| Layer | Example values | Notes |
|---|---|---|
| **Ground** | district id, terrain type (floor, void, ruin) | Drives color, which means jurisdiction and rules. |
| **Solid** | empty / wall / structure part | What blocks movement and sight. |
| **Occupant** | id of the structure or node sitting here | One per tile. |

### The network lives on top of the grid
- **Nodes** and **structures** are entities with an id and a tile position.
- **Links** are edges between two node ids. They have a routed path of tiles for drawing and for enemies to attack.
- Power is never stored on a structure; it's derived from the graph (foundation invariant #1).

## 2. One generator for the world *and* for player building
The same **intent → fill** system builds both:
- **World generation:** a district's macro layout declares intents ("street here", "block of housing there", "plaza"). The filler turns them into tiles and modular structures.
- **Player building:** the player draws a wall path or outlines a room, and the *same* filler builds it from the player's unlocked parts.

This is the Canvas of Kings idea used twice. It means one system to build and polish, and the player literally builds with the world's own grammar (the GDD's modular art rule).

## 3. Shape: authored macro, procedural micro
- **Macro (hand-designed):** a district map. Which districts exist, where they sit, how they connect, and where the Null and the Protocol sectors are. Districts with identity need geography, so this part is authored.
- **Micro (procedural, seeded):** streets, blocks, ruins, and loot inside each district, generated from `seed + chunk coordinates`.
- **The world is finite.** The legacy game was infinite, but a finite world makes districts, fast travel, balance, and saves manageable. The Null at the edges can stay procedurally open-ended if we want a "go further out" space later.

## 4. Saving: seed + changes
A save stores:
1. The **world seed** and **generator version**.
2. **Only the chunks the player changed** (built, destroyed, mined), as diffs from what the seed generates.
3. All **entities** (structures, nodes, links, player, inventory) and **world state** (heat, standing, discovered lore).
4. A **schema version** on everything, so old saves can be migrated.

- **Storage:** IndexedDB in the browser (localStorage caps at ~5 MB and would run out). Files on disk once it's wrapped for desktop.
- **When it saves:** autosave on a timer and on key events (structure built, node captured), plus a manual save.

> **Hidden coupling worth naming.** Because saves store *differences from the generator's output*, changing the generator later changes what old saves load into.
> That's why the generator version is saved and why generator changes need a migration, the same way database schema changes do.
> Pin it now; it's painful to retrofit.

## 5. What's simulated when you're not looking
| Thing | Simulated | Why |
|---|---|---|
| Network, power, economy, upkeep | **Everywhere, always** | The graph is small (hundreds of nodes, not millions), and the "my base is running while I explore" feeling needs it. |
| Enemies, NPCs, projectiles | **Only near the player** (active radius around the camera) | This is the expensive part. It's the same approach as Minecraft's loaded chunks. |
| Attacks on bases far away | **Resolved abstractly** (defense strength vs. attack strength → damage report) | You get the consequence without simulating every bullet. Players see "Relay 4 under attack" and can fast-travel to defend. |

## 6. Invariants
1. **Determinism:** the same seed and generator version always produce the same chunk. Generation uses only the seeded RNG, keyed by `(seed, chunkX, chunkY)`, never `Math.random()`.
2. **One occupant per tile.** Placing something checks occupancy first.
3. **Save → load → save gives an identical file.** This is tested automatically.
4. **Links route only through tiles that allow them.** Breaking a tile on a link's path cuts the link.

> **Teaching moment: deterministic generation.** If chunk (5, 9) is generated from a random number generator seeded with `hash(worldSeed, 5, 9)`, it always comes out identical, no matter what order chunks load in.
> That's what lets a 2 KB save file describe a whole world: we only write down what the player changed.
