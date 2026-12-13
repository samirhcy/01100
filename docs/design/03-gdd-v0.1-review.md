# Review of GDD v0.1 (the full 26-page questionnaire)

This is the story-first GDD (Ash Klenn, Protocol 0110, The Metaphor, Godot 4).
Per Sam: **reference, not spec.** The new direction is systems-first, with the story pushed below the surface.
This file records what survives the shift and why.

---

## 1. What carries forward unchanged
These answers don't depend on the plot, and they're strong.

| GDD answer | Why it survives |
|---|---|
| **Feel: Clever, Tense, Curious** (Q5) | This is the best filter in the doc. Every feature should make the player feel at least one of the three. |
| **USP: a node-based OS replaces crafting; "rewrite your environment"** (Q7) | Combined with Canvas of Kings' "draw intent → system fills it in", this *is* the identity. |
| **Comparables: Minecraft, Subnautica, Hacknet** (Q6) | **Subnautica is the key one.** Its story is almost entirely *discovered* (scans, logs, wrecks) while the game is about survival and building. It proves that "systems first, story underneath" works. |
| **Not a typing test; accessible visual interaction** (Q6, Hacknet differentiator) | Answers the hacking question: visual first. The terminal stays as an optional shortcut for power users. |
| **Modular construction art: Lego's part logic, not its look** (Q33) | Production-smart: variety from a parts library, and it matches procedural building (a Canvas-of-Kings-style auto-fill pulls from the same parts). |
| **Color = function and ownership** (Q34): red/blue Protocol, green economy, purple social, zone ground colors = jurisdiction, white = unassigned player, the Null in black/grey | Readable, systemic, and colorblind-safe when paired with line patterns (Q45). Crossing a color boundary = new rules. |
| **Signature sound: the node connection tone** (Q37) | Keep exactly as written. It should play the first time the player connects anything. |
| **Reactive generative ambient music** (Q36) | Keep the direction. Scope it as layered stems that cross-fade by zone and threat level. |
| **Open contiguous world with multiple player hubs and fast travel between them** (Q29) | Matches the network design: each hub is a node you own. |
| **Hardest thing = the node interface; teach with suggestions + valid-connection highlighting** (Q44) | Correct. "Complexity is player-generated" is the right rule. |
| **Accessibility answers** (Q45) | Keep. |
| **Technical risks 1–3** (Q39) | Still accurate. The "seeded rules, not pure randomness" mitigation for the Null is already in our core (`rng.ts`). |

## 2. Zones without the plot
The six zones are worth keeping because each one can be a **ruleset**, not just a backdrop:

| Zone | Systemic identity (proposal) |
|---|---|
| **The Null** | Off-grid. Nothing watches you, but entropy eats resources and light, and bugs roam. **The legacy prototype already *is* the Null:** black ground, grey grid, light as survival. |
| **The Ruins** | Salvage and discovery. Old-architecture parts, encrypted files, lore. Dangerous structurally, not socially. |
| **Creative district** | Trade, building, social life. Low heat, high opportunity. |
| **Surveillance district** | Heat rises fast, and inhabitants report you. Stealth and masking matter here. |
| **Protocol sectors** | Layered "heist" spaces: the best loot and the highest heat. Each layer is a different security puzzle. |

## 3. What changes, and why

**The theme becomes a mechanic, not a plot.**
The GDD's theme question (Q19), *"If you free people from a cage they've chosen to love, are you their liberator or their next captor?"*, is excellent, and it can be **played** instead of told.
If you cut a district off the Protocol grid, it becomes free and unwatched, but also darker and less powered. Some residents thank you; some resent you.
That's the GDD's own appendix advice (A.7, "mechanical metaphor") applied to its own theme. It's the same choice as the grid vs. off-grid proposal in the TDD review.

**Difficulty from systems, not story.** Q25 scales difficulty "through story progression". In a sandbox, it should scale with **what you've built and how much heat you've drawn**.

**No scripted base wipe.** The Darkest Moment (Q17) erases everything the player built.
In survival/building games, losing a base you didn't cause is the top rage-quit moment.
If bases can fall, it has to come from systems the player could have defended against: upkeep, heat, attack waves.

**Named characters can't be untouchable** (Constraint B). It contradicts a sandbox. Instead, keep the story cast in the lore layer, or make them out of reach for systemic reasons (they live in sectors you can't enter yet).

**Rebuild the first 5 minutes around the USP, not dialogue** (Q41). The current plan is a two-minute conversation and a guided walk.
Gamers decide in about 60 seconds. Proposal:
1. Wake up in the dark (the Null).
2. Your own light is the only source.
3. Find a dead node and connect it. **The signature tone plays.**
4. The area lights up in the color of the thing you just powered.

That teaches the core verb, the look, and the sound in under two minutes, with no words.

**Rebuild the MVP around the same tests, with new content** (Q40). The GDD's slice was meant to test three things: *movement feel, node-interface usability, and the pressure loop.* That's exactly right, so keep the purpose.
Swap the content: one district edge + a strip of the Null, movement and light, gather one resource, place and wire 3 structure types, one upkeep/pressure loop, and one enemy type that attacks links. Drop the Stranger and the inciting incident.

**Target audience.** "16+ and tech enthusiast" conflicts with "non-tech-player-friendly". The new pitch is *everyone, and tech people get the jokes.*

**Engine and dates.** Godot 4 → our browser stack (decision 002). The prototype dates (Mar–Apr 2026) have passed.

## 4. The story itself: writer's notes
- **Strong:** the antagonist believes they're right (Q12). Want and need are distinct (Q11). The theme is a real question. The transformation happens *through player actions* (manipulation and combat the player performs), not cutscenes. That's the most sophisticated idea in the doc.
- **Weak spots:**
  - "The only awake mind among sleepers" is very familiar (The Matrix).
  - The mentors-were-manipulating-you twist (the Founders) is a common reveal. It can still land, but only with heavy foreshadowing.
  - Three of the four big beats are *losses inflicted by script*: the Stranger vanishes, the siege, Flynn dies. They are things that happen *to* the player.
  The GDD's own PLAYER note says it best: *"If the story happens TO me but not THROUGH me, I'll forget it."*
- **Recommendation:** archive the story as a **world bible** (the iceberg, per the GDD's own "write the history, then bury it"). Ship systems first, with the story surfacing through Ruins lore, encrypted files, district behavior, and optional authored missions later. Nothing is thrown away; it moves underwater.

## 5. Questions this resolves
| Question | Answer from this doc |
|---|---|
| Hacking: typing or visual? | **Visual first** (Q6). The terminal is an optional shortcut. |
| Energy pressure: gentle or tense? | **Tense, but slow-burn**: "not immediately fatal… consequences arrive later" (Q24). The pressure comes from upkeep and grid choice (TDD review), not a timer. |
| Multiplayer? | This GDD is single-protagonist and single-player. GDD 0.0.1 said multiplayer. Two of three docs point to single-player. **Still needs Sam's confirmation.** |
