# Forever raid BiS by spec

Best-in-slot gear for every DPS spec in WoW Forever, found by simulating gear sets with WoWSims Forever, plus what each raid drop is worth to each spec.

**Site:** https://physixtential.github.io/forever-raid-bis/

## Data for addons and tools

Everything the site shows is in one file, rebuilt with every update:

https://physixtential.github.io/forever-raid-bis/bis-data.json

- `builds`: each build's best set (item and enchant ids, sources, next-best items with DPS change and error, PvP upgrades, sim settings) and its DPS with error.
- `loot`: every raid drop with its DPS value to each build whose best set has it, and how far short the closest other builds are with it.
- `changes`: the change history.
- `about`: what every number means. `schema` goes up only when a field is renamed or removed.

This repo only holds the published files; they are generated, so changes made here directly are overwritten by the next update.
