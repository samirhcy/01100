# Legacy Build Review

This reviews the original chapter-based build: `index.html`, `tutorial.html`, `game.html`, `code84.html`, `src/`, `src_ch2/`, and `assets/`.
I read every file. The two critical bugs below were confirmed by running the game in a headless browser.

---

## 1. What the game is today

A dark, top-down, endless grid. The player is a glowing dot whose light is the only way to see.
You collect **data fragments** (the currency) and spend them in a **typed terminal** on commands: light, scan, weapons, cloak, shield, speed, repair.
Once combat is unlocked, the world fills with walls and enemy "anomalies". You switch between a **Roaming** profile and a **Combat** profile, survive, and reach a Safe Haven.

| Part | File(s) | What it does |
|---|---|---|
| Main menu | `index.html` | Title, flashlight-grid cursor effect, music toggle, Continue/Start, token "paywall" for Chapter 2 |
| Chapter 0: tutorial | `tutorial.html` + `src/index_main.js` | Intro cinematic, story screen, beacon, then the HUD unlocks piece by piece and the terminal is introduced; enter a portal to finish |
| Chapter 1: main game | `game.html` + `src/` | Procedural chunks, fragments, terminal shop, combat unlock, 3 objective phases, Safe Haven win |
| Chapter 2 | `code84.html` + `src_ch2/` | Gated arena, lockdown, relics, the **Aether Lens** (3D first-person scanner via Three.js) and an in-game OS (files, reader, workbench) with decryptable files |

### Core gameplay loop (Chapter 1)
```
explore in the dark ─► collect data (+10 MB each)
        ▲                     │
        │                     ▼
  kill enemies (+50 MB) ◄─ spend data in the terminal
        │                (light, scan, weapon, shield, cloak…)
        ▼
  more kills ─► harder enemies ─► survive ─► Safe Haven
```

---

## 2. Strengths (keep these)

**Game design**
- **The terminal is the identity.** Typing commands to get powers, and binding them to hotkeys with `/bind`, is a distinctive mechanic and the best fit for the "tech" direction. Time slowing to 10% while the terminal is open is a smart touch.
- **One currency, real tension.** Data pays for bullets (2 MB per shot), upgrades, *and* abilities. Shooting costs you your future upgrades, which creates real decisions.
- **Light as vision and progression.** The light radius shrinks as health drops, so damage literally makes the world darker. Strong survival-horror feel for very little code.
- **Roam/Combat profiles.** Moving slower in combat mode, plus the whole UI recoloring, is clear player feedback.
- **The tutorial teaches by unlocking the HUD piece by piece.** This is good onboarding.
- **The Aether Lens + in-game OS.** Files, reading, decrypting, and editing notes inside the game is the seed of a real hacking/tech system.

**Code / presentation**
- **Consistent visual identity:** neon cyan on black, monospace font, glow, terminal aesthetic. It looks intentional.
- **Full gamepad support:** dead zones, aim assist (snaps aim to enemies), D-pad menu navigation, and a controller-friendly terminal (cycle commands, bind with X/Square). Most hobby projects skip this.
- **Chapter 1 has a modular structure.** It's split into `entities/`, `systems/`, `ui/`, plus `config.js`, `state.js`, and `commands.js`. Commands are data (`CommandBank`), which is the right pattern.
- **Data-driven objectives:** each task is `{ text, check() }`, which is easy to extend.
- **Enemy AI has a state machine:** wander, chase, and an "omniscient" escalation, plus separation so enemies don't stack.

---

## 3. Bugs (confirmed or certain from the code)

**Critical**
1. **Loading a checkpoint gives a black screen.** In `src/main.js`, the load path skips `Cinematics.playIntro()`, which is the only thing that hides `#cinematic-overlay` and shows the HUD. Verified in a browser: overlay opacity stays `1` and the UI layer is never activated. `TerminalSystem.init()` also never runs, so the hotbar is empty.
2. **Chapter 2 objectives never progress.** The Chapter 2 main loop never calls `ObjectiveSystem.update()`. `World.initCh2` also writes to the objective DOM directly, bypassing that system.
3. **Chapter 2 "Save" saves Chapter 1.** `src_ch2/Objective.js` imports `src/systems/Save.js`, which imports Chapter 1's `State`. Saving in Chapter 2 writes a default Chapter 1 checkpoint.
4. **Chapter 2 is unreachable after the first time.** `Menu.start()` sends any chapter ≥ 1 to `game.html` (Chapter 1). The only way into `code84.html` is the moment you submit a token.
5. **The game speed depends on the monitor's refresh rate.** All movement, cooldowns, and timers count frames, so at 144 Hz everything runs about 2.4x faster.

**Major**
6. **Memory leak in the Aether Lens.** It creates new Three.js meshes, materials, and geometries every frame and never disposes them.
7. **Unbounded growth.** Walls and fragments from every visited chunk stay in arrays forever. Every enemy raycasts against all walls every frame, and enemies also check every other enemy (O(n²)), so the game gets slower the longer you play.
8. **Speed upgrades edit the shared `Config`.** They aren't saved, but `speedLevel` is. After loading you lose the speed but can't buy it again.
9. **The win triggers ~120 times.** Once the Safe Haven timer passes 180 frames, a new `setTimeout(saveAndExit)` is queued every frame.
10. **Wrong tokens show no error.** `TokenSystem.submit` has no `else` branch.
11. **Phase restore on load is wrong.** `killCount > 0` jumps straight to phase 2, even if phase 1 isn't done.
12. **Chapter 2 relics after the first aren't in the 3D view.** The Lens scene is built once.
13. **Every later relic re-grants the Lens** and repeats "AETHER LENS ACQUIRED".

