# Decision log

Each entry: what was decided, why, and how expensive it is to change later.

## 001: New game lives in `game/`; legacy files are frozen
- **Why:** keeps the old build working as a reference while the new one is built, with no mixing of old and new code.
- **Cost to change:** low.

## 002: TypeScript + Vite + Canvas 2D *(proposed, confirm before building on it)*
- **Why:** it's the same web platform as the legacy game, so systems port across directly. TypeScript's type checker would have caught several legacy bugs, such as Chapter 2 saving Chapter 1's state through the wrong import. Vite gives instant reloads and a production build with no extra setup. A web build can ship on itch.io or the browser, and can later be wrapped (Tauri/Electron) for desktop and Steam.
- **Alternative considered:** a game engine (Godot/Unity). That's better for heavy content, physics, or 3D, but it means rewriting everything and a new language. Revisit if the design ends up needing what an engine provides.
- **Cost to change:** high once systems are built. This is the one to settle now.

## 003: Fixed-timestep simulation (`game/src/core/loop.ts`)
- **Why:** the legacy game moved everything per frame, so it ran about 2.4x faster on 144 Hz monitors. All movement and timers now use seconds, simulated in fixed 1/60 s steps.
- **Cost to change:** high. Every system builds on it.

## 004: Seeded RNG for anything procedural (`game/src/core/rng.ts`)
- **Why:** a world generated from a seed can be saved as "seed + player changes" instead of every tile, and generation bugs can be reproduced.
- **Cost to change:** medium.
