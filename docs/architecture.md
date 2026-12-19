# Architecture

StatsHead is an NBA stats visualization site made of three independently running services.

| Service | Folder | Port | Role |
|---|---|---|---|
| React client | `client/` | 5173 | UI: player pages, compare, leaders, stat filter, teams, optional Ask AI chat, sign-in |
| Express API | `server/` | 5000 | REST API, MongoDB (cache, salaries, users, chats), optional Groq chat |
| NBA service | `nba-service/` | 8000 | FastAPI wrapper around `nba_api`; normalizes NBA.com data |

Only the Express API calls the NBA service. The client never talks to it or to Groq directly.

## Data flow

```text
client ──HTTP──> Express ──> MongoDB cache ──(miss / expired)──> NBA service ──> NBA.com
                    │
                    └──> Groq (optional Ask AI page only; tools call back into the same stats functions)
```

### NBA service (`nba-service/app`)

- `utils.call_nba` throttles NBA.com calls (≥ 0.6 s apart), retries once, and maps failures to HTTP 502.
- Every NBA.com column is renamed to a short snake_case key (`PTS` → `pts`, `TS_PCT` → `ts_pct`); see `STAT_COLUMNS` and `ADVANCED_COLUMNS`.
- Missing values (NaN, empty strings) become `null`, never `0`.
- All percentages are fractions (0.456). NBA.com reports `TM_TOV_PCT` on a 0–100 scale; it is rescaled.
- `/league/players` merges the Base and Advanced `LeagueDashPlayerStats` tables for one season. Leaders, comparisons and the custom stat filter are all computed from this one table in Express, so they cost a single NBA.com round trip per season and are then served from cache.
- Player search uses `nba_api`'s bundled static player list (no network call) and ignores accents (`jokic` finds `Jokić`).

### Express API (`server/src`)

- `services/nbaService.js`: HTTP client for the NBA service with a MongoDB cache in front of it.
  - TTL per endpoint: player info 24 h, career 6 h, game logs 1 h, league table 3 h, team stats 3 h, team list 7 days.
  - Identical concurrent requests share one in-flight fetch.
  - If NBA.com fails, an expired entry (kept 7 more days) is served with `stale: true`.
  - Every response carries `lastUpdated`, so the UI can show how old the data is.
- `services/statsService.js`: the business logic (leaders, comparisons, multi-condition queries, team lookup). The REST controllers behind the pages call it, and so do the AI tools, so the optional chat always agrees with the charts.
  - Leaders require at least half the games of the player with the most games played, plus a volume floor for percentages (e.g. FG% needs 5 FGA per game).
- `tools/index.js`: the AI tools. Each has a zod schema that is validated before it runs and converted to JSON Schema for the model. Tool errors are returned to the model as data, never thrown.
- `services/salaryService.js`: player salaries (with league rank and share of the cap) and team payrolls, read from the `salaries` and `salarycaps` collections, which `nba-service/scripts/build_salaries.py` fills.
- `services/chatService.js` (optional Ask AI page): the function-calling loop on Groq's OpenAI-compatible API via the `openai` SDK (at most 6 rounds per message, last 12 messages as context; malformed tool calls are retried once). A tool can attach a `display` of `blocks` (player/team cards, comparisons, lists; see docs/api.md). `chatService` merges blocks about the same player or team into one card with several sections and stores them on the assistant message; the client renders them in `components/chat/Blocks.jsx` with the site's own components.

### Client (`client/src`)

- Pages: player (percentile radar, shot chart and eFG+ heatmap, career trends, salary, game logs), compare, leaders, stat filter, teams (team stats, rating trends, payroll vs. cap, roster, game log). `/` redirects to `/players`; the optional chat lives at `/chat`.
- `services/api.js` is the only place that calls the API. With `VITE_USE_MOCK=true` it uses `services/mock.js` (illustrative sample data) so the UI works without any backend.
- Signed-out visitors get a random guest id (`localStorage.guestId`, sent as `X-Guest-Id`) so their chats are kept separate. On sign-in or registration the server moves the guest's chats to the account.

## MongoDB collections

| Collection | Model | Notes |
|---|---|---|
| `users` | `User` | bcrypt password hash, never returned |
| `conversations` | `Conversation` | owned by `userId` or `guestId`; messages embed optional `table`, `chart`, `lastUpdated` |
| `caches` | `Cache` | cached NBA service responses; TTL index removes them at `expiresAt` |
| `players` | `Player` | player info, written when a player page is fetched |
| `playerstats` | `PlayerStats` | per-season career rows, written when a career is fetched |
| `salaries` | `Salary` | one team's salary for one player in one season |
| `salarycaps` | `SalaryCap` | salary floor, cap, tax line and aprons per season |

## Known limits

- PER, BPM and VORP are not on NBA.com, so they are not available. The Ask AI assistant is told to offer TS%, USG%, net rating or PIE instead.
- NBA.com often blocks requests from cloud hosts. The NBA service may need to run somewhere NBA.com does not block, and the cache will then do most of the work.
