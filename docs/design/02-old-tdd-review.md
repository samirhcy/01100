# Review of the old TDD (Sections 1–5, v0.1)

The old Technical Design Document was written when the game was story-first (protagonist "Ash", Protocol 0110, The Metaphor).
**It is reference, not spec.** This file records what we keep, change, and scrap, and why.

Sections reviewed: 1 OS Node Interface (ONI), 2 Flux Economy & Token, 3 World State & Reputation, 4 NPC/AI Behavior, 5 UI/UX.

---

## The overall verdict

The engineering instincts are good. The game design has two structural problems.

1. **It specifies systems before proving the fun.** It's 74 pages of managers, signals, and penalty tiers, but no description of what the player does second to second in the world. Combat, base building, and abilities were all left "to be written during development". Those are the parts that make it a game.
2. **The fun lives in a menu.** The ONI handles crafting, upgrading, base management, investigation, security, and combat prep. It is full-screen and it pauses game time. That makes the world a corridor between visits to a desktop. For a top-down sandbox/survival/action game, the core verbs have to happen *in the world*.

On top of that, almost every system exists to apply **pressure**: a tax timer, debt tiers, a lockdown, a reputation surcharge, and Awareness that only ever goes up. There are five negative meters and very few positive power fantasies. That's a recipe for a game that feels like a job.

---

## Section by section

### 1. OS Node Interface: keep the soul, change the body
**Keep**
- The governing principle: *"The moment a player thinks 'I need to know how to code', the system has failed. The moment they think 'I need to figure out what this thing needs', it's working."* This is the best line in all five documents, and it should be the game's design rule.
- Dependencies are explicit and visible: a support module disconnecting disables its parent, every node has a requirements checklist, and a plain-language "troubleshoot" readout says what's wrong.
- Engineering: persistent IDs, connections stored by ID, graph traversal instead of per-node polling, a view that only reads the model, and a version-tagged save schema.

**Change**
- **One graph, not two.** The ONI canvas and the in-world network are the same idea. Make the in-world network *the* graph, and make the ONI a **view** of it (the network overlay / holotable). Then wiring a turret to a power node, and seeing why it's offline, happens in the world. The overlay is for planning and diagnosing, and it should not stop time.
- **Collapse the 7 node categories into 4:**
  - **Cores**: permanent, part of the base.
  - **Modules**: they do things.
  - **Mods**: they plug into a module.
  - **Data**: lore and notes.
  "Found" and "Custom" are *where an item came from*, not categories. Annotations are just a notes feature.

**Scrap:** the Chronicle Core as a system pillar (keep a lighter lore-web feature), story-triggered canvas wipes, and the Godot-specific flags.

### 2. Flux & Token: keep the theme, scrap the timer
**Keep**
- The theme: *the system you fight is also the system keeping the lights on.* It's the strongest idea in the TDD.
- **Upkeep that scales with what you've built.** The facility surcharge is exactly the growth-creates-pressure loop from the foundation draft.
- **Infrastructure mining:** stealing processing power from world structures is a great verb.
- Engineering: every balance change goes through one function (`add`/`deduct`), every number lives in an editable balance config, and a pausable game clock.

**Scrap**
- **The timed physical payment.** Walking to one structure every 10–15 game-minutes is a chore loop, and it is the thing players resent most in survival games.
- **Tax as a % of holdings.** It punishes saving and teaches players to always spend down first.
- **Debt tiers that lock content.** This is a death spiral: less access means less earning, which means more debt.
- **Lockdown "time-based" resolution.** The doc says the punishment is *"time and boredom"*. Boredom should never be a designed outcome.

**Replace with a choice**
**Connect to the Protocol grid**: cheap, stable energy, but it's taxed (automatic upkeep) and the system can see you. Or **go off-grid**: it's free and private, but energy is scarce and you have to generate and defend it yourself. That's the same theme, but it's now a decision the player makes about who they want to be, rather than a bill.

### 3. World State & Reputation
**Keep**
- **Awareness as a heat system**, which fits the GTA influence directly. Separating *social* standing from *systemic* awareness is smart, and so is stealth hiding you from witnesses but not from the system.
- One action-event bus (`PlayerActionLogger`). Gameplay code reports *what happened*, and the economy/reputation systems decide what it means.

**Change**
- Awareness should **decay over time and stay regional**, like a wanted level, not be a one-way ratchet that ends in a scripted siege.
- A single global reputation is fine for the MVP. Later it should become per-district or per-faction standing, since the GDD's alliances and guilds need it.
- Don't let every system feed the tax bill. Rep surcharge on top of debt on top of holdings % is opaque, and players can't learn it.

**Scrap:** the siege at Awareness 100, story-locked zones, and zone visual degradation tied to narrative acts. Keep the visual idea, but drive it from systems, such as how much of a zone the player controls.

