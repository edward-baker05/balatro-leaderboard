# Balatro RL Leaderboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static GitHub Pages leaderboard ranking Balatro RL projects per deck × stake, with win rate and mean ante tabs, fed by a hand-edited JSON file.

**Architecture:** Pure ES modules shared between browser and Node: `lib/catalog.js` (deck/stake lists), `lib/rank.js` (ranking + formatting), `lib/validate.js` (data checks). `app.js` renders the grid and board views from `data/results.json` using hash routing. A Node CLI and GitHub Action run the validator.

**Tech Stack:** HTML, CSS, vanilla JS (ES modules), Node 20+ built-in `node:test` (no npm dependencies).

**Spec:** `docs/superpowers/specs/2026-11-27-leaderboard-design.md`

## Global Constraints

- No build step; no npm dependencies; site must work served as static files from repo root.
- Decks (in order, slug = lowercase): Red, Blue, Yellow, Green, Black, Magic, Nebula, Ghost, Abandoned, Checkered, Zodiac, Painted, Anaglyph, Plasma, Erratic.
- Stakes (in order): White, Red, Green, Black, Blue, Purple, Orange, Gold.
- Metrics: `win_rate` (0–1, shown as percent, 1 decimal) and `mean_ante` (> 0, shown with 2 decimals). Each optional per result.
- Required result fields: `project`, `deck`, `stake`, `runs`, `game_version`, `date` (YYYY-MM-DD).
- Ranking: score desc → runs desc → date asc → project name asc.
- Commit messages: brief shorthand, ≤3 sentences, **no Co-Authored-By, no tool/session trailers** (user's global rule).
- Visual direction: must not look like a generic AI-generated site (see spec "Visual direction").

## Review Focus

1. Empty `results` array → grid renders all 120 cells as empty, no errors.
2. Hash pointing at unknown metric/deck/stake (`#foo/x/y`) → falls back to grid for default metric.
3. Result with only one metric → appears on that tab only; a cell whose results lack the current metric counts as empty.
4. Project without `url` → name rendered as plain text, not a broken link.
5. Malformed JSON or fetch failure → visible plain error message on the page, not a blank screen.

---

### Task 1: Repo, catalog, and ranking logic

**Files:**
- Create: `lib/catalog.js`, `lib/rank.js`, `test/rank.test.js`, `.gitignore`

**Interfaces:**
- Produces:
  - `DECKS: {id: string, name: string}[]`, `STAKES: {id, name}[]`, `METRICS: {id: 'win_rate'|'mean_ante', name: string}[]` from `lib/catalog.js`
  - `rankBoard(data, metric, deck, stake) -> {rank: number, project: Project, result: Result, score: number}[]`
  - `cellSummary(data, metric, deck, stake) -> {count: number, top: number|null}`
  - `formatScore(metric, value) -> string` (`win_rate` 0.124 → `"12.4%"`, `mean_ante` 5.8 → `"5.80"`)

- [ ] **Step 1:** `git init` in `balatro-leaderboard`, add `.gitignore` (`node_modules/`, `.DS_Store`).
- [ ] **Step 2: Write failing tests** in `test/rank.test.js` using `node:test` + `node:assert/strict`:
  - `catalog has 15 decks and 8 stakes in game order` — `DECKS[0].id==='red'`, `DECKS[14].id==='erratic'`, `STAKES[7].id==='gold'`.
  - `rankBoard sorts by score desc` — three results 0.1/0.3/0.2 → project order by score 0.3,0.2,0.1; ranks 1,2,3.
  - `ties broken by runs, then earlier date, then name`.
  - `results missing the metric are excluded` — result with only `mean_ante` absent from `win_rate` board.
  - `cellSummary on empty data returns {count:0, top:null}`.
  - `formatScore` cases above.
- [ ] **Step 3:** Run `node --test` → FAIL (modules missing).
- [ ] **Step 4:** Implement `lib/catalog.js` and `lib/rank.js`. Equal scores share no rank — ranks are positional 1..n.
- [ ] **Step 5:** Run `node --test` → PASS.
- [ ] **Step 6:** Commit `add catalog and ranking logic`.

### Task 2: Validator, CLI, CI, data file

**Files:**
- Create: `lib/validate.js`, `scripts/validate.mjs`, `test/validate.test.js`, `data/results.json`, `data/sample.json`, `.github/workflows/validate.yml`

**Interfaces:**
- Consumes: `DECKS`, `STAKES` from Task 1.
- Produces: `validate(data) -> string[]` (empty array = valid; each string names the offending index/field).

- [ ] **Step 1: Write failing tests** in `test/validate.test.js`: valid minimal data → `[]`; each of these yields at least one error containing the given substring: unknown deck (`"deck"`), unknown stake (`"stake"`), unknown project ref (`"project"`), duplicate project×deck×stake (`"duplicate"`), duplicate project id (`"duplicate"`), `win_rate` 1.5 (`"win_rate"`), `mean_ante` 0 (`"mean_ante"`), missing `runs` (`"runs"`), bad date `"2026/11/01"` (`"date"`), result with neither metric (`"metric"`), project missing `name` (`"name"`).
- [ ] **Step 2:** `node --test` → FAIL.
- [ ] **Step 3:** Implement `validate`. `scripts/validate.mjs [path]` (default `data/results.json`) reads file, reports JSON parse errors, prints each error, exits 1 on any.
- [ ] **Step 4:** Create `data/results.json` as `{"projects":[],"results":[]}`. Create `data/sample.json` with ~6 fictional projects and ~40 results spread unevenly (dense on Red/White, a few high stakes, some entries with only one metric, one project without `url`) — clearly fictional names, for dev/design only.
- [ ] **Step 5:** Run `node --test` → PASS; `node scripts/validate.mjs` and `node scripts/validate.mjs data/sample.json` → exit 0.
- [ ] **Step 6:** Workflow `validate.yml`: on push and pull_request, `actions/setup-node` Node 20, run `node --test` and `node scripts/validate.mjs`.
- [ ] **Step 7:** Commit `add data validator and ci`.

### Task 3: Site UI

**Files:**
- Create: `index.html`, `style.css`, `app.js`, `test/route.test.js`, `lib/route.js`

**Interfaces:**
- Consumes: everything from Tasks 1–2.
- Produces: `parseHash(hash) -> {metric, deck: string|null, stake: string|null}` and `toHash(view) -> string` in `lib/route.js`.

- [ ] **Step 1: Failing tests** `test/route.test.js`: `parseHash('')` → `{metric:'win_rate',deck:null,stake:null}`; `parseHash('#mean_ante/red/gold')` → full view; `parseHash('#foo/x/y')` → default; `parseHash('#win_rate/red/nope')` → `{metric:'win_rate',deck:null,stake:null}`; `toHash(parseHash(h))===h` for a valid h.
- [ ] **Step 2:** `node --test` → FAIL; implement `lib/route.js`; → PASS.
- [ ] **Step 3:** Build `index.html` + `app.js`: fetch `data/results.json` (or `data/<name>.json` when `?data=<name>`, name restricted to `[a-z0-9-]+`); metric tabs; grid view (rows = decks, cols = stakes, cell = top score + count, empty cells inert); board view (rank, project link-or-text, score, runs, game version, date, notes) with a back link to grid; `hashchange` drives rendering; fetch/parse failure shows a plain error message. Build DOM with `textContent`, never `innerHTML` with data.
- [ ] **Step 4:** `style.css`: first-pass styling per spec visual direction; usable at 375px width (grid scrolls horizontally with sticky deck column).
- [ ] **Step 5:** Serve `python3 -m http.server 8000`; check `/?data=sample`, `/?data=sample#mean_ante/red/white`, `/#foo/x/y`, `/` (empty data), and `/?data=missing` (error message). Capture screenshots (headless Chromium/Firefox if available) for Task 4.
- [ ] **Step 6:** Commit `add leaderboard ui`.

### Task 4: De-generic design pass (loop)

**Files:** Modify `style.css`, `index.html`, `app.js` (markup only as needed).

- [ ] **Step 1:** Screenshot grid and board views at 1440px and 375px with sample data.
- [ ] **Step 2:** Critique against this checklist; list every hit: gradient backgrounds or gradient text; purple/indigo/blue accent default; glass/blur cards; cards-in-cards; uniform large border-radius; drop shadows everywhere; emoji or decorative icons; hero/tagline/marketing copy; centered everything; Inter/system-ui with no typographic decisions; pill badges for everything; excessive whitespace that hurts data density; "✨"-style microcopy; generic footer.
- [ ] **Step 3:** Fix the hits. Direction: dense tabular data page, deliberate type (e.g. a monospace or tabular-figure face for numbers), restrained palette with one considered accent, hairline rules over boxes, left-aligned, terse copy.
- [ ] **Step 4:** Re-screenshot; repeat Steps 2–3 until a pass finds nothing. Record each pass's findings in the commit message body briefly.
- [ ] **Step 5:** Re-run Task 3 Step 5 checks; `node --test` → PASS.
- [ ] **Step 6:** Commit `refine visual design`.

### Task 5: README

**Files:** Create `README.md`

- [ ] **Step 1:** Short README: what it is, how to add a project/result (field list with example), run `node scripts/validate.mjs` before pushing, local preview command, enabling Pages (Settings → Pages → deploy from branch `main`, root). No badges or emoji.
- [ ] **Step 2:** Commit `add readme`.