**Minor**
- `UISystem.update()` and the minimap run twice per frame, and the HUD rewrites DOM text every frame.
- `rayCast` is an AABB overlap test, not a real line test, so enemies are blinded too easily.
- Fragments are culled on X only. The minimap draws structures that are off its circle.
- Typo "The Viod". There are three conflicting version strings (Build 1.11.2, Version 1.01, v1.0.4).

**Missing files referenced by code:** `assets/logo.png`, `assets/term_success.mp3`, `assets/profile.mp3`, `story.html`, and SFX key `input_switch`.
**Unused assets (~11.8 MB):** `bgm.mp3`, `bgm2.mp3`, `log.mp3`, `log2.mp3`.

---

## 4. Weaknesses as a game (vs. the sandbox / survival / open-world / action-RPG goal)

| Pillar | Where it stands |
|---|---|
| **Sandbox** (Minecraft) | Missing. You can't place, break, mine, or build anything. Walls are random rectangles. |
| **Survival** | Thin. Health is the only need. No hunger/energy/power equivalent, no day/night cycle, no persistent base. |
| **Open world** (GTA) | Endless, but empty and identical everywhere. No regions, landmarks, NPCs, vehicles, or reason to travel somewhere specific. |
| **Action** | Basic. One enemy type, one weapon, no dodge/dash, little hit feedback (no particles, knockback, or enemy HP bars). |
| **RPG / progression** | The terminal shop is an upgrade tree, but it's flat. No skills, gear, or character growth beyond a few stat bumps. |
| **Tech identity** | Strongest pillar. The terminal, scripts, decryption, and the Lens OS are the hook. Right now, though, scripts do nothing when "injected", and commands are a shop menu you type into. |

Other game-feel issues:
- **Death sends you to the main menu** with no death screen or explanation.
- **Difficulty spikes** at 15 kills (enemies become omniscient) and at 20 (spawn chance goes up 8x).
- **The tutorial forces a 20-second story read** before you can play.
- **No settings:** volume, keybinds, accessibility.

---

## 5. Language & technology analysis

| | |
|---|---|
| **Languages** | JavaScript (ES2020+ modules), HTML5, CSS3 |
| **Size** | ~4,300 lines of JS, ~2,060 lines of HTML/CSS (CSS is inline in each HTML file) |
| **Rendering** | Canvas 2D (main view + minimap). Three.js r128 for the Lens, loaded from a CDN. |
| **Browser APIs** | `requestAnimationFrame`, Gamepad API, `HTMLAudioElement`, `localStorage`, Fullscreen API |
| **Tooling** | None: no package manager, bundler, type checker, linter, or tests. Needs an HTTP server to run. |

Observations:
- **Massive duplication.** `src_ch2/` copies Input (~95% identical), Terminal, HUD, Objective, Player, and Render instead of sharing them. `tutorial` re-implements everything a third time in one file. The ~600-line HUD CSS block is pasted into three HTML files.
- **Global mutable singletons.** Every module reads and writes one big `State` object, and `Config` (meant to be constants) gets edited at runtime. This is why Chapter 2 silently used the wrong `State`.
- **Logic, DOM, and rendering are mixed.** Game logic writes `innerHTML`, systems call `document.getElementById` every frame, and HTML `onclick` attributes depend on `window.*` globals.
- **Timers via `setTimeout`.** Narrative beats and phase changes run on wall-clock timeouts that keep running while paused.
- **"Encryption" in saves is Base64.** That's fine for a single-player game, but it isn't encryption, so it shouldn't be named that.
- **The token paywall is client-side only.** The list of valid tokens is a public Google Sheet linked in the code, and setting one `localStorage` key bypasses it. If the game is ever sold, purchase checks need a store (itch.io / Steam) or a server.
- **Runtime CDN dependency.** Chapter 2 breaks offline, or wherever cdnjs is blocked.

Overall: readable and well-commented, with good instincts about structure (config, state, data-driven commands). It hit the limits of a no-tooling, global-state setup as soon as a second chapter was added.

---

## 6. Keep / Rework / Scrap

**Keep (port into the new build)**
- Terminal-as-gameplay: commands, `/bind`, hotbar, time-slow while typing
- Data as a single currency with real trade-offs
- Light radius as vision, tied to health
- Roam/Combat profiles
- Gamepad support (including aim assist)
- Visual identity (palette, font, glow, terminal UI), objective panel, dialogue bubble
- Enemy state machine idea (wander, chase, escalate)
- Sound effects and music in `assets/` (keep the ones that are used)

**Rework**
- Terminal commands: from a typed shop into real verbs that act on the world (hack, scan, build, control)
- The Aether Lens: keep the in-game OS (files, decrypt, scripts) as the inventory/hacking hub; drop the per-frame 3D view or rebuild it efficiently
- Procedural world: seeded, tile-based, with regions instead of random rectangles
- Saving: save the whole world and player properly, versioned, in one place
- Objectives: a mission system instead of hard-coded phases

**Scrap (per your call to drop story/chapters)**
- Chapter structure, story overlays, intro story text, "Read Archives" link
- Token paywall / Google Sheet check, chapter routing in the menu
- Duplicated Chapter 2 and tutorial code
- Frame-based timing, `setTimeout`-driven gameplay, `Config` mutation, global `window.*` wiring
- Missing-file references and unused assets
