# Handoff for Codex

Written 2026-11-28 at the end of a long session with another AI assistant. The
person you are working for is the deck owner and project owner. Read this file,
`AGENTS.md`, `docs/review-rules.md` and `docs/game-types-plan.md` before
changing anything.

## State of the repo

- Work branch: `ccr-eab4f4db-n6xi68`, pushed to `origin`. It is about 400
  commits ahead of `main`. **No pull request is open.** The owner has not
  asked for one. Do not open one unless asked.
- **Production has not been touched by any of this work.** The live site
  (https://jorbox.haseebshah.workers.dev) still shows the original cards.
  Nothing reaches it until this branch is merged into `main` (CI then applies
  migrations and deploys) and the owner runs the reseed workflow.
- Verification at handoff: `npm test` 58 pass, `npm run lint`,
  `npm run format:check` and `npm run build` clean. The UI suite
  (`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/opt/pw-browsers/chromium npm run test:ui`)
  passed 39/39 after the Tareekhi change; it was not rerun after the last docs
  and script commits (they do not touch the app).
- The seed is **24,093 cards** across 16 games.

## What the app is

React 19 + Vite front end, Cloudflare Worker, D1 database. Production data
lives in D1, not in the CSVs. See `AGENTS.md` for the structure and the
invariants (read the invariants before touching the Worker). The CSVs under
`data/seed/` and `worker/seed.sql` are only the starting seed.

## What was done this session

1. **A long adversarial review of every deck** (about 175 rounds, 110 to 284).
   Each round took three decks, 100 cards each (200 for Haiwani Pattay): one
   agent proposed edits, additions and removals, another challenged them, a
   judge decided. Results are in `data/review/gameN.json`. Every card has an
   `action` of `keep`, `edit`, `remove` or `add`, its `original` text, and a
   `note`. The review finished a full pass of all 16 decks. Each lap skips the
   last 29 or fewer cards of a deck when fewer than 30 remained, so a few tail
   cards were never reviewed.
2. **Main must mirror Charades.** Main (game1) is hints-only: the word list is
   exactly Charades' word list (same Name and Category), and only the
   Description (hint) is edited. When Charades gains, loses or renames a word,
   do the same in Main. Check with `npm run check:main-sync`.
3. **Karobari** (game11) now has categories turned on; every card's category
   is its Problem or Customer type (the name still holds it too).
4. **Tareekhi** (game15) now hides each card's position or value until the
   player taps Reveal answer (`reveal_description`, set by seed and by
   migration `0008_tareekhi_reveal.sql`). 57 categories whose order is common
   knowledge (iPhone models, byte sizes, alphabets, everyday steps and so on)
   were removed, 396 cards. They are marked `remove`, not deleted.
5. **Restores.** The owner does not want cards removed for being crude,
   violent or sensitive. 228 of 311 such removals were restored. Rules in
   `docs/review-rules.md`.
6. **Guarded reseed workflow** (`.github/workflows/reseed.yml`,
   `scripts/reseed.js`, `scripts/reseed-guard.js`). Manual, `main` only, needs
   the word `RESEED`. It refuses if any votes, suggestions, admin-added cards
   or edited seed cards exist. `AGENTS.md` was updated to allow only this
   reseed. It has been tested only against a local D1, never against
   production.
7. **Docs and tooling added at the end:** `docs/game-types-plan.md` (proposal
   below), `docs/review-rules.md`, `scripts/build-seed-from-review.js`
   (`npm run db:build-seed`), `scripts/check-main-sync.js`.

## How seed data is built

`data/review/gameN.json` is the source of the seed. To change a card, edit its
entry there (set `action`), then run:

```
npm run db:build-seed        # review JSON -> data/seed/data/*.csv -> worker/seed.sql
npm test                     # tests/csv.test.js pins the total card count
```

After a content change, update by hand:

- the total in `tests/csv.test.js` (`assert.equal(count, N)`; the failing test
  tells you N),
- in `tests/ui/qa.test.js`, the Haiwani Pattay tile count (`hasText: 'N cards'`)
  and the Trivia position (`'1 / N'`). The UI suite is what catches a stale
  value, so run it after content changes.

The old tooling that ran the review rounds (the multi-agent workflow script,
round-robin slice picker, and apply script) lived outside the repo in a
scratch folder and was lost when the environment rebuilt. It is not needed to
use the data. If you want another review pass, recreate it from the description
in section 1: slice a deck into 100-card windows, run propose, challenge and
judge passes against `docs/review-rules.md`, apply accepted changes to the
review JSON (skip an add that duplicates a live card), rebuild, test, commit.

## Preferences from the owner

- Reports should be short and plain: what changed, test results, what is
  pending. Say what you did not verify.
- Do not open pull requests, and do not push to any branch but the work
  branch, unless asked.
- The owner swears casually and wants direct action, not caution. Do not
  moralise about card content; follow `docs/review-rules.md`.
- Keep the dark glass UI, colours and Outfit/Inter fonts (`AGENTS.md`).

## Open questions the owner has not answered

From `docs/game-types-plan.md` (a proposal to give each game a typed card
shape instead of text-pattern guessing; nothing built):

1. Jasoosi Club mixes five round types in one deck. Split it into two kinds, or
   two games?
2. Haiwani Pattay has 36 packs. Keep them as categories, or make them packs
   players can switch on and off?
3. Tareekhi: should the app check a player's guess, or only flip the card as it
   does now?
4. Do the typed-kinds work before or after the production reseed? The previous
   assistant recommended after.

## Suggested next steps, in order

1. Ask the owner whether to open a pull request into `main`.
2. After it is merged and deployed, the owner runs "Reseed production" from the
   Actions tab. Confirm `CLOUDFLARE_API_TOKEN` (secret) and optionally
   `CLOUDFLARE_ACCOUNT_ID` (variable) exist.
3. Get answers to the four questions, then start phase 1 of the plan (small:
   add `games.kind`, render by kind).
4. Other improvements suggested to the owner: stop pinning card counts in
   tests; stop committing the generated `worker/seed.sql` (the repo history is
   about 390 MB, mostly from re-committing it); split `worker/index.js`,
   `CardManager.jsx`, `App.jsx` and `index.css`; add types; check whether big
   decks (Haiwani Pattay, about 6,400 cards) load in pages; add a staging D1
   and scheduled backups.

## Things to watch

- A card with `action: "remove"` but no `original` is a card added by the
  review and later dropped. It is safe to ignore.
- Production card ids match seed ids (`gameN-M`). New cards added by the
  review have no id until seeded.
