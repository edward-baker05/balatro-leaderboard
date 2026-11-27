# Balatro RL leaderboard

A public leaderboard for reinforcement learning projects that play Balatro. Every deck and stake pair has its own ranking (15 decks × 8 stakes), on two tabs: win rate and mean ante. A project can have results on as many or as few boards as it likes.

The site is static. It reads `data/results.json` in the browser, so publishing a change just means pushing it.

## Adding a result

Edit `data/results.json`. Add the project once under `projects`:

```json
{ "id": "my-agent", "name": "My Agent", "url": "https://github.com/me/my-agent", "author": "me", "type": "rl", "method": "PPO" }
```

`id` and `name` are required. The rest are optional:

- `type`: `rl` (learned policy only), `hybrid` (learned policy plus hand-written rules or search) or `rules` (no learning). It shows next to the name on boards.
- `method`: free text, shown on the project page.

Then add one entry per deck and stake under `results`:

```json
{
  "project": "my-agent",
  "deck": "red",
  "stake": "white",
  "win_rate": 0.124,
  "mean_ante": 5.8,
  "mean_ante_sd": 1.4,
  "runs": 1000,
  "seeds": "fixed",
  "seed_count": 1000,
  "game_version": "1.0.1o",
  "date": "2026-11-20",
  "notes": "optional free text"
}
```

- `deck`: one of red, blue, yellow, green, black, magic, nebula, ghost, abandoned, checkered, zodiac, painted, anaglyph, plasma, erratic.
- `stake`: one of white, red, green, black, blue, purple, orange, gold.
- `win_rate` (from 0 to 1) and `mean_ante` (above 0) are each optional, but every entry needs at least one. An entry only appears on the tabs for the metrics it has.
- `mean_ante_sd` (optional) is the standard deviation of the ante reached across runs. With it, mean ante gets a margin of error. Win rate always gets one, worked out from `runs`.
- `seeds` (optional) is `fixed` or `random`. `seed_count` (optional, fixed seeds only) is how many distinct seeds were used.
- To record a new result for a board, add a new entry with a later `date` rather than editing the old one. Boards use each project's latest entry, and the project page lists the older ones as history. Two entries for the same project, deck and stake can't share a date.
- Within a board, entries are ranked by score, then by more runs, then by earlier date. An entry marked ≈ is within the 95% margin of error of the one above it.

Check the file before pushing:

```sh
node scripts/validate.mjs
```

CI runs the same check, plus the unit tests (`node --test`), on every push and pull request.

## Local preview

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Add `?data=sample` to the URL to load fictional sample data from `data/sample.json`.

## Publishing

In the GitHub repo settings, go to Pages and deploy from the `main` branch, root folder.
