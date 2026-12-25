# Raid night

A loot helper beside the main site. Open `raid/` on the site once this branch is merged, or run `python3 -m http.server` in the repository's folder and open http://localhost:8000/raid/.

- **Loot:** tap what dropped and see who in your roster gains most, who already has it and who has won what.
- **Bosses:** which boss is worth most to your roster, and what is still needed from it.
- **Buy:** best and near-best pieces on the auction house now, for the raiders who still need them.
- **Roster:** paste names and specs. Everything stays in the browser; a code moves it to another device.

It reads `../bis-data.json`, `../iconidx.json`, `../tips.json` and the two pictures, so it follows every update of the main site by itself. Prices come live from the `wowforever-tsm-public` data branch, with `prices.json` as a fallback (`python3 raid/prices.py`).

Without a roster it ranks every spec, so it is useful before anyone is added.

Tests: `node --test raid/test/council.test.js` for the rules; `raid/test/page.check.js` drives the whole page in a browser (how to run it is in its first lines).

The files in the repository's root are generated on the PC and overwritten. Nothing in `raid/` is.
