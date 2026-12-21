# Express API reference

Base URL: `http://localhost:5000/api`. Request and response bodies are JSON. Errors look like `{ "message": "..." }`; validation errors (400) add `details: [{ field, message }]`.

Common query parameters:

- `season`: `YYYY-YY`, e.g. `2025-26`. Defaults to the current season, which starts in October.
- `seasonType`: `Regular Season` (default) or `Playoffs`.

Stats are per game. Percentages are fractions (`0.456` = 45.6 %). An unavailable stat is `null`. Responses built from NBA data include `lastUpdated` (ISO time it was fetched), plus `stale: true` when NBA.com failed and older cached data was served.

## Health

| Method | Path | Response |
|---|---|---|
| GET | `/health` | `{ status, database, nbaService, chat }` |

## Auth

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/auth/register` | `{ email, password (8–128), name? }` | `201 { token, user }` |
| POST | `/auth/login` | `{ email, password }` | `{ token, user }` |
| GET | `/auth/me` | — (requires token) | `{ user }` |

Send the token as `Authorization: Bearer <token>`. Register and login are limited to 20 requests per 15 minutes per IP. If the request also carries `X-Guest-Id`, that guest's conversations move to the account.

## Players

| Method | Path | Query | Response |
|---|---|---|---|
| GET | `/players` | `scope?` (`current` default \| `all`), `position?` (`G` \| `F` \| `C`), `team?` (abbreviation, e.g. `BOS`; current roster only), `award?` (NBA.com award name, e.g. `NBA Most Valuable Player`: players who won it at least once; needs `scripts/build_awards.py` to have run, else 503), `page?`, `limit?` (≤ 100, default 20) | `{ players: [{ id, name, team, positions, is_active, from_year, to_year }], page, pages, total, limit, scope, position, team, award, lastUpdated }`; alphabetical by last name; PG/SG count as G and SF/PF as F; a G-F player is listed under both |
| GET | `/players/search` | `q` (2–60 chars), `limit?` (≤ 50) | `[{ id, name, is_active, team }]`; `team` is filled only when this season's league table is cached |
| GET | `/players/:id` | — | info: `name, team, team_name, position, height, weight, country, birthdate, school, jersey, draft_year, draft_number, from_year, to_year, is_active` |
| GET | `/players/:id/stats` | `season?, seasonType?` | one season, basic and advanced stats |
| GET | `/players/:id/percentiles` | `season?, seasonType?` | `{ season, minGames, gp, stats: [{ stat, value, percentile, qualified, poolSize }] }`: rank 0–100 (100 = best) among players meeting the leaderboard minimums, for pts, reb, ast, stl, blk, tov (fewer = higher), fg_pct, fg3_pct, ft_pct, ts_pct, usg_pct. Seasons from 1996-97. |
| GET | `/players/:id/career` | — | `{ seasons, playoffs, career, careerPlayoffs }`; a traded player's season is the combined (TOT) row |
| GET | `/players/:id/career/percentiles` | — | `{ seasons: [{ season, minGames, gp, percentiles: { stat: 0–100 }, qualified: { stat: bool } }] }`: regular-season percentiles (as above) for every season from 1996-97, for pts, reb, ast, stl, blk, tov, min, fg_pct, fg3_pct, ft_pct. Used by the career trends chart. |
| GET | `/players/:id/shots` | `season?, seasonType?` | `{ playerId, season, seasonType, shots, zones }`: every field goal attempt with its court position and the league FG% from that spot, plus `zones: [{ zone, fga, fgm, fg_pct, league_fg_pct }]` |
| GET | `/players/:id/awards` | — | `{ playerId, accolades: [{ award, label, count, seasons: [{ season, team? }] }], lastUpdated }`; major awards only (no Player of the Week/Month), most prestigious first; `team` is 1st/2nd/3rd for All-NBA, All-Defensive and All-Rookie. Also written to the `playerawards` collection used by the `award` filter |
| GET | `/players/:id/salaries` | — | `{ playerId, seasonsCovered, salaries: [{ season, team_id, team, salary, league_rank, players_ranked }], caps: { season: cap }, lastUpdated }`; a player paid by two teams in a season has a row per team |
| GET | `/players/:id/games` | `season?, seasonType?, limit?` (≤ 100) | `{ games: [{ game_id, date, matchup, result, ...stats }] }`, newest first |
| GET | `/players/compare` | `ids` (2–5, comma-separated), `season?, seasonType?` | `{ players, missing }`; `missing` lists ids with no stats that season |

## Stats and teams

| Method | Path | Notes |
|---|---|---|
| GET | `/stats/leaders` | `stat` (default `pts`), `season?, seasonType?, limit?` (≤ 50, default 10), `minGames?` → `{ stat, minGames, rows }` |
| GET | `/stats/teams` | `season?, seasonType?, perMode?` (`PerGame` or `Totals`) → `{ season, perMode, total, rows }`: all 30 teams with `id, name, team` (abbreviation), record, basic and advanced stats. The client ranks and filters them. |
| POST | `/stats/query` | Body below → `{ total, rows, conditions, minGames }` |
| GET | `/teams` | `[{ id, name, abbreviation, city, nickname, year_founded }]` |
| GET | `/teams/:id/stats` | `season?, seasonType?` → record (`w, l, w_pct`), basic and advanced team stats, `ranks` (league rank per stat, 1 = best) and `teams_in_league`. Seasons from 1996-97. |
| GET | `/teams/:id/roster` | `season?, seasonType?` → `{ players: [{ id, name, on_roster, jersey, position, height, weight, age, birthdate, exp, school, how_acquired, stats }], coaches: [{ id, name, type }] }`. `stats` is per game for this team only (`null` if no games). Players with `on_roster: false` played for the team that season but are not on its listed roster. |
| GET | `/teams/:id/payroll` | `season?` → `{ teamId, season, seasonsCovered, total, cap: { minimum, cap, tax, first_apron, second_apron } \| null, players: [{ id, name, salary }] }`, largest salary first. Salaries from 1984-85. |
| GET | `/teams/:id/games` | `season?, seasonType?` → `{ games: [{ game_id, date, matchup, result, record, pts, opp_pts, ...stats, off_rating, def_rating, net_rating, pace, poss, ts_pct, efg_pct }] }`, newest first; `record` is W-L after that game |

`POST /stats/query` body:

```json
{
  "conditions": [
    { "stat": "pts", "op": "gte", "value": 25 },
    { "stat": "reb", "op": "gte", "value": 5 },
    { "stat": "ast", "op": "gte", "value": 5 }
  ],
  "season": "2025-26",
  "sortBy": "pts",
  "order": "desc",
  "limit": 25,
  "minGames": 10
}
```

`op` is one of `gte, gt, lte, lt, eq`; 1–8 conditions. Only players for whom every condition's stat is non-null are returned.

### Stat keys

Basic: `gp, min, pts, reb, ast, stl, blk, tov, pf, oreb, dreb, fgm, fga, fg_pct, fg3m, fg3a, fg3_pct, ftm, fta, ft_pct, plus_minus`

Advanced: `ts_pct, efg_pct, usg_pct, ast_pct, tov_pct, oreb_pct, dreb_pct, reb_pct, off_rating, def_rating, net_rating, pace, pie`

Other: `age`

Lower is better for `tov, pf, def_rating, tov_pct`, so leaders for those sort ascending.

## Chat (optional)

Used only by the Ask AI page; needs `GROQ_API_KEY`.

All chat routes need either a bearer token or an `X-Guest-Id` header (a UUID generated by the client). Conversations are visible only to their owner.

| Method | Path | Notes |
|---|---|---|
| POST | `/chat` | Body `{ message (1–2000 chars), conversationId? }` → `{ conversationId, message }`. Limited to 10 per minute. `503` if `GROQ_API_KEY` is not set or Groq's rate limit is reached. |
| GET | `/chat` | `[{ id, title, updatedAt }]`, newest first (max 100) |
| GET | `/chat/:id` | `{ id, title, createdAt, updatedAt, messages }` |
| DELETE | `/chat/:id` | `204` |

An assistant message is `{ role: "assistant", content, blocks?, lastUpdated? }`. `blocks` (max 4) are the visuals the
client draws with the same components as the site's pages:

| `type` | Fields | Shown as |
|---|---|---|
| `player` | `id`, `season?`, `seasonType?`, and optional sections `career: { stats?, scale? }`, `percentiles: { season }`, `shots: { season }`, `salary`, `games: { season }` | Player card (photo, team, accolades, stat line) plus the requested sections |
| `team` | `id`, `season?`, `seasonType?`, optional `roster`, `payroll`, `games` | Team card (logo, record, ranks) plus team stats / roster / salary breakdown / game log with rating trends |
| `compare` | `ids`, `stats?` | Compare page: overlaid career trends and percentile radar |
| `leaders` | `stat`, `season`, `perMode`, `total`, `rows` | Leaders list with faces and team logos |
| `query` | `season`, `conditions`, `total`, `rows` | Table of players matching the stat filters |
| `players` | `title`, `total`, `rows` | Player directory list |

Blocks refer to players and teams by id and the client fetches the data from the endpoints above. Messages saved earlier may
instead carry `table = { rows }` and `chart = { type, xKey, series, data }`.
