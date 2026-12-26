# Forever Raid BiS (published files)

- Every file in the root except `STATUS.md`, `CLAUDE.md` and `.github/` is generated on the PC and overwritten by its next publish. Do not edit those here.
- `raid/` is written by hand. Rules are in `raid/council.js` (no page code), the page is `raid/index.html`. Run `node --test raid/test/council.test.js` after any change.
- The raid page reads the root's `bis-data.json`; what each number means is in its `about` field. `schema` goes up only when a field is renamed or removed.
- Keep the main site's look: Cinzel headings, Source Sans 3, its colours, its class colours, 30 DPS as a full bar.
- Say plainly what is simulated, what is assumed and what is not known.

## Wrapping up

When the owner says "wrap up", and at the end of a longer stretch of work: bring `STATUS.md` up to date, commit and push to a branch.
Then update this project's record in the owner's private Claude artifact "Project hub", document `projects/raid-night`: `next`, `state`,
`updated` (the date) and one line in `log`. Say so if you cannot reach it.
