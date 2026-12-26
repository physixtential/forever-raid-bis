---
name: Forever Raid BiS
summary: Simulated best gear and raid loot values for every DPS spec, now with a loot helper for your own raid
state: live, raid night page waiting on a branch
updated: 2026-12-26
next: Merge claude/next-2027 so raid/ goes live next to the site
live: https://physixtential.github.io/forever-raid-bis/
page: https://claude.ai/artifact/6gAVvcJSNfyGaxgAJ5VgM9
---
# Status

**Where it stands.** The main site is live and is rebuilt on the PC (`WoWForeverTools\wowsims`). New on this branch: `raid/`, a loot helper that uses the same data with your own roster. Nothing the PC generates was changed.

**Next**

1. Merge this branch. Until then the page can be used at https://claude.ai/artifact/6gAVvcJSNfyGaxgAJ5VgM9 (private, prices from a saved snapshot). After the merge it is at https://physixtential.github.io/forever-raid-bis/raid/.
2. Check that the PC's publish step leaves the `raid/` folder alone. The README says files here are overwritten; whether other folders are deleted is not known from here.
3. Add a "Raid night" link to the site's top bar, in the generator on the PC.

**Not done.** Drop rates are not in the data, so the boss ranking treats every drop as equally likely. Tanks and healers have no numbers because only damage is simulated.

**Resume with Claude.** Open this repository in Claude Code and say: "Read STATUS.md and carry on with the next step." For the simulations themselves, open `WoWForeverTools\wowsims` on the PC instead.

## Log

- 2026-12-26: the PC's sets of 25 December (Survival, weaving, Fire, Arms) and that evening's prices brought in. All tests pass on them, and GitHub now runs them after every publish.
- 2026-12-25: raid night page: loot, bosses, buy, roster. Works for every spec before a roster is added. 12 tests on the published data; the whole page driven in Chromium at 390, 720 and 1200 px.
