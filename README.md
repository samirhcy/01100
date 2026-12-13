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
