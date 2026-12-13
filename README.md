# 0110

A top-down game that mixes open-world sandbox, survival, and action with tech/hacking systems.

## Repository layout

| Path | What it is | Status |
|---|---|---|
| `game/` | **The new game.** All new work happens here. | Active |
| `docs/` | Review of the old build, decision log, design blueprints | Active |
| `index.html`, `tutorial.html`, `game.html`, `code84.html`, `src/`, `src_ch2/`, `assets/` | The original chapter-based build | **Legacy: reference only, do not edit** |

The legacy files stay untouched until each piece has been replaced or ported into `game/`.
After that they will be removed in one dedicated commit.

## Running the new game

```bash
cd game
npm install
npm run dev        # local dev server with hot reload
npm test           # unit tests
npm run build      # typecheck + production build into game/dist
```

Add `?new` to the URL to start a fresh world instead of loading your save.

### Controls
| Key | Action |
|---|---|
| WASD / arrows | Move |
| E | Reboot a dormant node (your first power source) |
| 1 / 2 / 3 | Build mode: generator / relay / lamp (press again or right-click to cancel) |
| Left click | Place (build mode) · select a node · click a second node to link or unlink |
| Space | Purge: an energy pulse that kills nearby malware |
| X | Decompile your structure under the cursor (50% refund) |
| Mouse wheel | Zoom |
| Ctrl+S | Save (it also autosaves every 30 s and after each build) |
| H | Hide/show the help bar |

### Code map (`game/src`)
| Folder | Responsibility |
|---|---|
| `config/balance.ts` | Every tunable number. Gameplay code reads from here. |
| `core/` | Fixed-timestep loop, seeded RNG and hashing, input |
| `sim/` | The game itself as plain data: world and chunks, generation, network/power, commands, player, step, save format. No rendering or DOM. |
| `render/` | Three.js top-down renderer: chunk meshes, network, lighting. Read-only. |
| `ui/` | DOM HUD |
| `platform/` | Browser specifics: IndexedDB saves, Web Audio |

## Running the legacy build (for reference)

It uses ES modules, so it has to be served over HTTP; opening the file directly won't work:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/index.html.

## Docs

- [`docs/legacy-review.md`](docs/legacy-review.md): full review of the old build (code, features, game design, language).
- [`docs/decisions.md`](docs/decisions.md): log of technical and design decisions, with the reason for each.
- [`docs/design/`](docs/design/): the game's design blueprint, built up one layer at a time.
