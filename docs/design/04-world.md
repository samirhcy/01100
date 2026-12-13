# Layer 2: The World *(round 1 agreed; round 2 in progress)*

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

---

# Round 2: Size, building rules, and the district map

## Size *(agreed: about a 7-minute walk edge to edge)*
- Walking speed is **5 tiles/second** (tunable in `balance.ts`).
- 7 minutes × 60 × 5 ≈ 2,100 tiles, so the world is **2,048 × 2,048 tiles = 64 × 64 chunks**.
- Fast travel between owned hubs makes the long trips optional.

## Building rules *(agreed: never in Protocol sectors; everything else chosen to fit the game)*
- **Build anywhere except Protocol sectors.** Protocol ground rejects placement, and the UI says why (UI rule 4).
- **No claiming step. Power is your territory.** A structure only *works* when it's linked to a powered node you control.
  You can place a wall in the middle of nowhere, but a turret with no power is a sculpture. Territory emerges from your network instead of from a claim menu.
- **Building raises heat based on who's watching.** Building in the Null costs no heat. The creative district costs a little. The surveillance district costs a lot.
  Being seen building is how the Protocol notices you, which ties building to the wanted system.
- **Protocol sectors are still playable.** You can enter, hack nodes, and steal from them, but not build there. They're heist spaces, not real estate.

## District map *(agreed: Protocol at the center, far from spawn, hard to reach early)*
The Protocol core sits in the center, the districts ring it, and the Null is the outer edge. Moving inward means more danger and more reward, so the map itself is the difficulty curve.

```
                 ░░░░░░░░░░░░░░ THE NULL (outer ring, off-grid) ░░░░░░░░░░░░░░
             ░░                                                              ░░
           ░░     RUINS            SURVEILLANCE DISTRICT                       ░░
          ░░    (salvage,          (heat x3, patrols,          EXCHANGE          ░░
          ░░     lore)              reporting NPCs)            DISTRICT          ░░
          ░░                ┌───────────────────────┐          (trade, green)    ░░
          ░░                │   PROTOCOL SECTORS    │                            ░░
          ░░                │  ┌─────────────────┐  │                            ░░
          ░░   CREATIVE     │  │  CORE (layer 3) │  │                            ░░
          ░░   DISTRICT     │  └─────────────────┘  │                            ░░
          ░░  (social,      │  layers 1-2: heists   │                            ░░
          ░░   building)    └───────────────────────┘                            ░░
           ░░    ★ START (Null edge, near Creative + Ruins)                     ░░
             ░░                                                              ░░
                 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
```

| Zone | Build | Heat when seen | Power | Main activity | Danger |
|---|---|---|---|---|---|
| **The Null** | Yes | None | None (off-grid only) | Survive, scavenge, first base | Entropy, bugs, darkness |
| **Ruins** | Yes | Low | Broken old grid (repairable) | Salvage parts, find lore | Collapsing structures, bugs |
| **Creative district** | Yes | Low | Protocol grid (taxed) | Social NPCs, trading, building | Low |
| **Exchange district** | Yes | Medium | Protocol grid (taxed) | Vendors, markets, contracts | Theft, rivals |
| **Surveillance district** | Yes (heat ×3) | High | Protocol grid (taxed, watched) | Hacking targets, intel | Patrols, informant NPCs |
| **Protocol sectors (layers 1–3)** | **No** | Very high | Protocol core | Heists, best parts, endgame | Security systems, enforcers |

**Start:** in a **corner of the Null**, the farthest point from the center (about 1,300 tiles, over 4 minutes on foot), with the Creative district and the Ruins as the nearest neighbors.

**Why the core is hard to reach early.** These are system gates, not story locks:
1. **Distance.** The spawn corner is the farthest point from the core.
2. **The Firewall ring.** An indestructible perimeter seals the Protocol sectors. Its gates only open to a **breach** capability, which the player assembles from parts found in the Ruins and the districts. It's a crafting goal, not a key handed over by a story beat.
3. **Heat on approach.** The districts nearest the core watch the hardest, so arriving underprepared draws enforcers.
4. **Layered sectors.** Each Protocol layer needs a stronger breach than the last.
