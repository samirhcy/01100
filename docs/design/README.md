# Design blueprint

The game's design is written here **before** it is coded, one layer at a time:

1. Core loop and pillars: what the player does minute to minute, session to session
2. World model: how the world is represented, generated, changed, and saved
3. Player and survival: stats, needs, death and respawn
4. Systems: terminal/hacking, crafting/building, combat, NPCs and factions, economy
5. Content: regions, enemies, missions

Each layer gets its own file once it's agreed. Code in `game/` follows these files.
If the code needs something these files don't cover, update the design first.