### 4. NPC / AI
**Keep**
- One NPC controller configured by behavior profiles (same idea as GTA's single simulation).
- Flag-gated dialogue stored as data, not code.
- **Regular NPCs as "environmental sentences"**: a district where everyone periodically faces a camera tells you more than any dialogue line.

**Scrap:** the named story cast and their phase scripts (Stranger, Flynn, Pager, Founders). Story characters being immune to player action contradicts a sandbox.

**Salvage Flynn's mechanic, not the character.** A companion who absorbs your death penalty, slowly degrades, and can be lost is a powerful *systemic* idea. As a buildable **backup / restore point** that enemies can target and destroy, it does the same emotional job without a script.

### 5. UI/UX
**Keep**
- Rules 1 (world always visible), 3 (nothing snaps), 4 (UI never lies, always says why), and 5 (less until playtesting proves otherwise).
- The **reboot sequence**: failure as "instance restored", not "game over". Excellent.
- Vignette as a state signal, with the intensity slider.
- The accessibility list, entire. It's launch-quality thinking.

**Change**
- **Rule 2 (only in-world language) conflicts with "beginner-friendly".** Teach the term next to its meaning until the player has learned it, e.g. `INTEGRITY` with a health icon. The "tech unwrapped" fantasy *is* translation, so the UI should show it.
- **"No health bar" / invisible rep and awareness feedback overcorrects.** In combat, players need readable state. The legacy prototype already had the better answer: **the light radius shrinks with integrity**. It's diegetic *and* readable. Pair it with segmented blocks on the HUD.

---

## What this answers from the foundation questions
| Question | Old docs say | Status |
|---|---|---|
| Multiplayer in first playable? | TDD is entirely single-player. GDD says multiplayer. | **Conflict, Sam's call.** Recommendation: single-player first, on the command architecture, so multiplayer stays possible. |
| Energy pressure gentle or tense? | Tense (timer, debt, lockdown). | Partly answered. Proposed: tension from *upkeep and the grid choice*, not a timer. Needs Sam's confirmation. |
| Hacking: typing, visual, or both? | TDD: connect nodes, explicitly "not programming". Legacy: typed terminal. | Proposed: visual/in-world by default, with the terminal as the power-user shortcut. Needs Sam's confirmation. |

## Story-writer note
The docs are plot-led: mechanics exist to deliver beats (a disappearance, a death, a siege), which forces systems to be rigid.
For a sandbox, story should come from three places:
1. **The premise**: a world that runs on the system you're fighting.
2. **Discovery**: encrypted files and hidden nodes you piece together.
3. **What emerges from play**: your base, your rivals, your heat.

A handwritten plot can come later as optional missions (which is what the GDD already says).

---

## Addendum: the earlier web-build plan (project notes)
An earlier attempt planned a web build from the TDD: Vite 5 + TypeScript, Canvas2D for both the world and the ONI, TS singletons mirroring Godot autoloads, a custom EventBus mirroring signals, Howler.js, an Express + JSON-DB server, localStorage, and Vitest. No React, no Phaser.

| Item | Verdict | Why |
|---|---|---|
| Vite + TS + Vitest | **Keep**, already set up in `game/` | Same choice, still right. |
| Balance values in one file | **Keep** | Same rule as the TDD's GameBalanceConfig. |
| All mutations through owner methods | **Keep** | It's the audit and invariant rule from the foundation. |
| Howler.js for audio | **Keep** (when audio lands) | Handles browser autoplay rules, sprites, and pooling, which fixes the legacy `new Audio()`-per-sound approach. |
| No React / no Phaser | **Keep** | The game needs a custom loop. DOM UI can stay plain or lightweight. |
| Canvas2D renderer | **Revisit**, see decision 005 | Simple, but no real lighting or bloom, and "sometimes 3D" would need a second renderer. Three.js with an orthographic camera covers both. |
| Singletons mirroring Godot autoloads | **Change** | Global singletons make tests, save/load, and future multiplayer harder (one hidden global state). Use one plain-data `World` state that systems receive and update. That serializes in one call and runs headless on a server. |
| "All systems communicate via EventBus only" | **Change** | Events everywhere make control flow untraceable. Use direct calls for queries and commands, and events only for *notifications* (UI, audio, achievements, the action logger). |
| Express + JSON DB server | **Defer** | Single-player doesn't need it. Real multiplayer needs a WebSocket authoritative server, not a REST + JSON file. Decide after the multiplayer call. |
| Phase order (economy → reputation → NPCs → ONI → UI → content) | **Reorder** | Builds the pressure systems before anything is fun. Proposed order: **move + light + collect → build & power network → enemies/combat → hacking → base upkeep/grid → NPCs & districts → missions/lore**. |
