# Balatro RL Leaderboard — Design

## Intent
A public leaderboard on GitHub Pages comparing Balatro reinforcement learning projects. For now the maintainer enters results by hand. Later an automated evaluation system with a standard replay format will produce results, so today's data shape should be something that system can write directly.

## Goals
- Rankings for every deck × stake pair (15 decks × 8 stakes = 120 boards). A project may have results in any subset of cells.
- Two metrics, each on its own tab: **win rate** and **mean ante**.
- Results added by editing one data file and pushing. No build step.

## Non-goals (for now)
- Submission forms, accounts, or any backend.
- Replay format and automated evaluation (future work; the data file is the seam).
- Verification of self-reported numbers.

## Anti-goals
- Anything that needs a server or a build pipeline to publish a change.

## Approaches
1. **Plain HTML/JS + JSON data file** — no build, Pages serves the repo as is. Cost: hand-editing JSON is fiddly, so add a validator. **Chosen.**
2. Jekyll + YAML — friendlier data editing, but Liquid is awkward for the grid/tabs, so JS ends up needed anyway.
3. Astro/Vite via GitHub Actions — most headroom, too many moving parts for hand-entered data. Revisit if the site grows.

## Design
**Files**
- `index.html`, `style.css`, `app.js` — the whole site.
- `data/results.json` — all data.
- `scripts/validate.mjs` — plain Node, no dependencies; checks the data file.
- `.github/workflows/validate.yml` — runs the validator on push and PR.

**Data shape** *(builder's call, open to change)*
```json
{
  "projects": [
    { "id": "balatro-ppo", "name": "Balatro PPO", "url": "https://github.com/...", "author": "..." }
  ],
  "results": [
    {
      "project": "balatro-ppo",
      "deck": "red", "stake": "white",
      "win_rate": 0.124, "mean_ante": 5.8,
      "runs": 1000, "game_version": "1.0.1o", "date": "2026-11-20",
      "notes": "optional"
    }
  ]
}
```
- `win_rate` and `mean_ante` are each optional; an entry shows up only on the tab(s) for metrics it has.
- `runs`, `game_version`, `date` required (they'll map onto replay-derived results later).
- Deck and stake ids are fixed lowercase slugs listed in `app.js` and the validator.

**UI**
- Header with tabs: Win rate | Mean ante.
- Main view: deck × stake grid. Each cell shows the top score and number of entries; empty cells are dimmed.
- The selected board shows below the grid (busiest board by default); clicking a cell selects it: rank, project (linked), score, runs, game version, date.
- Ranking: score descending; ties broken by more runs.
- Clicking a project name opens its own deck × stake matrix: its score and rank/entries on each board (`#win_rate/project/<id>`); its repo link lives in that view's header.
- URL hash deep-links a view, e.g. `#win_rate/red/white`.

**Validator checks**: valid JSON, known deck/stake ids, every result's project exists, no duplicate project×deck×stake, win rate in [0,1], mean ante > 0, required fields present.

## Additions (2026-11-27)
- 95% margins: Wilson interval on win rate from `runs`; normal interval on mean ante when `mean_ante_sd` is given. Rows within the margin of the row above are marked ≈.
- Evaluation conditions: project `type` (rl / hybrid / rules) and `method`; result `seeds` (fixed / random) and `seed_count`.
- Projects overview table under the main view: boards, 1st places, top 3, last entry; sorted by 1st places.
- History: several results per project per board allowed on different dates; boards use the latest, project page lists all with replaced ones struck through.
- Footer carries a copyable Discord submission template.

## Visual direction
Must not read as a generic AI-generated site. After the build, review the finished page repeatedly and refine anything that looks like a stock AI pattern (purple/blue gradients, glassmorphism cards, emoji headers, hero sections with taglines, uniform rounded-everything, decorative icons, centered marketing copy). Aim for a dense, utilitarian data page with its own character. Iterate until nothing stands out.

## Left to the builder
Exact styling within the above, deck/stake display order (in-game order by default), mobile layout.
