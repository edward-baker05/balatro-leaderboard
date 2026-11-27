# Balatro RL leaderboard

A public leaderboard for reinforcement learning projects that play Balatro. Every deck and stake pair has its own ranking (15 decks × 8 stakes), on two tabs: win rate and mean ante. A project can have results on as many or as few boards as it likes.

The site is static. It reads `data/results.json` in the browser, so publishing a change just means pushing it.

## Adding a result

Edit `data/results.json`. Add the project once under `projects`:

```json
{ "id": "my-agent", "name": "My Agent", "url": "https://github.com/me/my-agent", "author": "me" }
```

`id` and `name` are required. `url` and `author` are optional.

Then add one entry per deck and stake under `results`:

```json
{
  "project": "my-agent",
  "deck": "red",
  "stake": "white",
  "win_rate": 0.124,
  "mean_ante": 5.8,
  "runs": 1000,
  "game_version": "1.0.1o",
  "date": "2026-11-20",
  "notes": "optional free text"
}
```

- `deck`: one of red, blue, yellow, green, black, magic, nebula, ghost, abandoned, checkered, zodiac, painted, anaglyph, plasma, erratic.
- `stake`: one of white, red, green, black, blue, purple, orange, gold.
- `win_rate` (from 0 to 1) and `mean_ante` (above 0) are each optional, but every entry needs at least one. An entry only appears on the tabs for the metrics it has.
- Each project gets one entry per deck and stake. To update a result, replace the existing entry.
- Within a board, entries are ranked by score, then by more runs, then by earlier date.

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
