# Decision log

Each entry: what was decided, why, and how expensive it is to change later.

## 001: New game lives in `game/`; legacy files are frozen
- **Why:** keeps the old build working as a reference while the new one is built, with no mixing of old and new code.
- **Cost to change:** low.

## 002: TypeScript + Vite, browser-first, desktop wrapper later *(confirmed by Sam)*
- **Why:** it's the same web platform as the legacy game, so systems port across directly. TypeScript's type checker would have caught several legacy bugs, such as Chapter 2 saving Chapter 1's state through the wrong import. Vite gives instant reloads and a production build with no extra setup. A web build can ship on itch.io or the browser, and can later be wrapped (Tauri/Electron) for desktop and Steam.
- **Alternative considered:** Godot/Unity (the GDD draft listed Unity). Rejected: Sam wants a browser-first custom engine built around the game's needs.
- **Cost to change:** high once systems are built. This is the one to settle now.

## 003: Fixed-timestep simulation (`game/src/core/loop.ts`)
- **Why:** the legacy game moved everything per frame, so it ran about 2.4x faster on 144 Hz monitors. All movement and timers now use seconds, simulated in fixed 1/60 s steps.
- **Cost to change:** high. Every system builds on it.

## 004: Seeded RNG for anything procedural (`game/src/core/rng.ts`)
- **Why:** a world generated from a seed can be saved as "seed + player changes" instead of every tile, and generation bugs can be reproduced.
- **Cost to change:** medium.

## 005: Three.js (orthographic top-down) as the single renderer *(proposed, see design/01-foundation.md)*
- **Why:** the geometric neon style needs no sprite art. It gets real lighting and bloom for the darkness theme, and the camera can tilt or switch to perspective for 3D moments without a second rendering pipeline. Replaces the Canvas 2D starter scene.
- **Cost to change:** high once rendering code exists.

## 006: Simulation separate from rendering; players act through commands *(proposed)*
- **Why:** it keeps multiplayer, replays, undo, terminal-driven actions, and multiple views (2D/3D) possible without rewrites.
- **Cost to change:** very high. Everything is built on it.

## 007: Feel pillars: Clever, Tense, Curious *(carried from GDD v0.1)*
- **Why:** every feature must make the player feel at least one of these. It's the main filter for scope decisions.
- **Cost to change:** low in code, high in design direction.

## 008: Hacking is visual-first; the terminal is an optional shortcut *(carried from GDD v0.1 Q6)*
- **Why:** "not a typing test" keeps it beginner-friendly. Typed commands stay for power users and speed.

## 009: Story is archived as a world bible; the game ships systems-first *(proposed, see design/03-gdd-v0.1-review.md)*
- **Why:** Sam wants a playable, systems-driven identity. Story surfaces through discovery (Subnautica model), not scripted beats.

## 010: Single-player first; identity locked *(confirmed by Sam)*
- Single-player now, with the command architecture (006) so multiplayer stays possible.
- Story is archived as a world bible (009 confirmed).
- Identity: *the world is a computer you can open up and rewire.*

## 011: World size and building rules *(confirmed by Sam / chosen to fit)*
- World is 2,048 × 2,048 tiles (64 × 64 chunks), about a 7-minute walk at 5 tiles/s.
- No building in Protocol sectors. Everywhere else is allowed, and **power is territory**: structures only work when linked to a node you power. Being seen building raises heat, scaled by the district.

## 012: Concentric layout; spawn in a Null corner; the core is gated by systems *(confirmed by Sam)*
- The Protocol core is at the center, the districts ring it, and the Null is the outer edge. Spawn is a Null corner (the farthest point from the core).
- Early access to the core is blocked by distance, the Firewall ring (needs a crafted breach), heat, and layered sectors. No story locks.
- The "MVP" label is retired. Everything built from here is the real game, at production quality.

## 013: First enemy: packet-eaters that attack links *(confirmed by Sam)*
- Spec: `design/05-malware.md`. Light is defense, purge spends energy, and spawns scale with network size.
- Eaters are transient and not saved. Simulation randomness comes from a seeded `Rng` on the world.
